<?php
declare(strict_types=1);

require __DIR__ . '/config.php';
require __DIR__ . '/payment_helpers.php';

function order_base_select(PDO $pdo): string
{
    $ledgerJoin = demo_payment_table_available($pdo)
        ? ' LEFT JOIN demo_payments p ON p.order_id = o.id'
        : '';
    $paymentColumns = demo_payment_table_available($pdo)
        ? 'p.payment_method AS demo_payment_method, p.status AS demo_payment_status, p.transaction_id AS demo_transaction_id, p.amount AS demo_payment_amount, p.created_at AS demo_paid_at'
        : 'NULL AS demo_payment_method, NULL AS demo_payment_status, NULL AS demo_transaction_id, NULL AS demo_payment_amount, NULL AS demo_paid_at';
    return 'SELECT o.*, r.restaurant_name, r.address AS restaurant_address, r.is_open AS restaurant_is_open, '
        . 'COALESCE((SELECT c.Customer_Id FROM customer c WHERE c.user_id = o.customer_id LIMIT 1), (SELECT cu.custom_id FROM users cu WHERE cu.id = o.customer_id), CAST(o.customer_id AS CHAR)) AS customer_public_id, '
        . 'COALESCE((SELECT re.Restaurant_Id FROM restaurant re WHERE re.user_id = o.restaurant_id LIMIT 1), r.custom_id, CAST(o.restaurant_id AS CHAR)) AS restaurant_public_id, '
        . 'du.name AS rider_name, COALESCE(du.phone, rd.Rider_Phone) AS rider_phone, COALESCE(du.vehicle_type, rd.vehicle_type) AS rider_vehicle_type, COALESCE(rd.Rider_Id, du.custom_id) AS rider_code, '
        . $paymentColumns . ' FROM orders o '
        . 'LEFT JOIN users r ON r.id = o.restaurant_id '
        . 'LEFT JOIN users du ON du.id = o.rider_id '
        . 'LEFT JOIN rider rd ON (rd.user_id = o.rider_id OR rd.Rider_Id = du.custom_id)'
        . $ledgerJoin;
}

function order_restaurant_is_open($value): bool
{
    if (is_bool($value)) {
        return $value;
    }
    if (is_numeric($value)) {
        return (int) $value === 1;
    }
    return in_array(strtolower(trim((string) $value)), ['open', 'true', 'yes', 'on'], true);
}

function order_items_map(PDO $pdo, array $orderIds): array
{
    if (!$orderIds) {
        return [];
    }
    $placeholders = implode(',', array_fill(0, count($orderIds), '?'));
    $stmt = $pdo->prepare(
        "SELECT order_id, food_id, name, price, qty FROM order_items WHERE order_id IN ($placeholders) ORDER BY id"
    );
    $stmt->execute($orderIds);

    $map = [];
    foreach ($stmt->fetchAll() as $item) {
        $map[(int) $item['order_id']][] = [
            'foodId' => $item['food_id'] !== null ? (int) $item['food_id'] : null,
            'name' => $item['name'],
            'price' => (float) $item['price'],
            'qty' => (int) $item['qty'],
        ];
    }
    return $map;
}

function order_payload(array $row, array $items = []): array
{
    return [
        'code' => $row['code'],
        'status' => $row['status'],
        'payment' => $row['payment'],
        'paymentMethod' => $row['payment'],
        'paymentStatus' => $row['payment'] === 'COD'
            ? 'due_on_delivery'
            : (($row['demo_payment_status'] ?? '') === 'succeeded' && ($row['demo_payment_method'] ?? '') === $row['payment'] ? 'succeeded' : 'not_recorded'),
        'demoPayment' => ($row['demo_payment_status'] ?? '') === 'succeeded' && ($row['demo_payment_method'] ?? '') === $row['payment'] ? [
            'method' => $row['demo_payment_method'],
            'amount' => (float) $row['demo_payment_amount'],
            'status' => $row['demo_payment_status'],
            'transactionId' => $row['demo_transaction_id'],
            'paidAt' => $row['demo_paid_at'],
        ] : null,
        'customerId' => (string) $row['customer_id'],
        'restaurantId' => (string) $row['restaurant_id'],
        'customerPublicId' => (string) ($row['customer_public_id'] ?? $row['customer_id']),
        'restaurantPublicId' => (string) ($row['restaurant_public_id'] ?? $row['restaurant_id']),
        'riderId' => $row['rider_id'] !== null ? (string) $row['rider_id'] : null,
        'riderName' => $row['rider_name'] ?? null,
        'riderPhone' => $row['rider_phone'] ?? null,
        'riderVehicleType' => $row['rider_vehicle_type'] ?? null,
        'riderCode' => $row['rider_code'] ?? null,
        'customerName' => $row['customer_name'],
        'phone' => $row['phone'],
        'address' => $row['address'],
        'note' => $row['note'],
        'subtotal' => (float) $row['subtotal'],
        'deliveryFee' => (float) $row['delivery_fee'],
        'total' => (float) $row['total'],
        'createdAt' => $row['created_at'],
        'updatedAt' => $row['updated_at'],
        'deliveredAt' => $row['delivered_at'] ?? null,
        'restaurantName' => $row['restaurant_name'],
        'restaurantAddress' => $row['restaurant_address'],
        'restaurantIsOpen' => (bool) $row['restaurant_is_open'],
        'items' => $items,
    ];
}

