<?php
/**
 * One-click CSV export of captured leads (opens cleanly in Excel / Google Sheets).
 * Optional filters: ?from=YYYY-MM-DD&to=YYYY-MM-DD&type=inspection
 */
declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';
require_login();

$where = [];
$params = [];
foreach (['from' => '>=', 'to' => '<='] as $key => $op) {
    $value = is_string($_GET[$key] ?? null) ? $_GET[$key] : '';
    $date = DateTimeImmutable::createFromFormat('!Y-m-d', $value);
    if ($date && $date->format('Y-m-d') === $value) {
        $where[] = "DATE(l.created_at) $op ?";
        $params[] = $value;
    }
}
$type = is_string($_GET['type'] ?? null) ? $_GET['type'] : '';
if (in_array($type, ['inspection', 'brochure', 'callback', 'diaspora', 'enquiry'], true)) {
    $where[] = 'l.lead_type = ?';
    $params[] = $type;
}

$stmt = db()->prepare(
    'SELECT l.id, l.created_at, l.lead_type, l.status, l.name, l.phone, l.email, l.country,
            p.title AS property, l.preferred_date, l.inspection_mode, l.budget, l.message,
            l.utm_source, l.utm_medium, l.utm_campaign, l.page_url
       FROM leads l LEFT JOIN properties p ON p.id = l.property_id'
    . ($where ? ' WHERE ' . implode(' AND ', $where) : '')
    . ' ORDER BY l.created_at DESC'
);
$stmt->execute($params);

$filename = 'solap-signature-leads-' . date('Y-m-d-His') . '.csv';
header('Content-Type: text/csv; charset=utf-8');
header('Content-Disposition: attachment; filename="' . $filename . '"');

$out = fopen('php://output', 'wb');
fwrite($out, "\xEF\xBB\xBF"); // UTF-8 BOM so Excel shows ₦ and accents correctly
fputcsv($out, ['ID', 'Created', 'Type', 'Status', 'Name', 'Phone', 'Email', 'Country', 'Property', 'Preferred date',
    'Inspection mode', 'Budget', 'Message', 'UTM source', 'UTM medium', 'UTM campaign', 'Page URL'], ',', '"', '\\');

// Neutralise spreadsheet formula injection: cells starting with = @ tab CR, or + / - followed by
// anything other than a plain phone/number (so "+44 7700 900123" stays readable).
$safe = static fn($v) => is_string($v) && preg_match('/^[=@\t\r]|^[+\-](?![\d\s().\-]+$)/', $v) ? "'" . $v : $v;

while ($row = $stmt->fetch(PDO::FETCH_NUM)) {
    fputcsv($out, array_map($safe, $row), ',', '"', '\\');
}
fclose($out);
