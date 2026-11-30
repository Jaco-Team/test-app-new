<?php
declare(strict_types=1);

require __DIR__ . '/../../tools/analytics/recommendations-report.php';

$db = new PDO('sqlite::memory:', null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
// В SQLite JSON_EXTRACT уже возвращает строку без JSON-кавычек.
$db->sqliteCreateFunction('JSON_UNQUOTE', static fn ($value) => $value, 1);
foreach (['jaco_site_rolls', 'jaco_main_rolls', 'jaco_rolls_1', 'jaco_rolls_2'] as $schema) {
    $db->exec("ATTACH DATABASE ':memory:' AS $schema");
}
$db->exec('CREATE TABLE jaco_site_rolls.visits (vid TEXT, sid TEXT PRIMARY KEY, host TEXT, started_at TEXT, utm TEXT)');
$db->exec('CREATE TABLE jaco_site_rolls.site_order_visits (point_id INTEGER, order_id INTEGER, vid TEXT, sid TEXT, created_at TEXT)');
$db->exec('CREATE TABLE jaco_site_rolls.site_orders_new (point_id INTEGER, order_id INTEGER, summ REAL, is_client INTEGER)');
$db->exec('CREATE TABLE jaco_main_rolls.points (id INTEGER, base TEXT)');
$db->exec("INSERT INTO jaco_main_rolls.points VALUES (1,'jaco_rolls_1'),(2,'jaco_rolls_2')");
foreach ([1, 2] as $point) {
    $db->exec("CREATE TABLE jaco_rolls_$point.orders (id INTEGER PRIMARY KEY, status_order INTEGER, is_delete INTEGER)");
}

function visitor(int $bucket): string
{
    return sprintf('%08x-0000-4000-8000-000000000001', $bucket);
}
function checkNear(mixed $got, float $want): void
{
    if (!is_numeric($got) || abs($got - $want) > 0.000001) {
        throw new RuntimeException(json_encode(['got' => $got, 'want' => $want]));
    }
}
$day = '2026-10-01 ';
$host = 'example.test';
$visit = function (string $sid, int $bucket, ?string $arm, string $host = 'example.test', string $at = '08:00:00')
    use ($db, $day): void {
    $db->prepare('INSERT INTO jaco_site_rolls.visits VALUES (?,?,?,?,?)')->execute([
        visitor($bucket), $sid, $host, $day . $at,
        $arm ? json_encode(['jaco_rec_experiment' => 'recommendations_v1.' . $arm]) : '{}',
    ]);
};
$order = function (int $point, int $id, int $bucket, ?string $sid, int $sum, int $status = 6,
    int $deleted = 0, int $client = 2, string $at = '09:00:00') use ($db, $day): void {
    $db->prepare("INSERT INTO jaco_rolls_$point.orders VALUES (?,?,?)")->execute([$id, $status, $deleted]);
    $db->prepare('INSERT INTO jaco_site_rolls.site_orders_new VALUES (?,?,?,?)')->execute([$point, $id, $sum, $client]);
    $db->prepare('INSERT INTO jaco_site_rolls.site_order_visits VALUES (?,?,?,?,?)')->execute([
        $point, $id, visitor($bucket), $sid, $day . $at,
    ]);
};
foreach ([0, 1, 2, 49, 50, 51, 98, 99] as $b) {
    $visit("s$b", $b, $b < 50 ? 'control' : 'treatment');
}
$visit('return', 0, 'control');
$visit('another-host', 0, 'control', 'other.test');
$visit('untagged', 0, null);
$visit('historical', 32, null);
$visit('conflict-c', 3, 'control');
$visit('conflict-t', 3, 'treatment');
$visit('wrong-arm', 4, 'treatment');
$visit('end', 5, 'control', $host, '12:00:00');
$vidV1 = '00000000-0000-1000-8000-000000000001';
$db->prepare('INSERT INTO jaco_site_rolls.visits VALUES (?,?,?,?,?)')->execute([
    $vidV1, 'not-v4', $host, $day . '08:00:00', '{"jaco_rec_experiment":"recommendations_v1.control"}',
]);
$order(1, 1, 0, 's0', 100);
$order(1, 2, 0, 'return', 200);
$order(1, 3, 1, 's1', 300);
$order(2, 1, 50, 's50', 350);
$order(2, 2, 50, 's50', 250);
$order(2, 3, 51, 's51', 300);
$order(1, 4, 0, 's0', 999, 3);
$order(1, 5, 0, 's0', 999, 6, 1);
$order(1, 6, 0, 's0', 999, 6, 0, 1);
$order(1, 7, 0, 'another-host', 999);
$order(1, 8, 0, null, 999);
$order(1, 9, 0, 's50', 999);
$order(1, 10, 0, 's0', 999, 6, 0, 2, '12:00:00');
$order(1, 11, 0, 's0', 999, 6, 0, 2, '07:59:59');
$order(1, 12, 0, 'untagged', 999);
$order(1, 13, 3, 'conflict-t', 999);
$db->exec('INSERT INTO jaco_site_rolls.site_orders_new VALUES (1,1,100,2)');
$r = recommendationReport($db, $day . '08:00:00', $day . '12:00:00', $host);
checkNear($r['invalid_visitor_ids_excluded'], 1);
checkNear($r['mismatched_assignment_excluded'], 2);
foreach (['control', 'treatment'] as $arm) {
    checkNear($r[$arm]['visitors'], 4);
    checkNear($r[$arm]['buyers'], 2);
    checkNear($r[$arm]['orders'], 3);
    checkNear($r[$arm]['buyer_conversion'], 0.5);
}
checkNear($r['control']['average_order'], 200);
checkNear($r['treatment']['revenue'], 900);
checkNear($r['treatment_minus_control']['average_order'], 100);
checkNear($r['treatment_minus_control']['revenue_per_visitor'], 75);
checkNear($r['effects']['average_order']['relative_lift_percent'], 50);
// Контроль: остатки y − 200x равны −100, 100, 0, 0; в тесте все остатки нулевые.
checkNear($r['effects']['average_order']['absolute_ci95'][0], 100 - 1.96 * sqrt(4 * 20000 / (3 * 9)));
checkNear($r['effects']['revenue_per_visitor']['absolute_ci95'][1], 75 + 1.96 * sqrt((90000 + 247500) / 12));
$empty = recommendationReport($db, $day . '08:00:00', $day . '12:00:00', 'absent.test');
if ($empty['effects']['average_order']['absolute_ci95'] !== null || $empty['control']['average_order'] !== null) {
    throw new RuntimeException('Пустые группы должны давать NULL');
}
echo "Проверка когорт, заказов сайта и интервалов пройдена.\n";
