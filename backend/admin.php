<?php
declare(strict_types=1);

require __DIR__ . '/config.php';
require __DIR__ . '/payment_helpers.php';

require_user(['admin']);
$pdo = db();
$demoLedgerAvailable = false;
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

function admin_page(PDO $pdo, string $countSql, string $rowsSql, array $params, int $page, int $limit): array
{
    $count = $pdo->prepare($countSql);
    $count->execute($params);
    $total = (int) $count->fetchColumn();

    $rows = $pdo->prepare($rowsSql);
    foreach ($params as $index => $value) {
        $type = is_int($value) ? PDO::PARAM_INT : (is_bool($value) ? PDO::PARAM_BOOL : ($value === null ? PDO::PARAM_NULL : PDO::PARAM_STR));
        $rows->bindValue($index + 1, $value, $type);
    }
    $limitPosition = count($params) + 1;
    $rows->bindValue($limitPosition, (int) $limit, PDO::PARAM_INT);
    $rows->bindValue($limitPosition + 1, (int) (($page - 1) * $limit), PDO::PARAM_INT);
    $rows->execute();

    return [
        'items' => $rows->fetchAll(),
        'pagination' => ['page' => $page, 'limit' => $limit, 'total' => $total, 'pages' => (int) ceil($total / $limit)],
    ];
}

