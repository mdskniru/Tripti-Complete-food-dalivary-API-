<?php
declare(strict_types=1);

const DEMO_PAYMENT_METHODS = ['Demo bKash', 'Demo Nagad', 'Demo Card'];
const RIDER_DELIVERY_COMMISSION = 50.00;

function is_demo_payment_method(string $method): bool
{
    return in_array($method, DEMO_PAYMENT_METHODS, true);
}

/** Older installations can continue serving COD orders before the optional demo ledger migration is applied. */
function demo_payment_table_available(PDO $pdo): bool
{
    static $available = null;
    if ($available === null) {
        try {
            $pdo->query('SELECT 1 FROM demo_payments LIMIT 0');
            $available = true;
        } catch (PDOException $error) {
            $available = false;
        }
    }
    return $available;
}

function payment_financial_summary(PDO $pdo, string $whereSql = '1 = 1', array $params = []): array
{
    $ledgerAvailable = demo_payment_table_available($pdo);
    $demoSelect = $ledgerAvailable
        ? ", COALESCE(SUM(CASE WHEN p.status = 'succeeded' AND BINARY p.payment_method = BINARY o.payment THEN p.amount ELSE 0 END), 0) AS demo_paid_amount,
           COUNT(DISTINCT CASE WHEN p.status = 'succeeded' AND BINARY p.payment_method = BINARY o.payment THEN o.id END) AS demo_paid_count"
        : ', NULL AS demo_paid_amount, NULL AS demo_paid_count';
    $join = $ledgerAvailable ? ' LEFT JOIN demo_payments p ON p.order_id = o.id' : '';
    $stmt = $pdo->prepare(
        "SELECT COUNT(DISTINCT o.id) AS order_count,
                COALESCE(SUM(CASE WHEN o.status <> 'Rejected' THEN o.total ELSE 0 END), 0) AS order_value,
                COALESCE(SUM(CASE WHEN o.payment = 'COD' AND o.status <> 'Rejected' THEN o.total ELSE 0 END), 0) AS cod_order_value,
                COUNT(DISTINCT CASE WHEN o.payment = 'COD' AND o.status <> 'Rejected' THEN o.id END) AS cod_order_count
                {$demoSelect}
         FROM orders o{$join} WHERE {$whereSql}"
    );
    $stmt->execute($params);
    $row = $stmt->fetch() ?: [];

    return [
        'orderCount' => (int) ($row['order_count'] ?? 0),
        'orderValue' => (float) ($row['order_value'] ?? 0),
        'codOrderValue' => (float) ($row['cod_order_value'] ?? 0),
        'demoPaidAmount' => $row['demo_paid_amount'] !== null ? (float) $row['demo_paid_amount'] : null,
        'codOrderCount' => (int) ($row['cod_order_count'] ?? 0),
        'demoPaidCount' => $row['demo_paid_count'] !== null ? (int) $row['demo_paid_count'] : null,
        'demoPaymentLedgerAvailable' => $ledgerAvailable,
        'codCollectionTracked' => false,
    ];
}

function demo_payment_method_totals(PDO $pdo, string $whereSql = '1 = 1', array $params = []): array
{
    $ledgerAvailable = demo_payment_table_available($pdo);
    $paidSelect = $ledgerAvailable
        ? ", COALESCE(SUM(CASE WHEN p.status = 'succeeded' AND BINARY p.payment_method = BINARY o.payment THEN p.amount ELSE 0 END), 0) AS demo_paid_amount"
        : ', NULL AS demo_paid_amount';
    $join = $ledgerAvailable ? ' LEFT JOIN demo_payments p ON p.order_id = o.id' : '';
    $stmt = $pdo->prepare(
        "SELECT o.payment, COUNT(DISTINCT o.id) AS order_count,
                COALESCE(SUM(CASE WHEN o.status <> 'Rejected' THEN o.total ELSE 0 END), 0) AS order_value
                {$paidSelect}
         FROM orders o{$join} WHERE {$whereSql}
         GROUP BY o.payment ORDER BY o.payment"
    );
    $stmt->execute($params);
    return $stmt->fetchAll();
}