function payloads_for_rows(PDO $pdo, array $rows): array
{
    $ids = array_map(static fn (array $row) => (int) $row['id'], $rows);
    $items = order_items_map($pdo, $ids);
    return array_map(
        static fn (array $row) => order_payload($row, $items[(int) $row['id']] ?? []),
        $rows
    );
}

function locked_fail(PDO $pdo, string $message, int $status = 409): void
{
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    fail($message, $status);
}

function fill_earnings_periods(array $rows, string $startDate, int $periodCount, string $step): array
{
    $byPeriod = [];
    foreach ($rows as $row) {
        $byPeriod[$row['period']] = $row;
    }

    $periods = [];
    $date = new DateTimeImmutable($startDate);
    for ($i = 0; $i < $periodCount; $i++) {
        $period = $date->format('Y-m-d');
        $row = $byPeriod[$period] ?? ['period' => $period, 'deliveries' => 0, 'earnings' => 0];
        $row['deliveries'] = (int) $row['deliveries'];
        $row['earnings'] = (float) $row['earnings'];
        $periods[] = $row;
        $date = $date->add(new DateInterval($step));
    }
    return $periods;
}

function rider_earnings_payload(PDO $pdo, int $riderId): array
{
    $summary = $pdo->prepare("SELECT COUNT(*) AS deliveries, COALESCE(SUM(amount), 0) AS total_earnings,
        COALESCE(SUM(CASE WHEN DATE(created_at) = CURDATE() THEN amount ELSE 0 END), 0) AS today_earnings,
        COALESCE(SUM(CASE WHEN YEAR(created_at) = YEAR(CURDATE()) AND MONTH(created_at) = MONTH(CURDATE()) THEN amount ELSE 0 END), 0) AS month_earnings
        FROM rider_commissions WHERE rider_id = ?");
    $summary->execute([$riderId]);
    $row = $summary->fetch() ?: [];

    $period = clean($_GET['earningsPeriod'] ?? 'weekly', 12);
    $period = in_array($period, ['weekly', 'monthly', 'yearly'], true) ? $period : 'weekly';
    $today = new DateTimeImmutable((string) $pdo->query('SELECT CURDATE()')->fetchColumn());
    if ($period === 'yearly') {
        $startDate = $today->modify('first day of this month')->modify('-59 months');
        $dateExpr = "DATE_FORMAT(created_at, '%Y-%m-01')";
        $periodCount = 60;
        $step = 'P1M';
    } elseif ($period === 'monthly') {
        $startDate = $today->modify('-29 days');
        $dateExpr = 'DATE(created_at)';
        $periodCount = 30;
        $step = 'P1D';
    } else {
        $startDate = $today->modify('monday this week')->modify('-11 weeks');
        $dateExpr = "DATE_SUB(DATE(created_at), INTERVAL WEEKDAY(created_at) DAY)";
        $periodCount = 12;
        $step = 'P1W';
    }
    $history = $pdo->prepare("SELECT {$dateExpr} AS period, COUNT(*) AS deliveries, SUM(amount) AS earnings
        FROM rider_commissions WHERE rider_id = ? AND created_at >= ?
        GROUP BY period ORDER BY period");
    $history->execute([$riderId, $startDate->format('Y-m-d')]);
    return [
        'completedDeliveries' => (int) ($row['deliveries'] ?? 0),
        'totalEarnings' => (float) ($row['total_earnings'] ?? 0),
        'todayEarnings' => (float) ($row['today_earnings'] ?? 0),
        'monthlyEarnings' => (float) ($row['month_earnings'] ?? 0),
        'history' => fill_earnings_periods($history->fetchAll(), $startDate->format('Y-m-d'), $periodCount, $step),
    ];
}

function restaurant_revenue_summary(PDO $pdo, int $restaurantId): array
{
    $paymentLedgerAvailable = demo_payment_table_available($pdo);
    if (!$paymentLedgerAvailable) {
        return [
            'deliveredOrders' => 0,
            'grossDeliveredRevenue' => null,
            'riderCommission' => null,
            'netRevenue' => null,
            'uncommissionedDeliveredOrders' => null,
            'paymentLedgerAvailable' => false,
            'commissionLedgerAvailable' => false,
        ];
    }

    try {
        $pdo->query('SELECT 1 FROM rider_commissions LIMIT 0');
    } catch (PDOException $error) {
        $gross = $pdo->prepare("SELECT COUNT(*) AS delivered_orders, COALESCE(SUM(p.amount), 0) AS gross_revenue
            FROM orders o INNER JOIN demo_payments p ON p.order_id = o.id
                AND p.status = 'succeeded' AND BINARY p.payment_method = BINARY o.payment
            WHERE o.restaurant_id = ? AND o.status = 'Delivered'");
        $gross->execute([$restaurantId]);
        $row = $gross->fetch() ?: [];
        return [
            'deliveredOrders' => (int) ($row['delivered_orders'] ?? 0),
            'grossDeliveredRevenue' => (float) ($row['gross_revenue'] ?? 0),
            'riderCommission' => null,
            'netRevenue' => null,
            'uncommissionedDeliveredOrders' => null,
            'paymentLedgerAvailable' => true,
            'commissionLedgerAvailable' => false,
        ];
    }

    $stmt = $pdo->prepare("SELECT COUNT(*) AS delivered_orders,
            COALESCE(SUM(p.amount), 0) AS gross_revenue,
            COALESCE(SUM(rc.amount), 0) AS rider_commission,
            COUNT(CASE WHEN rc.id IS NULL THEN 1 END) AS uncommissioned_deliveries
        FROM orders o
        INNER JOIN demo_payments p ON p.order_id = o.id
            AND p.status = 'succeeded' AND BINARY p.payment_method = BINARY o.payment
        LEFT JOIN rider_commissions rc ON rc.order_id = o.id AND rc.rider_id = o.rider_id AND rc.status = 'earned'
        WHERE o.restaurant_id = ? AND o.status = 'Delivered'");
    $stmt->execute([$restaurantId]);
    $row = $stmt->fetch() ?: [];
    $grossRevenue = (float) ($row['gross_revenue'] ?? 0);
    $riderCommission = (float) ($row['rider_commission'] ?? 0);
    $uncommissionedDeliveries = (int) ($row['uncommissioned_deliveries'] ?? 0);

    return [
        'deliveredOrders' => (int) ($row['delivered_orders'] ?? 0),
        'grossDeliveredRevenue' => $grossRevenue,
        'riderCommission' => $riderCommission,
        'netRevenue' => $grossRevenue - $riderCommission,
        'uncommissionedDeliveredOrders' => $uncommissionedDeliveries,
        'paymentLedgerAvailable' => true,
        'commissionLedgerAvailable' => true,
    ];
}

$user = require_user();
$pdo = db();
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

if ($method === 'GET') {
    if ($user['role'] === 'customer') {
        $stmt = $pdo->prepare(order_base_select($pdo) . ' WHERE o.customer_id = ? ORDER BY o.created_at DESC');
        $stmt->execute([(int) $user['id']]);
        json_response(['orders' => payloads_for_rows($pdo, $stmt->fetchAll())]);
    }

    if ($user['role'] === 'restaurant') {
        $stmt = $pdo->prepare(order_base_select($pdo) . ' WHERE o.restaurant_id = ? ORDER BY o.created_at DESC');
        $stmt->execute([(int) $user['id']]);
        json_response([
            'orders' => payloads_for_rows($pdo, $stmt->fetchAll()),
            'financialSummary' => array_merge(
                payment_financial_summary($pdo, 'o.restaurant_id = ?', [(int) $user['id']]),
                restaurant_revenue_summary($pdo, (int) $user['id'])
            ),
            'paymentMethods' => demo_payment_method_totals($pdo, 'o.restaurant_id = ?', [(int) $user['id']]),
        ]);
    }

    $available = $pdo->prepare(
        order_base_select($pdo) . " WHERE o.status = 'Ready for Pickup' AND o.rider_id IS NULL AND r.role = 'restaurant' AND (SELECT status FROM restaurant WHERE user_id = r.id) = 'approved' AND ? = 'approved' ORDER BY o.created_at ASC"
    );
    $available->execute([$user['approval_status'] ?? 'approved']);

    $mine = $pdo->prepare(order_base_select($pdo) . ' WHERE o.rider_id = ? ORDER BY o.created_at DESC');
    $mine->execute([(int) $user['id']]);

    json_response([
        'available' => payloads_for_rows($pdo, $available->fetchAll()),
        'mine' => payloads_for_rows($pdo, $mine->fetchAll()),
        'earnings' => rider_earnings_payload($pdo, (int) $user['id']),
    ]);
}

if ($method === 'POST') {
    if ($user['role'] !== 'customer') {
        fail('Only customers can place orders', 403);
    }

    $data = body();
    $name = clean($data['name'] ?? '', 120);
    $phone = clean($data['phone'] ?? '', 30);
    $address = clean($data['address'] ?? '', 255);
    $note = clean($data['note'] ?? '', 500);
    $items = $data['items'] ?? [];
    $paymentMethod = clean($data['paymentMethod'] ?? 'COD', 20);
    $isDemoPayment = is_demo_payment_method($paymentMethod);
    $idempotencyKey = clean($data['idempotencyKey'] ?? '', 64);

    if ($paymentMethod !== 'COD' && !$isDemoPayment) {
        fail('Choose a supported payment method');
    }
    if ($isDemoPayment && !preg_match('/^[A-Za-z0-9-]{16,64}$/', $idempotencyKey)) {
        fail('A valid checkout payment key is required');
    }

    if ($isDemoPayment && !demo_payment_table_available($pdo)) {
        fail('Demo payment tracking is unavailable until the approved database migration is applied', 503);
    }

    if ($isDemoPayment) {
        $existing = $pdo->prepare(
            'SELECT o.id, o.payment FROM demo_payments p INNER JOIN orders o ON o.id = p.order_id
             WHERE p.idempotency_key = ? AND o.customer_id = ? LIMIT 1'
        );
        $existing->execute([$idempotencyKey, (int) $user['id']]);
        $existingOrder = $existing->fetch();
        if ($existingOrder) {
            if ($existingOrder['payment'] !== $paymentMethod) {
                fail('This checkout key was already used for another payment method', 409);
            }
            $stmt = $pdo->prepare(order_base_select($pdo) . ' WHERE o.id = ?');
            $stmt->execute([(int) $existingOrder['id']]);
            $row = $stmt->fetch();
            $itemsMap = order_items_map($pdo, [(int) $existingOrder['id']]);
            json_response(['order' => order_payload($row, $itemsMap[(int) $existingOrder['id']] ?? [])]);
        }
    }

    if (!is_array($items) || !$items) {
        fail('Your cart is empty');
    }
    if ($name === '' || $phone === '' || $address === '') {
        fail('Name, phone and delivery address are required');
    }

    $qtyByFood = [];
    foreach ($items as $item) {
        $foodId = (int) ($item['foodId'] ?? 0);
        $qty = (int) ($item['qty'] ?? 0);
        if ($foodId <= 0 || $qty <= 0 || $qty > 20) {
            fail('Invalid cart item');
        }
        $qtyByFood[$foodId] = ($qtyByFood[$foodId] ?? 0) + $qty;
        if ($qtyByFood[$foodId] > 50) {
            fail('Quantity is too large');
        }
    }

    $placeholders = implode(',', array_fill(0, count($qtyByFood), '?'));
    $stmt = $pdo->prepare(
        "SELECT f.*, u.is_open AS restaurant_is_open, u.restaurant_name, r.status AS restaurant_status FROM foods f
         JOIN users u ON u.id = f.restaurant_id AND u.role = 'restaurant'
         LEFT JOIN restaurant r ON r.user_id = u.id WHERE f.id IN ($placeholders)"
    );
    $stmt->execute(array_keys($qtyByFood));
    $foods = $stmt->fetchAll();

    if (count($foods) !== count($qtyByFood)) {
        fail('Some items in your cart no longer exist', 409);
    }

    $restaurantId = null;
    $lines = [];
    $subtotal = 0.0;

    foreach ($foods as $food) {
        if (($food['restaurant_status'] ?? 'approved') !== 'approved') {
            fail('This restaurant is not approved to accept orders', 409);
        }
        if (!order_restaurant_is_open($food['restaurant_is_open'] ?? null)) {
            $restaurantName = trim((string) ($food['restaurant_name'] ?? ''));
            fail(($restaurantName !== '' ? $restaurantName : 'The restaurant') . ' is closed right now', 409);
        }
        if (!(bool) $food['available']) {
            fail($food['name'] . ' is currently unavailable', 409);
        }
        if ($restaurantId === null) {
            $restaurantId = (int) $food['restaurant_id'];
        } elseif ($restaurantId !== (int) $food['restaurant_id']) {
            fail('All items in an order must come from the same restaurant', 409);
        }

        $qty = $qtyByFood[(int) $food['id']];
        $price = (float) $food['price'];
        $subtotal += $price * $qty;
        $lines[] = [
            'foodId' => (int) $food['id'],
            'name' => $food['name'],
            'price' => $price,
            'qty' => $qty,
        ];
    }

    $deliveryFee = 50.0;
    $total = $subtotal + $deliveryFee;

    $pdo->beginTransaction();
    try {
        $code = '';
        $codeCheck = $pdo->prepare('SELECT id FROM orders WHERE code = ? LIMIT 1');
        for ($i = 0; $i < 10; $i++) {
            $candidate = 'TRP-' . random_int(100000, 999999);
            $codeCheck->execute([$candidate]);
            if (!$codeCheck->fetch()) {
                $code = $candidate;
                break;
            }
        }
        if ($code === '') {
            locked_fail($pdo, 'Could not create an order number. Please try again.', 500);
        }

        $insertOrder = $pdo->prepare(
            "INSERT INTO orders
             (code, customer_id, restaurant_id, customer_name, phone, address, note, subtotal, delivery_fee, total, payment, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Placed')"
        );
        $insertOrder->execute([
            $code,
            (int) $user['id'],
            $restaurantId,
            $name,
            $phone,
            $address,
            $note,
            $subtotal,
            $deliveryFee,
            $total,
            $paymentMethod,
        ]);
        $orderId = (int) $pdo->lastInsertId();

        $insertItem = $pdo->prepare(
            'INSERT INTO order_items (order_id, food_id, name, price, qty) VALUES (?, ?, ?, ?, ?)'
        );
        foreach ($lines as $line) {
            $insertItem->execute([$orderId, $line['foodId'], $line['name'], $line['price'], $line['qty']]);
        }

        if ($isDemoPayment) {
            $transactionId = 'DEMO-' . strtoupper(bin2hex(random_bytes(12)));
            $insertPayment = $pdo->prepare(
                "INSERT INTO demo_payments (order_id, payment_method, amount, status, transaction_id, idempotency_key)
                 VALUES (?, ?, ?, 'succeeded', ?, ?)"
            );
            $insertPayment->execute([$orderId, $paymentMethod, $total, $transactionId, $idempotencyKey]);
        }

        $pdo->commit();
    } catch (Throwable $e) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        if ($isDemoPayment && $e instanceof PDOException) {
            $existing = $pdo->prepare(
                'SELECT o.id, o.payment FROM demo_payments p INNER JOIN orders o ON o.id = p.order_id
                 WHERE p.idempotency_key = ? AND o.customer_id = ? LIMIT 1'
            );
            $existing->execute([$idempotencyKey, (int) $user['id']]);
            $existingOrder = $existing->fetch();
            if ($existingOrder && $existingOrder['payment'] === $paymentMethod) {
                $stmt = $pdo->prepare(order_base_select($pdo) . ' WHERE o.id = ?');
                $stmt->execute([(int) $existingOrder['id']]);
                $row = $stmt->fetch();
                $itemsMap = order_items_map($pdo, [(int) $existingOrder['id']]);
                json_response(['order' => order_payload($row, $itemsMap[(int) $existingOrder['id']] ?? [])]);
            }
        }
        throw $e;
    }

    $stmt = $pdo->prepare(order_base_select($pdo) . ' WHERE o.id = ?');
    $stmt->execute([$orderId]);
    $row = $stmt->fetch();
    $itemsMap = order_items_map($pdo, [$orderId]);

    json_response(['order' => order_payload($row, $itemsMap[$orderId] ?? [])], 201);
}

if ($method === 'PATCH' || $method === 'PUT') {
    if (!in_array($user['role'], ['restaurant', 'rider'], true)) {
        fail('You cannot change order status', 403);
    }
    if (($user['approval_status'] ?? 'approved') !== 'approved') {
        fail('Your account must be approved before managing deliveries', 403);
    }

    $data = body();
    $code = clean($data['code'] ?? '', 20);
    $status = clean($data['status'] ?? '', 30);

    if ($code === '' || $status === '') {
        fail('Order code and status are required');
    }

    $pdo->beginTransaction();
    try {
    $stmt = $pdo->prepare('SELECT * FROM orders WHERE code = ? LIMIT 1 FOR UPDATE');
    $stmt->execute([$code]);
    $order = $stmt->fetch();

    if (!$order) {
        locked_fail($pdo, 'Order not found', 404);
    }

    $orderId = (int) $order['id'];
    $current = $order['status'];

    if ($user['role'] === 'restaurant') {
        if ((int) $order['restaurant_id'] !== (int) $user['id']) {
            locked_fail($pdo, 'This order belongs to another restaurant', 403);
        }
        $allowed = ($current === 'Placed' && in_array($status, ['Accepted', 'Rejected'], true))
            || ($current === 'Accepted' && $status === 'Ready for Pickup');
        if (!$allowed) {
            locked_fail($pdo, 'That status change is not allowed');
        }

        $update = $pdo->prepare('UPDATE orders SET status = ?, updated_at = NOW() WHERE id = ?');
        $update->execute([$status, $orderId]);
    } else {
        if ($status === 'Picked Up') {
            if ($current !== 'Ready for Pickup') {
                locked_fail($pdo, 'This order is not ready for pickup');
            }
            if ($order['rider_id'] !== null && (int) $order['rider_id'] !== (int) $user['id']) {
                locked_fail($pdo, 'Another rider already picked up this order');
            }
            $update = $pdo->prepare('UPDATE orders SET status = ?, rider_id = ?, picked_up_at = COALESCE(picked_up_at, NOW()), updated_at = NOW() WHERE id = ?');
            $update->execute([$status, (int) $user['id'], $orderId]);
        } elseif ($status === 'On the Way' || $status === 'Delivered') {
            $needed = $status === 'On the Way' ? 'Picked Up' : 'On the Way';
            if ($order['rider_id'] === null || (int) $order['rider_id'] !== (int) $user['id']) {
                locked_fail($pdo, 'This delivery is assigned to another rider', 403);
            }
            if ($current !== $needed) {
                locked_fail($pdo, 'That status change is not allowed');
            }
            $update = $pdo->prepare($status === 'Delivered'
                ? 'UPDATE orders SET status = ?, delivered_at = COALESCE(delivered_at, NOW()), updated_at = NOW() WHERE id = ?'
                : 'UPDATE orders SET status = ?, updated_at = NOW() WHERE id = ?');
            $update->execute([$status, $orderId]);
            if ($status === 'Delivered') {
                $commission = $pdo->prepare("INSERT INTO rider_commissions (order_id, rider_id, amount, status) VALUES (?, ?, ?, 'earned')");
                $commission->execute([$orderId, (int) $user['id'], RIDER_DELIVERY_COMMISSION]);
            }
        } else {
            locked_fail($pdo, 'Riders can only pick up, update or deliver orders');
        }
    }

    $pdo->commit();
    } catch (Throwable $error) {
        if ($pdo->inTransaction()) {
            $pdo->rollBack();
        }
        throw $error;
    }

    $stmt = $pdo->prepare(order_base_select($pdo) . ' WHERE o.id = ?');
    $stmt->execute([$orderId]);
    $row = $stmt->fetch();
    $itemsMap = order_items_map($pdo, [$orderId]);

    json_response(['order' => order_payload($row, $itemsMap[$orderId] ?? [])]);
}

fail('Method not allowed', 405);