function admin_counts(PDO $pdo): array
{
    $riderCounts = $pdo->query(
        "SELECT COUNT(*) AS total,
                COALESCE(SUM(status = 'approved'), 0) AS approved,
                COALESCE(SUM(status = 'rejected'), 0) AS rejected,
                COALESCE(SUM(status = 'pending'), 0) AS pending
         FROM rider"
    )->fetch() ?: [];
    $restaurantCounts = $pdo->query(
        "SELECT COUNT(*) AS total,
                COALESCE(SUM(status = 'approved'), 0) AS approved,
                COALESCE(SUM(status = 'rejected'), 0) AS rejected,
                COALESCE(SUM(status = 'pending'), 0) AS pending
         FROM restaurant"
    )->fetch() ?: [];
    $foodCounts = $pdo->query(
        'SELECT COUNT(*) AS total, COALESCE(SUM(available = 1), 0) AS available FROM foods'
    )->fetch() ?: [];

    $customerCount = (int) $pdo->query("SELECT (SELECT COUNT(*) FROM users WHERE role = 'customer') + (SELECT COUNT(*) FROM customer c LEFT JOIN users u ON u.email = c.Customer_Email AND u.role = 'customer' WHERE u.id IS NULL)")->fetchColumn();
    $orderCounts = $pdo->query(
        "SELECT COUNT(*) AS total,
                COUNT(DISTINCT customer_id) AS ordering_customers,
                COALESCE(SUM(rider_id IS NOT NULL), 0) AS total_deliveries,
                COALESCE(SUM(status = 'Delivered'), 0) AS delivered,
                COALESCE(SUM(status = 'Placed'), 0) AS placed,
                COALESCE(SUM(status = 'Accepted'), 0) AS accepted,
                COALESCE(SUM(status = 'Ready for Pickup'), 0) AS ready_for_pickup,
                COALESCE(SUM(status = 'Picked Up'), 0) AS picked_up,
                COALESCE(SUM(status = 'On the Way'), 0) AS on_the_way,
                COALESCE(SUM(status = 'Rejected'), 0) AS rejected
         FROM orders"
    )->fetch() ?: [];
    $orderStatuses = [
        'Delivered' => (int) ($orderCounts['delivered'] ?? 0),
        'Placed' => (int) ($orderCounts['placed'] ?? 0),
        'Accepted' => (int) ($orderCounts['accepted'] ?? 0),
        'Ready for Pickup' => (int) ($orderCounts['ready_for_pickup'] ?? 0),
        'Picked Up' => (int) ($orderCounts['picked_up'] ?? 0),
        'On the Way' => (int) ($orderCounts['on_the_way'] ?? 0),
        'Rejected' => (int) ($orderCounts['rejected'] ?? 0),
    ];

    $weeklyRows = $pdo->query(
        "SELECT DATE(created_at) AS day, COUNT(*) AS orders
         FROM orders WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
         GROUP BY DATE(created_at) ORDER BY day"
    )->fetchAll();
    $weeklyStart = $pdo->query("SELECT DATE_SUB(CURDATE(), INTERVAL 6 DAY)")->fetchColumn();
    $weekly = array_map(static fn (array $row): array => $row + ['day' => $row['period']], fill_chart_periods(
        array_map(static fn (array $row): array => ['period' => $row['day'], 'orders' => $row['orders']], $weeklyRows),
        (string) $weeklyStart,
        7,
        'P1D',
        ['orders' => 0]
    ));

    $financials = payment_financial_summary($pdo);
    $deliveredQuantity = (int) $pdo->query(
        "SELECT COALESCE(SUM(oi.qty), 0) FROM order_items oi
         INNER JOIN orders o ON o.id = oi.order_id WHERE o.status = 'Delivered'"
    )->fetchColumn();

    return [
        'totalCustomers' => $customerCount,
        'orderingCustomers' => (int) ($orderCounts['ordering_customers'] ?? 0),
        'activeCustomers' => null,
        'totalRiders' => (int) ($riderCounts['total'] ?? 0),
        'approvedRiders' => (int) ($riderCounts['approved'] ?? 0),
        'rejectedRiders' => (int) ($riderCounts['rejected'] ?? 0),
        'pendingRiders' => (int) ($riderCounts['pending'] ?? 0),
        'totalRestaurants' => (int) ($restaurantCounts['total'] ?? 0),
        'approvedRestaurants' => (int) ($restaurantCounts['approved'] ?? 0),
        'rejectedRestaurants' => (int) ($restaurantCounts['rejected'] ?? 0),
        'pendingRestaurants' => (int) ($restaurantCounts['pending'] ?? 0),
        'totalFoods' => (int) ($foodCounts['total'] ?? 0),
        'approvedFoods' => null,
        'pendingFoods' => null,
        'availableFoods' => (int) ($foodCounts['available'] ?? 0),
        'totalOrders' => (int) ($orderCounts['total'] ?? 0),
        'deliveredOrders' => $orderStatuses['Delivered'] ?? 0,
        'placedOrders' => $orderStatuses['Placed'] ?? 0,
        'acceptedOrders' => $orderStatuses['Accepted'] ?? 0,
        'readyForPickupOrders' => $orderStatuses['Ready for Pickup'] ?? 0,
        'pickedUpOrders' => $orderStatuses['Picked Up'] ?? 0,
        'onTheWayOrders' => $orderStatuses['On the Way'] ?? 0,
        'rejectedOrders' => $orderStatuses['Rejected'] ?? 0,
        'totalDeliveries' => (int) ($orderCounts['total_deliveries'] ?? 0),
        'activeDeliveries' => ($orderStatuses['Picked Up'] ?? 0) + ($orderStatuses['On the Way'] ?? 0),
        'completedDeliveries' => $orderStatuses['Delivered'] ?? 0,
        'pendingDeliveries' => ($orderStatuses['Ready for Pickup'] ?? 0) + ($orderStatuses['Picked Up'] ?? 0) + ($orderStatuses['On the Way'] ?? 0),
        'deliveredFoodQuantity' => $deliveredQuantity,
        'totalOrderValue' => $financials['orderValue'],
        'demoPaidAmount' => $financials['demoPaidAmount'],
        'demoPaymentLedgerAvailable' => $financials['demoPaymentLedgerAvailable'],
        'demoPaidCount' => $financials['demoPaidCount'],
        'codOrderValue' => $financials['codOrderValue'],
        'codOrderCount' => $financials['codOrderCount'],
        'codCollectionTracked' => false,
        'orderStatuses' => $orderStatuses,
        'weeklyOrders' => $weekly,
    ];
}

function fill_chart_periods(array $rows, string $startDate, int $periodCount, string $step, array $defaults): array
{
    $byDate = [];
    foreach ($rows as $row) {
        $byDate[$row['period']] = $row;
    }
    $periods = [];
    $date = new DateTimeImmutable($startDate);
    for ($i = 0; $i < $periodCount; $i++) {
        $period = $date->format('Y-m-d');
        $row = array_merge(['period' => $period], $defaults, $byDate[$period] ?? []);
        foreach ($row as $key => $value) {
            if ($key === 'period' || $value === null) {
                continue;
            }
            $row[$key] = in_array($key, ['order_value', 'demo_paid_amount'], true)
                ? (float) $value
                : (int) $value;
        }
        $periods[] = $row;
        $date = $date->add(new DateInterval($step));
    }
    return $periods;
}

