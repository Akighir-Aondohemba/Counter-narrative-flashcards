<?php
/**
 * Dynamic XML sitemap: /sitemap.xml (rewritten here by .htaccess).
 * Lists static routes, every active property and every published insight,
 * with lastmod dates and image entries for Google Images.
 */
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';

$static = [
    ['/', 'daily', '1.0'],
    ['/properties', 'daily', '0.9'],
    ['/diaspora-investors', 'monthly', '0.8'],
    ['/insights', 'weekly', '0.7'],
    ['/about-solap-signature', 'monthly', '0.6'],
];

$urls = [];
$latest = null;

try {
    foreach (db()->query('SELECT slug, title, featured_image, updated_at FROM properties WHERE is_active = 1 ORDER BY sort_order, id') as $p) {
        $urls[] = [
            'loc'        => SITE_URL . '/properties/' . $p['slug'],
            'lastmod'    => date('c', strtotime($p['updated_at'])),
            'changefreq' => 'weekly',
            'priority'   => '0.8',
            'image'      => $p['featured_image'] ? ['loc' => absolute_url($p['featured_image']), 'title' => $p['title']] : null,
        ];
        $latest = max($latest ?? '', $p['updated_at']);
    }
    foreach (db()->query("SELECT slug, title, featured_image, updated_at FROM insights WHERE status = 'published' AND published_at <= NOW() ORDER BY published_at DESC") as $a) {
        $urls[] = [
            'loc'        => SITE_URL . '/insights/' . $a['slug'],
            'lastmod'    => date('c', strtotime($a['updated_at'])),
            'changefreq' => 'monthly',
            'priority'   => '0.6',
            'image'      => $a['featured_image'] ? ['loc' => absolute_url($a['featured_image']), 'title' => $a['title']] : null,
        ];
    }
} catch (Throwable $e) {
    error_log('[sitemap] ' . $e->getMessage());
    http_response_code(503);
    header('Retry-After: 600');
    exit;
}

header('Content-Type: application/xml; charset=utf-8');
header('Cache-Control: public, max-age=3600');

$x = static fn(string $s): string => htmlspecialchars($s, ENT_XML1 | ENT_QUOTES, 'UTF-8');

echo '<?xml version="1.0" encoding="UTF-8"?>' . "\n";
echo '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' . "\n";
foreach ($static as [$path, $freq, $priority]) {
    echo "  <url>\n    <loc>" . $x(SITE_URL . ($path === '/' ? '/' : $path)) . "</loc>\n";
    if ($latest && in_array($path, ['/', '/properties'], true)) {
        echo '    <lastmod>' . $x(date('c', strtotime($latest))) . "</lastmod>\n";
    }
    echo "    <changefreq>$freq</changefreq>\n    <priority>$priority</priority>\n  </url>\n";
}
foreach ($urls as $u) {
    echo "  <url>\n    <loc>" . $x($u['loc']) . "</loc>\n    <lastmod>" . $x($u['lastmod']) . "</lastmod>\n"
        . "    <changefreq>{$u['changefreq']}</changefreq>\n    <priority>{$u['priority']}</priority>\n";
    if ($u['image']) {
        echo "    <image:image>\n      <image:loc>" . $x($u['image']['loc']) . "</image:loc>\n"
            . '      <image:title>' . $x($u['image']['title']) . "</image:title>\n    </image:image>\n";
    }
    echo "  </url>\n";
}
echo '</urlset>' . "\n";
