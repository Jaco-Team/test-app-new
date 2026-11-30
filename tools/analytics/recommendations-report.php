<?php
declare(strict_types=1);

// PHP 8 CLI, pdo_mysql. START включительно, END исключительно, время БД сайта.
// REPORT_DB_DSN, REPORT_DB_USER, REPORT_DB_PASSWORD — подключение с правами SELECT.
// В stdout выводятся только агрегаты. NULL означает недостаток наблюдений.

function recommendationReport(PDO $db, string $start, string $end, string $host): array
{
    foreach ([$start, $end] as $timestamp) {
        $date = DateTimeImmutable::createFromFormat('!Y-m-d H:i:s', $timestamp);
        if (!$date || $date->format('Y-m-d H:i:s') !== $timestamp) {
            throw new InvalidArgumentException('Время нужно указать в формате YYYY-MM-DD HH:MM:SS');
        }
    }
    if ($start >= $end || trim($host) === '') {
        throw new InvalidArgumentException('Укажите хост и непустой период');
    }

    // Маркер пишет proxy при регистрации сессии. Cookie и исторические визиты
    // сами по себе не подтверждают участие в эксперименте.
    $visitCtes = "
        WITH tagged AS (
            SELECT vid, sid, started_at, JSON_UNQUOTE(JSON_EXTRACT(
                CASE WHEN JSON_VALID(utm) THEN utm END, '$.jaco_rec_experiment'
            )) AS marker
            FROM jaco_site_rolls.visits
            WHERE host = ? AND started_at >= ? AND started_at < ?
        ), sessions AS (
            SELECT * FROM tagged WHERE marker IN ('recommendations_v1.control', 'recommendations_v1.treatment')
        ), linked AS (
            SELECT s.vid, l.point_id, l.order_id FROM jaco_site_rolls.site_order_visits l
            JOIN sessions s ON s.sid = l.sid AND s.vid = l.vid
            WHERE l.created_at >= s.started_at AND l.created_at < ?
        )";
    $params = [$host, $start, $end, $end];
    // У каждого заказа свой шард точки. Один и тот же order_id встречается в разных базах.
    $points = $db->prepare($visitCtes . '
        SELECT DISTINCT l.point_id, p.base FROM linked l
        LEFT JOIN jaco_main_rolls.points p ON p.id = l.point_id');
    $points->execute($params);
    $shards = [];
    foreach ($points as $point) {
        $base = $point['base'];
        if (!is_string($base) || !preg_match('/^jaco_rolls_[0-9]+$/D', $base)) {
            throw new RuntimeException('Не определена база для точки ' . $point['point_id']);
        }
        $id = (int) $point['point_id'];
        $shards[] = "
            SELECT l.vid, MIN(son.summ) AS summ,
                   CASE WHEN COUNT(son.summ) <> COUNT(*) OR MIN(son.summ) <> MAX(son.summ)
                        THEN 1 ELSE 0 END AS invalid_amount
            FROM linked l
            JOIN jaco_site_rolls.site_orders_new son
              ON son.point_id = l.point_id AND son.order_id = l.order_id
            JOIN `$base`.orders o ON o.id = son.order_id
            WHERE l.point_id = $id AND son.is_client = 2
              AND o.is_delete = 0 AND o.status_order = 6
            GROUP BY l.point_id, l.order_id, l.vid";
    }
    $finalOrders = $shards ? implode(' UNION ALL ', $shards)
        : 'SELECT NULL AS vid, NULL AS summ, NULL AS invalid_amount WHERE 1=0';
    $query = $db->prepare($visitCtes . ", cohort AS (
            SELECT vid, MIN(marker) AS min_marker, MAX(marker) AS max_marker FROM sessions GROUP BY vid
        ), final_orders AS ($finalOrders), purchases AS (
            SELECT vid, COUNT(*) AS orders, SUM(summ) AS revenue, MAX(invalid_amount) AS invalid_amount
            FROM final_orders GROUP BY vid
        )
        SELECT c.*, COALESCE(p.orders, 0) AS orders, COALESCE(p.revenue, 0) AS revenue, p.invalid_amount
        FROM cohort c LEFT JOIN purchases p ON p.vid = c.vid
    ");
    $query->execute($params);

    $empty = ['visitors' => 0, 'buyers' => 0, 'orders' => 0, 'revenue' => 0.0,
        'sum_orders_squared' => 0.0, 'sum_revenue_squared' => 0.0, 'sum_cross' => 0.0];
    $groups = ['control' => $empty, 'treatment' => $empty];
    $invalid = 0;
    $mismatched = 0;
    foreach ($query as $row) {
        $vid = (string) $row['vid'];
        if (!preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iD', $vid)) {
            ++$invalid;
            continue;
        }
        $arm = hexdec(substr($vid, 0, 8)) % 100 < 50 ? 'control' : 'treatment';
        if ($row['min_marker'] !== $row['max_marker'] || $row['min_marker'] !== 'recommendations_v1.' . $arm) {
            ++$mismatched;
            continue;
        }
        if ($row['invalid_amount']) {
            throw new RuntimeException('У одного из завершённых заказов не определена однозначная сумма');
        }
        $orders = (int) $row['orders'];
        $revenue = (float) $row['revenue'];
        $g = &$groups[$arm];
        ++$g['visitors'];
        $g['buyers'] += (int) ($orders > 0);
        $g['orders'] += $orders;
        $g['revenue'] += $revenue;
        $g['sum_orders_squared'] += $orders ** 2;
        $g['sum_revenue_squared'] += $revenue ** 2;
        $g['sum_cross'] += $orders * $revenue;
        unset($g);
    }
    $result = [
        'experiment' => 'recommendations_v1', 'host' => $host,
        'start_inclusive' => $start, 'end_exclusive' => $end,
        'invalid_visitor_ids_excluded' => $invalid,
        'mismatched_assignment_excluded' => $mismatched,
        'coverage' => 'Период должен целиком попадать в непрерывный запуск 50/50 на этом хосте. '
            . 'Когорта включает уникальные vid помеченных сессий, начавшихся в периоде. '
            . 'Заказы без точной связи vid + sid с сессией хоста не атрибутируются. '
            . 'Их долю для одного хоста из этих таблиц восстановить нельзя.',
    ];
    $variances = [];
    foreach ($groups as $arm => $g) {
        $n = $g['visitors'];
        $o = $g['orders'];
        $r = $g['revenue'];
        $aov = $o ? $r / $o : null;
        $result[$arm] = [
            'visitors' => $n, 'buyers' => $g['buyers'], 'orders' => $o, 'revenue' => $r,
            'average_order' => $aov, 'buyer_conversion' => $n ? $g['buyers'] / $n : null,
            'revenue_per_visitor' => $n ? $r / $n : null,
        ];
        // Для отношения сумм используем остаток revenue_i − AOV × orders_i
        // по каждому vid. Два заказа одного посетителя принадлежат одному кластеру.
        $variances[$arm]['average_order'] = $g['buyers'] >= 2
            ? $n / ($n - 1) / ($o ** 2) * max(0, $g['sum_revenue_squared']
                - 2 * $aov * $g['sum_cross'] + ($aov ** 2) * $g['sum_orders_squared'])
            : null;
        $variances[$arm]['revenue_per_visitor'] = $n >= 2 && $g['buyers'] >= 2
            ? max(0, $g['sum_revenue_squared'] - ($r ** 2) / $n) / ($n * ($n - 1))
            : null;
    }
    foreach ($result['control'] as $key => $control) {
        $treatment = $result['treatment'][$key];
        $delta = $control !== null && $treatment !== null ? $treatment - $control : null;
        $result['treatment_minus_control'][$key] = $delta;
        if (!array_key_exists($key, $variances['control'])) {
            continue;
        }
        $vc = $variances['control'][$key];
        $vt = $variances['treatment'][$key];
        $interval = null;
        if ($vc !== null && $vt !== null) {
            $half = 1.96 * sqrt($vc + $vt);
            $interval = [$delta - $half, $delta + $half];
        }
        $result['effects'][$key] = [
            'absolute_ci95' => $interval,
            'relative_lift_percent' => $control > 0 && $delta !== null ? $delta / $control * 100 : null,
        ];
    }
    return $result;
}

if (realpath($_SERVER['SCRIPT_FILENAME']) === __FILE__) {
    try {
        if ($argc !== 4) {
            throw new InvalidArgumentException('php tools/analytics/recommendations-report.php "START" "END" HOST');
        }
        $dsn = (string) getenv('REPORT_DB_DSN');
        if (!str_starts_with($dsn, 'mysql:')) {
            throw new InvalidArgumentException('Укажите REPORT_DB_DSN для MySQL/MariaDB');
        }
        $db = new PDO($dsn, getenv('REPORT_DB_USER') ?: null, getenv('REPORT_DB_PASSWORD') ?: null,
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_EMULATE_PREPARES => false,
             PDO::MYSQL_ATTR_USE_BUFFERED_QUERY => false]);
        $db->exec('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
        $db->beginTransaction();
        $result = recommendationReport($db, $argv[1], $argv[2], $argv[3]);
        $db->commit();
        echo json_encode($result, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR), PHP_EOL;
    } catch (Throwable $e) {
        fwrite(STDERR, $e->getMessage() . PHP_EOL);
        exit(1);
    }
}