if ($method === 'GET') {
    $section = clean($_GET['section'] ?? 'overview', 30);
    $page = max(1, (int) ($_GET['page'] ?? 1));
    $limit = min(50, max(1, (int) ($_GET['limit'] ?? 10)));
    $query = clean($_GET['q'] ?? '', 120);
    $status = clean($_GET['status'] ?? '', 30);
    $like = '%' . $query . '%';
    $needsOverview = in_array($section, ['overview', ''], true);
    if ($needsOverview) {
        $response = ['overview' => admin_counts($pdo)];
    } else {
        // Keep older deployed frontends compatible without re-running the full dashboard aggregates.
        $overview = $pdo->query(
            "SELECT (SELECT COUNT(*) FROM orders) AS totalOrders,
                    (SELECT COUNT(*) FROM rider WHERE status = 'pending') AS pendingRiders,
                    (SELECT COUNT(*) FROM restaurant WHERE status = 'pending') AS pendingRestaurants"
        )->fetch() ?: [];
        $response = ['overview' => [
            'totalOrders' => (int) ($overview['totalOrders'] ?? 0),
            'pendingRiders' => (int) ($overview['pendingRiders'] ?? 0),
            'pendingRestaurants' => (int) ($overview['pendingRestaurants'] ?? 0),
        ]];
    }
    if (in_array($section, ['orders', 'deliveries', 'payments', 'reports'], true)) {
        $demoLedgerAvailable = demo_payment_table_available($pdo);
    }
    $customerSource = "(SELECT CAST(u.id AS CHAR) AS id, COALESCE(u.custom_id, CAST(u.id AS CHAR)) AS public_id, u.id AS user_id, u.name, u.email, u.phone, u.address, u.created_at FROM users u WHERE u.role = 'customer'
        UNION ALL
        SELECT CONCAT('legacy:', c.Customer_Id) AS id, c.Customer_Id AS public_id, NULL AS user_id, c.Customer_Name AS name, c.Customer_Email AS email, c.Customer_Phone AS phone, c.Customer_Address AS address, c.created_at FROM customer c LEFT JOIN users u ON u.email = c.Customer_Email AND u.role = 'customer' WHERE u.id IS NULL) cu";

    if ($section === 'overview' || $section === '') {
        $restaurants = $pdo->query(
            "SELECT Restaurant_Id AS id, Restaurant_Name AS business_name, Restaurant_Owner AS name,
                    Restaurant_Email AS email, Restaurant_Phone AS phone, Restaurant_Address AS address,
                    status, created_at
             FROM restaurant WHERE status = 'pending' ORDER BY created_at ASC LIMIT 5"
        )->fetchAll();
        $riders = $pdo->query(
            "SELECT Rider_Id AS id, Rider_Name AS name, Rider_Email AS email, Rider_Phone AS phone,
                    vehicle_type, status, created_at
             FROM rider WHERE status = 'pending' ORDER BY created_at ASC LIMIT 5"
        )->fetchAll();
        $response['restaurants'] = $restaurants;
        $response['riders'] = $riders;
        $response['pendingRestaurants'] = $response['overview']['pendingRestaurants'];
        $response['pendingRiders'] = $response['overview']['pendingRiders'];
        $response['totalFoods'] = $response['overview']['totalFoods'];
        $response['totalRestaurants'] = $response['overview']['totalRestaurants'];
        $response['totalRiders'] = $response['overview']['totalRiders'];
    } elseif ($section === 'customers') {
        $where = ['1 = 1'];
        $params = [];
        if ($query !== '') { $where[] = '(cu.name LIKE ? OR cu.email LIKE ? OR cu.phone LIKE ? OR cu.public_id LIKE ?)'; array_push($params, $like, $like, $like, $like); }
        $condition = implode(' AND ', $where);
        $response += admin_page($pdo, "SELECT COUNT(*) FROM {$customerSource} WHERE {$condition}",
            "SELECT cu.id, cu.user_id, cu.public_id, cu.name, cu.email, cu.phone, cu.address, cu.created_at,
                    (SELECT COUNT(*) FROM orders o WHERE o.customer_id = cu.user_id) AS order_count,
                    (SELECT COALESCE(SUM(CASE WHEN o.status <> 'Rejected' THEN o.total ELSE 0 END), 0) FROM orders o WHERE o.customer_id = cu.user_id) AS order_value,
                    (SELECT MAX(o.created_at) FROM orders o WHERE o.customer_id = cu.user_id) AS last_order_at
             FROM {$customerSource} WHERE {$condition} ORDER BY cu.created_at DESC LIMIT ? OFFSET ?", $params, $page, $limit);
        $response['filters'] = ['query' => $query];
        $customerKey = clean($_GET['id'] ?? '', 80);
        if (preg_match('/^[0-9]+$/', $customerKey)) {
            $detail = $pdo->prepare("SELECT CAST(u.id AS CHAR) AS id, COALESCE(u.custom_id, CAST(u.id AS CHAR)) AS public_id, u.name, u.email, u.phone, u.address, u.created_at FROM users u WHERE u.id = ? AND u.role = 'customer'");
            $detail->execute([(int) $customerKey]);
            $response['selected'] = $detail->fetch() ?: null;
            $orders = $pdo->prepare("SELECT code, total, payment, status, created_at FROM orders WHERE customer_id = ? ORDER BY created_at DESC LIMIT 20");
            $orders->execute([(int) $customerKey]);
            $response['orderHistory'] = $orders->fetchAll();
        } elseif (str_starts_with($customerKey, 'legacy:')) {
            $legacyId = substr($customerKey, 7);
            $detail = $pdo->prepare("SELECT CONCAT('legacy:', Customer_Id) AS id, Customer_Id AS public_id, Customer_Name AS name, Customer_Email AS email, Customer_Phone AS phone, Customer_Address AS address, created_at FROM customer WHERE Customer_Id = ?");
            $detail->execute([$legacyId]);
            $response['selected'] = $detail->fetch() ?: null;
            $response['orderHistory'] = [];
        }
    } elseif ($section === 'riders') {
        $where = ['1 = 1'];
        $params = [];
        if ($query !== '') {
            $where[] = '(d.Rider_Id LIKE ? OR d.Rider_Name LIKE ? OR d.Rider_Email LIKE ? OR d.Rider_Phone LIKE ?)';
            array_push($params, $like, $like, $like, $like);
        }
        if (in_array($status, ['pending', 'approved', 'rejected'], true)) {
            $where[] = 'd.status = ?';
            $params[] = $status;
        }
        $condition = implode(' AND ', $where);
        $response += admin_page(
            $pdo,
            "SELECT COUNT(*) FROM rider d WHERE {$condition}",
            "SELECT d.Rider_Id AS id, d.user_id, d.Rider_Name AS name, d.Rider_Email AS email,
                    d.Rider_Phone AS phone, COALESCE(u.address, '') AS address, d.vehicle_type,
                    d.status, d.created_at, COALESCE(u.custom_id, d.Rider_Id) AS public_id,
                    (SELECT COUNT(*) FROM orders o WHERE o.rider_id = d.user_id) AS assigned_orders,
                    (SELECT COUNT(*) FROM orders o WHERE o.rider_id = d.user_id AND o.status IN ('Picked Up', 'On the Way', 'Delivered')) AS picked_up_orders,
                    (SELECT COUNT(*) FROM orders o WHERE o.rider_id = d.user_id AND o.status = 'Delivered') AS delivered_orders
             FROM rider d LEFT JOIN users u ON u.id = d.user_id
             WHERE {$condition} ORDER BY d.created_at DESC LIMIT ? OFFSET ?",
            $params, $page, $limit
        );
        $response['filters'] = ['status' => $status, 'query' => $query];
        $riderKey = clean($_GET['id'] ?? '', 80);
        if ($riderKey !== '') {
            $rDetail = $pdo->prepare(
                "SELECT d.Rider_Id AS id, d.user_id, d.Rider_Name AS name, d.Rider_Email AS email,
                        d.Rider_Phone AS phone, COALESCE(u.address, '') AS address, d.vehicle_type,
                        d.status, d.created_at, COALESCE(u.custom_id, d.Rider_Id) AS public_id,
                        (SELECT COUNT(*) FROM orders o WHERE o.rider_id = d.user_id) AS assigned_orders,
                        (SELECT COUNT(*) FROM orders o WHERE o.rider_id = d.user_id AND o.status IN ('Picked Up', 'On the Way', 'Delivered')) AS picked_up_orders,
                        (SELECT COUNT(*) FROM orders o WHERE o.rider_id = d.user_id AND o.status = 'Delivered') AS delivered_orders
                 FROM rider d LEFT JOIN users u ON u.id = d.user_id
                 WHERE d.Rider_Id = ? OR CAST(d.user_id AS CHAR) = ?"
            );
            $rDetail->execute([$riderKey, $riderKey]);
            $response['selected'] = $rDetail->fetch() ?: null;
        }
    } elseif ($section === 'restaurants') {
        $where = ['1 = 1'];
        $params = [];
        if ($query !== '') {
            $where[] = '(r.Restaurant_Id LIKE ? OR r.Restaurant_Name LIKE ? OR r.Restaurant_Email LIKE ?)';
            array_push($params, $like, $like, $like);
        }
        if (in_array($status, ['pending', 'approved', 'rejected'], true)) {
            $where[] = 'r.status = ?';
            $params[] = $status;
        }
        $condition = implode(' AND ', $where);
        $response += admin_page(
            $pdo,
            "SELECT COUNT(*) FROM restaurant r WHERE {$condition}",
            "SELECT r.Restaurant_Id AS id, r.user_id, r.Restaurant_Name AS name,
                    r.Restaurant_Owner AS owner, r.Restaurant_Email AS email, r.Restaurant_Phone AS phone,
                    r.Restaurant_Address AS address, r.logo, r.is_open, r.status, r.created_at,
                    COALESCE(u.custom_id, r.Restaurant_Id) AS public_id,
                    (SELECT COUNT(*) FROM foods f WHERE f.restaurant_id = r.user_id) AS food_count,
                    (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id = r.user_id) AS order_count,
                    (SELECT COALESCE(SUM(CASE WHEN o.status <> 'Rejected' THEN o.total ELSE 0 END), 0) FROM orders o WHERE o.restaurant_id = r.user_id) AS order_value,
                    (SELECT COUNT(*) FROM orders o WHERE o.restaurant_id = r.user_id AND o.status = 'Delivered') AS delivered_count
             FROM restaurant r LEFT JOIN users u ON u.id = r.user_id
             WHERE {$condition} ORDER BY r.created_at DESC LIMIT ? OFFSET ?",
            $params, $page, $limit
        );
        $response['filters'] = ['status' => $status, 'query' => $query];
    } elseif ($section === 'foods') {
        $where = ['1 = 1'];
        $params = [];
        if ($query !== '') {
            $where[] = '(f.name LIKE ? OR u.restaurant_name LIKE ?)';
            array_push($params, $like, $like);
        }
        if ($status === 'available' || $status === 'unavailable') {
            $where[] = 'f.available = ?';
            $params[] = $status === 'available' ? 1 : 0;
        }
        $restaurantId = clean($_GET['restaurant'] ?? '', 50);
        if ($restaurantId !== '') {
            $where[] = '(r.Restaurant_Id = ? OR CAST(f.restaurant_id AS CHAR) = ?)';
            array_push($params, $restaurantId, $restaurantId);
        }
        $condition = implode(' AND ', $where);
        $response += admin_page(
            $pdo,
            "SELECT COUNT(*) FROM foods f LEFT JOIN users u ON u.id = f.restaurant_id LEFT JOIN restaurant r ON r.user_id = f.restaurant_id WHERE {$condition}",
            "SELECT f.id, f.restaurant_id, f.name, f.description, f.price, f.category, f.image,
                    f.available, f.created_at, u.restaurant_name,
                    COALESCE(r.Restaurant_Id, CAST(f.restaurant_id AS CHAR)) AS restaurant_public_id
             FROM foods f LEFT JOIN users u ON u.id = f.restaurant_id
             LEFT JOIN restaurant r ON r.user_id = f.restaurant_id
             WHERE {$condition} ORDER BY f.created_at DESC LIMIT ? OFFSET ?",
            $params, $page, $limit
        );
        $response['restaurantOptions'] = $pdo->query(
            "SELECT Restaurant_Id AS id, Restaurant_Name AS name FROM restaurant ORDER BY Restaurant_Name"
        )->fetchAll();
        $response['filters'] = ['status' => $status, 'query' => $query, 'restaurant' => $restaurantId];
    } elseif ($section === 'orders' || $section === 'deliveries' || $section === 'payments') {
        $where = ['1 = 1'];
        $params = [];
        if ($query !== '') {
            $where[] = '(o.code LIKE ? OR o.customer_name LIKE ? OR ru.restaurant_name LIKE ? OR du.name LIKE ?)';
            array_push($params, $like, $like, $like, $like);
        }
        if ($status !== '' && in_array($status, ['Placed', 'Accepted', 'Ready for Pickup', 'Picked Up', 'On the Way', 'Delivered', 'Rejected'], true)) {
            $where[] = 'o.status = ?';
            $params[] = $status;
        }
        if ($section === 'deliveries') {
            $where[] = "o.status IN ('Ready for Pickup', 'Picked Up', 'On the Way', 'Delivered')";
        }
        $payment = clean($_GET['payment'] ?? '', 20);
        if ($section === 'payments' && in_array($payment, ['COD', ...DEMO_PAYMENT_METHODS], true)) {
            $where[] = 'o.payment = ?';
            $params[] = $payment;
        }
        $condition = implode(' AND ', $where);
        $from = 'FROM orders o LEFT JOIN users ru ON ru.id = o.restaurant_id LEFT JOIN users du ON du.id = o.rider_id' . ($demoLedgerAvailable ? ' LEFT JOIN demo_payments dp ON dp.order_id = o.id' : '');
        $paymentStatusExpr = $demoLedgerAvailable ? "CASE WHEN o.payment = 'COD' THEN 'due_on_delivery' WHEN dp.status = 'succeeded' AND BINARY dp.payment_method = BINARY o.payment THEN 'succeeded' ELSE 'not_recorded' END" : "CASE WHEN o.payment = 'COD' THEN 'due_on_delivery' ELSE 'not_recorded' END";
        $demoAmountExpr = $demoLedgerAvailable ? 'CASE WHEN BINARY dp.payment_method = BINARY o.payment THEN dp.amount ELSE NULL END' : 'NULL';
        $transactionExpr = $demoLedgerAvailable ? 'CASE WHEN BINARY dp.payment_method = BINARY o.payment THEN dp.transaction_id ELSE NULL END' : 'NULL';
        $paymentDateExpr = $demoLedgerAvailable ? 'CASE WHEN BINARY dp.payment_method = BINARY o.payment THEN dp.created_at ELSE NULL END' : 'NULL';
        $response += admin_page(
            $pdo,
            "SELECT COUNT(*) {$from} WHERE {$condition}",
            "SELECT o.id, o.code, o.customer_name, o.customer_id, o.restaurant_id, o.rider_id,
                    ru.restaurant_name, du.name AS rider_name, o.subtotal, o.delivery_fee, o.total,
                    o.payment, o.status, o.created_at, o.updated_at,
                    {$paymentStatusExpr} AS payment_status,
                    {$demoAmountExpr} AS demo_paid_amount, {$transactionExpr} AS transaction_id, {$paymentDateExpr} AS payment_date,
                    (SELECT COALESCE(SUM(oi.qty), 0) FROM order_items oi WHERE oi.order_id = o.id) AS quantity,
                    (SELECT GROUP_CONCAT(CONCAT(oi.name, ' × ', oi.qty) ORDER BY oi.id SEPARATOR ', ')
                     FROM order_items oi WHERE oi.order_id = o.id) AS items
             {$from} WHERE {$condition} ORDER BY o.created_at DESC LIMIT ? OFFSET ?",
            $params, $page, $limit
        );
        $response['filters'] = ['status' => $status, 'query' => $query, 'payment' => $payment];
        if ($section === 'payments') {
            $response['paymentTrackingAvailable'] = $demoLedgerAvailable;
        $response['demoPaymentLedgerAvailable'] = $demoLedgerAvailable;
            $response['demoPaymentsSimulated'] = true;
            $response['codCollectionTrackingAvailable'] = false;
            $response['paymentMethods'] = demo_payment_method_totals($pdo);
            $response['financialSummary'] = payment_financial_summary($pdo);
        }
    } elseif ($section === 'reports') {
        $reportJoin = $demoLedgerAvailable ? ' LEFT JOIN demo_payments dp ON dp.order_id = o.id' : '';
        $reportPaid = $demoLedgerAvailable ? "COALESCE(SUM(CASE WHEN dp.status = 'succeeded' AND BINARY dp.payment_method = BINARY o.payment THEN dp.amount ELSE 0 END), 0)" : 'NULL';
        $today = $pdo->query('SELECT CURDATE()')->fetchColumn();
        $dailyStart = (new DateTimeImmutable((string) $today))->modify('-6 days')->format('Y-m-d');
        $dailyRows = $pdo->query(
            "SELECT DATE(o.created_at) AS period, COUNT(DISTINCT o.id) AS orders,
                    COALESCE(SUM(CASE WHEN o.status <> 'Rejected' THEN o.total ELSE 0 END), 0) AS order_value,
                    {$reportPaid} AS demo_paid_amount
             FROM orders o{$reportJoin}
             WHERE o.created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) AND o.created_at < DATE_ADD(CURDATE(), INTERVAL 1 DAY)
             GROUP BY DATE(o.created_at) ORDER BY period"
        )->fetchAll();
        $response['dailyOrders'] = fill_chart_periods($dailyRows, $dailyStart, 7, 'P1D', ['orders' => 0, 'order_value' => 0, 'demo_paid_amount' => null]);
        $monthlyStart = (new DateTimeImmutable((string) $today))->modify('first day of this month')->modify('-11 months');
        $monthlyRows = $pdo->query(
            "SELECT DATE_FORMAT(o.created_at, '%Y-%m-01') AS period, COUNT(DISTINCT o.id) AS orders,
                    COALESCE(SUM(CASE WHEN o.status <> 'Rejected' THEN o.total ELSE 0 END), 0) AS order_value,
                    {$reportPaid} AS demo_paid_amount
             FROM orders o{$reportJoin}
             WHERE o.created_at >= DATE_FORMAT(DATE_SUB(CURDATE(), INTERVAL 11 MONTH), '%Y-%m-01')
               AND o.created_at < DATE_ADD(CURDATE(), INTERVAL 1 DAY)
             GROUP BY DATE_FORMAT(o.created_at, '%Y-%m-01') ORDER BY period"
        )->fetchAll();
        $response['monthlyOrders'] = fill_chart_periods($monthlyRows, $monthlyStart->format('Y-m-d'), 12, 'P1M', ['orders' => 0, 'order_value' => 0, 'demo_paid_amount' => null]);
        $weeklyStart = (new DateTimeImmutable((string) $today))->modify('monday this week')->modify('-11 weeks');
        $weeklyRows = $pdo->query(
            "SELECT DATE_SUB(DATE(o.created_at), INTERVAL WEEKDAY(o.created_at) DAY) AS period,
                    COUNT(DISTINCT o.id) AS orders,
                    COALESCE(SUM(CASE WHEN o.status <> 'Rejected' THEN o.total ELSE 0 END), 0) AS order_value,
                    {$reportPaid} AS demo_paid_amount
             FROM orders o{$reportJoin}
             WHERE o.created_at >= DATE_SUB(DATE_SUB(CURDATE(), INTERVAL WEEKDAY(CURDATE()) DAY), INTERVAL 11 WEEK)
               AND o.created_at < DATE_ADD(CURDATE(), INTERVAL 1 DAY)
             GROUP BY DATE_SUB(DATE(o.created_at), INTERVAL WEEKDAY(o.created_at) DAY) ORDER BY period"
        )->fetchAll();
        $response['weeklyOrders'] = fill_chart_periods($weeklyRows, $weeklyStart->format('Y-m-d'), 12, 'P1W', ['orders' => 0, 'order_value' => 0, 'demo_paid_amount' => null]);
        $deliveredStart = (new DateTimeImmutable((string) $today))->modify('-6 days');
        $deliveredRows = $pdo->query(
            "SELECT DATE(updated_at) AS period, COUNT(*) AS delivered
             FROM orders WHERE status = 'Delivered' AND updated_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
               AND updated_at < DATE_ADD(CURDATE(), INTERVAL 1 DAY)
             GROUP BY DATE(updated_at) ORDER BY period"
        )->fetchAll();
        $response['dailyDeliveredOrders'] = fill_chart_periods($deliveredRows, $deliveredStart->format('Y-m-d'), 7, 'P1D', ['delivered' => 0]);
        $response['restaurantPerformance'] = $pdo->query(
            "SELECT r.Restaurant_Name AS name, COUNT(o.id) AS orders,
                    COALESCE(SUM(CASE WHEN o.status = 'Delivered' THEN 1 ELSE 0 END), 0) AS delivered
             FROM restaurant r LEFT JOIN orders o ON o.restaurant_id = r.user_id
             GROUP BY r.Restaurant_Id, r.Restaurant_Name ORDER BY orders DESC LIMIT 10"
        )->fetchAll();
        $response['riderPerformance'] = $pdo->query(
            "SELECT d.Rider_Name AS name, COUNT(o.id) AS assigned,
                    COALESCE(SUM(CASE WHEN o.status = 'Delivered' THEN 1 ELSE 0 END), 0) AS delivered
             FROM rider d LEFT JOIN orders o ON o.rider_id = d.user_id
             GROUP BY d.Rider_Id, d.Rider_Name ORDER BY assigned DESC LIMIT 10"
        )->fetchAll();
        $response['paymentMethods'] = demo_payment_method_totals($pdo);
        $response['financialSummary'] = payment_financial_summary($pdo);
    } elseif ($section === 'search') {
        if ($query === '') {
            $response['results'] = ['customers' => [], 'riders' => [], 'restaurants' => [], 'foods' => [], 'orders' => []];
        } else {
            $response['results'] = [];
            foreach ([
                'customers' => ["SELECT cu.id, cu.name, cu.email AS detail FROM {$customerSource} WHERE cu.name LIKE ? OR cu.email LIKE ? OR cu.phone LIKE ? OR cu.public_id LIKE ?", [$like, $like, $like, $like]],
                'riders' => ['SELECT Rider_Id AS id, Rider_Name AS name, Rider_Email AS detail FROM rider WHERE Rider_Id LIKE ? OR Rider_Name LIKE ? OR Rider_Email LIKE ? OR Rider_Phone LIKE ?', [$like, $like, $like, $like]],
                'restaurants' => ['SELECT Restaurant_Id AS id, Restaurant_Name AS name, Restaurant_Email AS detail FROM restaurant WHERE Restaurant_Id LIKE ? OR Restaurant_Name LIKE ? OR Restaurant_Email LIKE ?', [$like, $like, $like]],
                'foods' => ['SELECT CAST(f.id AS CHAR) AS id, f.name, u.restaurant_name AS detail FROM foods f LEFT JOIN users u ON u.id = f.restaurant_id WHERE f.name LIKE ? OR u.restaurant_name LIKE ?', [$like, $like]],
                'orders' => ['SELECT o.code AS id, o.customer_name AS name, ru.restaurant_name AS detail FROM orders o LEFT JOIN users ru ON ru.id = o.restaurant_id WHERE o.code LIKE ? OR o.customer_name LIKE ? OR ru.restaurant_name LIKE ?', [$like, $like, $like]],
            ] as $key => [$sql, $values]) {
                $stmt = $pdo->prepare($sql . ' LIMIT 5');
                $stmt->execute($values);
                $response['results'][$key] = $stmt->fetchAll();
            }
        }
    } elseif ($section === 'settings') {
        // Settings displays admin account info and schema limits using the shared overview response
    } else {
        fail('Unknown admin dashboard section', 404);
    }

    json_response($response);
}

if ($method === 'PATCH' || $method === 'PUT') {
    $data = body();
    $type = clean($data['type'] ?? '', 20);
    $id = clean($data['id'] ?? '', 50);
    $status = clean($data['status'] ?? '', 20);

    if ($type === 'food') {
        $foodId = filter_var($id, FILTER_VALIDATE_INT);
        if (!$foodId || !array_key_exists('available', $data) || !is_bool($data['available'])) fail('A valid food id and availability value are required');
        $stmt = $pdo->prepare('UPDATE foods SET available = ? WHERE id = ?');
        $stmt->execute([$data['available'] ? 1 : 0, $foodId]);
        if ($stmt->rowCount() === 0) { $exists = $pdo->prepare('SELECT 1 FROM foods WHERE id = ?'); $exists->execute([$foodId]); if (!$exists->fetchColumn()) fail('Food record not found', 404); }
        json_response(['type' => 'food', 'id' => (string) $foodId, 'available' => $data['available']]);
    }
    if (!in_array($type, ['restaurant', 'rider'], true) || $id === '') {
        fail('A valid request type and id are required');
    }
    if (!in_array($status, ['approved', 'rejected'], true)) {
        fail('Choose approve or reject');
    }

    $table = $type === 'restaurant' ? 'restaurant' : 'rider';
    $idColumn = $type === 'restaurant' ? 'Restaurant_Id' : 'Rider_Id';
    $stmt = $pdo->prepare("UPDATE {$table} SET status = ? WHERE {$idColumn} = ? AND status = 'pending'");
    $stmt->execute([$status, $id]);
    if ($stmt->rowCount() === 0) {
        fail('This request is no longer pending', 409);
    }

    if ($type === 'restaurant' && $status === 'rejected') {
        $pdo->prepare('UPDATE users SET is_open = 0 WHERE custom_id = ? AND role = \'restaurant\'')->execute([$id]);
    }

    json_response(['type' => $type, 'id' => $id, 'status' => $status]);
}

fail('Method not allowed', 405);
