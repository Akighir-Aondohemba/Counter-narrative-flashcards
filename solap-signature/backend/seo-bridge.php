<?php
/**
 * Dynamic Crawler SEO Bridge
 *
 * .htaccess routes search/social/AI crawlers here for:
 *   /properties/:slug  → seo-bridge.php?type=property&slug=…
 *   /insights/:slug    → seo-bridge.php?type=insight&slug=…
 *   /properties        → seo-bridge.php?type=properties
 *   /insights          → seo-bridge.php?type=insights
 *
 * It returns the React app shell (app-shell.html) with unique <head> tags
 * (title, description, canonical, Open Graph, Twitter, JSON-LD) and semantic
 * fallback body markup pulled live from MySQL. Crawlers that execute JS get the
 * same React app on top, so content is equivalent for bots and humans.
 */
declare(strict_types=1);

require_once __DIR__ . '/lib/bootstrap.php';

header('Content-Type: text/html; charset=utf-8');
header('Vary: User-Agent');
header('X-Content-Type-Options: nosniff');

$type = is_string($_GET['type'] ?? null) ? $_GET['type'] : '';
$slug = is_string($_GET['slug'] ?? null) ? strtolower($_GET['slug']) : '';

try {
    switch ($type) {
        case 'property':
            render_property($slug);
            break;
        case 'insight':
            render_insight($slug);
            break;
        case 'properties':
            render_property_list();
            break;
        case 'insights':
            render_insight_list();
            break;
        default:
            render_not_found();
    }
} catch (Throwable $e) {
    error_log('[seo-bridge] ' . $e->getMessage());
    // Temporary failure: ask crawlers to come back rather than index an error page.
    http_response_code(503);
    header('Retry-After: 600');
    render_page([
        'title'       => SITE_NAME . ' | Verified Luxury Real Estate in Abuja & Lagos',
        'description' => 'Verified luxury homes and land in Abuja and Lagos.',
        'canonical'   => SITE_URL . strtok($_SERVER['REQUEST_URI'] ?? '/', '?'),
        'robots'      => 'noindex',
    ], '<main><h1>' . e(SITE_NAME) . '</h1><p>Please try again shortly.</p></main>');
}

// =============================================================== Pages

function render_property(string $slug): void
{
    if (!is_valid_slug($slug)) {
        render_not_found();
        return;
    }
    $stmt = db()->prepare('SELECT * FROM properties WHERE slug = ? AND is_active = 1 LIMIT 1');
    $stmt->execute([$slug]);
    $row = $stmt->fetch();
    if (!$row) {
        render_not_found();
        return;
    }
    $p = present_property($row);
    $url = SITE_URL . '/properties/' . $p['slug'];
    $image = absolute_url($p['featured_image'] ?: DEFAULT_OG_IMAGE);
    $price = format_naira($p['price_ngn']);
    $status = PROPERTY_STATUS_LABELS[$p['status']] ?? $p['status'];

    $title = $p['meta_title'] ?: sprintf('%s in %s, %s | %s', $p['title'], $p['area'], $p['city'], SITE_NAME);
    $description = $p['meta_description'] ?: sprintf(
        '%s for sale in %s, %s from %s. %s. Book a physical or virtual inspection.',
        $p['property_type'], $p['area'], $p['city'], $price, $p['title_document']
    );

    $m = db()->prepare('SELECT title, description, milestone_date, progress_pct FROM milestones WHERE property_id = ? ORDER BY milestone_date DESC LIMIT 5');
    $m->execute([$p['id']]);
    $milestones = $m->fetchAll();

    $residenceType = match (true) {
        $p['property_type'] === 'Land'                       => 'Place',
        stripos($p['property_type'], 'apartment') !== false,
        stripos($p['property_type'], 'penthouse') !== false => 'Apartment',
        default                                              => 'SingleFamilyResidence',
    };
    $residence = array_filter([
        '@type'         => $residenceType,
        'name'          => $p['title'],
        'description'   => $p['short_description'],
        'address'       => [
            '@type'           => 'PostalAddress',
            'streetAddress'   => $p['address'],
            'addressLocality' => $p['area'] . ', ' . $p['city'],
            'addressRegion'   => $p['state'],
            'addressCountry'  => 'NG',
        ],
        'geo'           => $p['latitude'] !== null ? ['@type' => 'GeoCoordinates', 'latitude' => $p['latitude'], 'longitude' => $p['longitude']] : null,
        'numberOfRooms' => $residenceType !== 'Place' && $p['bedrooms'] > 0 ? $p['bedrooms'] : null,
        'numberOfBathroomsTotal' => $residenceType !== 'Place' && $p['bathrooms'] > 0 ? $p['bathrooms'] : null,
        'floorSize'     => $residenceType !== 'Place' && $p['size_sqm'] > 0 ? ['@type' => 'QuantitativeValue', 'value' => $p['size_sqm'], 'unitCode' => 'MTK'] : null,
        'amenityFeature' => $residenceType !== 'Place' ? array_map(fn($f) => ['@type' => 'LocationFeatureSpecification', 'name' => $f, 'value' => true], $p['features']) : null,
    ], fn($v) => $v !== null && $v !== []);

    $jsonLd = [
        [
            '@context'      => 'https://schema.org',
            '@type'         => 'RealEstateListing',
            'name'          => $p['title'],
            'url'           => $url,
            'description'   => $description,
            'image'         => array_values(array_unique(array_map('absolute_url', array_filter(array_merge([$p['featured_image']], $p['gallery']))))),
            'datePosted'    => substr((string) $p['created_at'], 0, 10),
            'dateModified'  => date('c', strtotime((string) $p['updated_at'])),
            'about'         => $residence,
            'offers'        => [
                '@type'         => 'Offer',
                'price'         => $p['price_ngn'],
                'priceCurrency' => 'NGN',
                'availability'  => $p['status'] === 'sold-out' ? 'https://schema.org/SoldOut' : ($p['status'] === 'ready' ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder'),
                'url'           => $url,
                'seller'        => ['@id' => SITE_URL . '/#organization'],
            ],
        ],
        breadcrumb_schema([['Home', SITE_URL . '/'], ['Properties', SITE_URL . '/properties'], [$p['title'], $url]]),
        organization_schema(),
    ];

    ob_start(); ?>
<main>
  <nav aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/properties">Properties</a> › <span><?= e($p['title']) ?></span></nav>
  <article itemscope itemtype="https://schema.org/RealEstateListing">
    <header>
      <h1 itemprop="name"><?= e($p['title']) ?></h1>
      <p><?= e($p['property_type']) ?> for sale in <?= e($p['area']) ?>, <?= e($p['city']) ?> — <?= e($p['address']) ?></p>
      <p><strong>Price: <?= e($price) ?></strong> · Title: <?= e($p['title_document']) ?> · Status: <?= e($status) ?></p>
    </header>
    <?php if ($p['featured_image']): ?>
      <img src="<?= e(absolute_url($p['featured_image'])) ?>" alt="<?= e($p['title'] . ' in ' . $p['area'] . ', ' . $p['city']) ?>" width="1200" height="800">
    <?php endif; ?>
    <section>
      <h2>Key facts</h2>
      <dl>
        <?php if ($p['bedrooms'] > 0): ?><dt>Bedrooms</dt><dd><?= (int) $p['bedrooms'] ?></dd><?php endif; ?>
        <?php if ($p['bathrooms'] > 0): ?><dt>Bathrooms</dt><dd><?= (int) $p['bathrooms'] ?></dd><?php endif; ?>
        <?php if ($p['size_sqm'] > 0): ?><dt>Size</dt><dd><?= e(number_format($p['size_sqm'])) ?> sqm</dd><?php endif; ?>
        <dt>Title document</dt><dd><?= e($p['title_document']) ?></dd>
        <dt>Status</dt><dd><?= e($status) ?></dd>
        <?php if ($p['completion_date']): ?><dt>Completion</dt><dd><?= e(date('F Y', strtotime($p['completion_date']))) ?></dd><?php endif; ?>
      </dl>
    </section>
    <section itemprop="description">
      <h2>About this property</h2>
      <p><?= e($p['short_description']) ?></p>
      <?= $p['description'] /* trusted admin HTML */ ?>
    </section>
    <?php if ($p['features']): ?>
    <section>
      <h2>Features</h2>
      <ul><?php foreach ($p['features'] as $f): ?><li><?= e((string) $f) ?></li><?php endforeach; ?></ul>
    </section>
    <?php endif; ?>
    <?php if ($p['payment_plans']): ?>
    <section>
      <h2>Payment plans</h2>
      <table>
        <thead><tr><th>Plan</th><th>Initial deposit</th><th>Duration</th><th>Total price</th></tr></thead>
        <tbody>
        <?php foreach ($p['payment_plans'] as $plan): ?>
          <tr>
            <td><?= e((string) ($plan['name'] ?? '')) ?></td>
            <td><?= (int) ($plan['deposit_pct'] ?? 0) ?>%</td>
            <td><?= (int) ($plan['duration_months'] ?? 0) > 0 ? (int) $plan['duration_months'] . ' months' : 'One-off' ?></td>
            <td><?= e(format_naira((float) ($plan['total_price_ngn'] ?? $p['price_ngn']))) ?></td>
          </tr>
        <?php endforeach; ?>
        </tbody>
      </table>
    </section>
    <?php endif; ?>
    <?php if ($p['landmarks']): ?>
    <section>
      <h2>Location &amp; nearby landmarks</h2>
      <ul>
      <?php foreach ($p['landmarks'] as $l): ?>
        <li><?= e((string) ($l['name'] ?? '')) ?> — approx. <?= e((string) ($l['drive_minutes'] ?? '')) ?> min drive (<?= e((string) ($l['distance_km'] ?? '')) ?> km)</li>
      <?php endforeach; ?>
      </ul>
    </section>
    <?php endif; ?>
    <?php if ($milestones): ?>
    <section>
      <h2>Construction progress</h2>
      <ol>
      <?php foreach ($milestones as $ms): ?>
        <li><time datetime="<?= e($ms['milestone_date']) ?>"><?= e(date('j M Y', strtotime($ms['milestone_date']))) ?></time>: <?= e($ms['title']) ?> (<?= (int) $ms['progress_pct'] ?>% complete). <?= e((string) $ms['description']) ?></li>
      <?php endforeach; ?>
      </ol>
    </section>
    <?php endif; ?>
    <section>
      <h2>Book an inspection</h2>
      <p>Inspect <?= e($p['title']) ?> in person or by live video call. <a href="<?= e(whatsapp_link('Hello Solap Signature, I would like to inspect ' . $p['title'] . ' (' . $url . ')')) ?>">Chat with sales on WhatsApp</a> or call <?= e(settings()['sales_phone']) ?>.</p>
    </section>
  </article>
</main>
<?php
    $body = site_chrome((string) ob_get_clean());

    render_page([
        'title'       => $title,
        'description' => $description,
        'canonical'   => $url,
        'image'       => $image,
        'image_alt'   => $p['title'],
        'og_type'     => 'website',
        'keywords'    => $p['focus_keyword'],
        'json_ld'     => $jsonLd,
        'extra_meta'  => [
            ['property' => 'product:price:amount', 'content' => (string) $p['price_ngn']],
            ['property' => 'product:price:currency', 'content' => 'NGN'],
        ],
    ], $body);
}

function render_insight(string $slug): void
{
    if (!is_valid_slug($slug)) {
        render_not_found();
        return;
    }
    $stmt = db()->prepare("SELECT * FROM insights WHERE slug = ? AND status = 'published' AND published_at <= NOW() LIMIT 1");
    $stmt->execute([$slug]);
    $a = $stmt->fetch();
    if (!$a) {
        render_not_found();
        return;
    }
    $url = SITE_URL . '/insights/' . $a['slug'];
    $title = $a['meta_title'] ?: $a['title'] . ' | ' . SITE_NAME . ' Insights';
    $description = $a['meta_description'] ?: $a['excerpt'];
    $image = absolute_url($a['featured_image'] ?: DEFAULT_OG_IMAGE);
    $published = date('c', strtotime((string) $a['published_at']));
    $modified = date('c', strtotime((string) $a['updated_at']));

    $related = null;
    if ($a['related_property_id']) {
        $r = db()->prepare('SELECT title, slug, area, city, price_ngn FROM properties WHERE id = ? AND is_active = 1');
        $r->execute([$a['related_property_id']]);
        $related = $r->fetch() ?: null;
    }

    $jsonLd = [
        [
            '@context'         => 'https://schema.org',
            '@type'            => 'BlogPosting',
            'headline'         => mb_substr($a['title'], 0, 110),
            'description'      => $description,
            'image'            => [$image],
            'datePublished'    => $published,
            'dateModified'     => $modified,
            'author'           => ['@type' => 'Organization', 'name' => $a['author'] ?: SITE_NAME, 'url' => SITE_URL . '/about-solap-signature'],
            'publisher'        => ['@id' => SITE_URL . '/#organization'],
            'mainEntityOfPage' => ['@type' => 'WebPage', '@id' => $url],
            'articleSection'   => $a['category'],
            'keywords'         => $a['keywords'],
        ],
        breadcrumb_schema([['Home', SITE_URL . '/'], ['Insights', SITE_URL . '/insights'], [$a['title'], $url]]),
        organization_schema(),
    ];

    ob_start(); ?>
<main>
  <nav aria-label="Breadcrumb"><a href="/">Home</a> › <a href="/insights">Insights</a> › <span><?= e($a['title']) ?></span></nav>
  <article>
    <header>
      <p><?= e($a['category']) ?></p>
      <h1><?= e($a['title']) ?></h1>
      <p>By <?= e($a['author']) ?> · <time datetime="<?= e($published) ?>"><?= e(date('j F Y', strtotime((string) $a['published_at']))) ?></time></p>
      <p><?= e($a['excerpt']) ?></p>
    </header>
    <?= $a['content'] /* trusted admin HTML */ ?>
    <?php if ($related): ?>
    <aside>
      <h2>Featured property</h2>
      <p><a href="/properties/<?= e($related['slug']) ?>"><?= e($related['title']) ?></a> in <?= e($related['area']) ?>, <?= e($related['city']) ?> — from <?= e(format_naira((int) $related['price_ngn'])) ?>.</p>
    </aside>
    <?php endif; ?>
  </article>
</main>
<?php
    $body = site_chrome((string) ob_get_clean());

    render_page([
        'title'       => $title,
        'description' => $description,
        'canonical'   => $url,
        'image'       => $image,
        'image_alt'   => $a['title'],
        'og_type'     => 'article',
        'keywords'    => $a['keywords'],
        'json_ld'     => $jsonLd,
        'extra_meta'  => [
            ['property' => 'article:published_time', 'content' => $published],
            ['property' => 'article:modified_time', 'content' => $modified],
            ['property' => 'article:section', 'content' => $a['category']],
        ],
    ], $body);
}

function render_property_list(): void
{
    $rows = db()->query('SELECT * FROM properties WHERE is_active = 1 ORDER BY is_featured DESC, sort_order ASC, updated_at DESC LIMIT 200')->fetchAll();
    $items = [];
    ob_start(); ?>
<main>
  <h1>Luxury Homes &amp; Land for Sale in Abuja and Lagos</h1>
  <p>Browse verified Solap Signature developments in Maitama, Guzape, Katampe Extension, Lekki Phase 1, Ikoyi and more, with title documents, payment plans and live construction updates.</p>
  <ul>
  <?php foreach ($rows as $i => $row): $p = present_property($row);
      $items[] = ['@type' => 'ListItem', 'position' => $i + 1, 'url' => SITE_URL . '/properties/' . $p['slug'], 'name' => $p['title']]; ?>
    <li>
      <h2><a href="/properties/<?= e($p['slug']) ?>"><?= e($p['title']) ?></a></h2>
      <p><?= e($p['property_type']) ?> in <?= e($p['area']) ?>, <?= e($p['city']) ?> · <?= e(format_naira($p['price_ngn'])) ?> · <?= e($p['title_document']) ?> · <?= e(PROPERTY_STATUS_LABELS[$p['status']] ?? $p['status']) ?></p>
      <p><?= e($p['short_description']) ?></p>
    </li>
  <?php endforeach; ?>
  </ul>
</main>
<?php
    $body = site_chrome((string) ob_get_clean());
    render_page([
        'title'       => 'Properties for Sale in Abuja & Lagos | ' . SITE_NAME,
        'description' => 'Verified luxury homes, apartments and land for sale in Abuja and Lagos with FCDA C of O, R of O and Governor\'s Consent titles and flexible payment plans.',
        'canonical'   => SITE_URL . '/properties',
        'json_ld'     => [
            ['@context' => 'https://schema.org', '@type' => 'ItemList', 'name' => 'Solap Signature properties', 'itemListElement' => $items],
            breadcrumb_schema([['Home', SITE_URL . '/'], ['Properties', SITE_URL . '/properties']]),
        ],
    ], $body);
}

function render_insight_list(): void
{
    $rows = db()->query("SELECT slug, title, excerpt, category, published_at FROM insights WHERE status = 'published' AND published_at <= NOW() ORDER BY published_at DESC LIMIT 100")->fetchAll();
    ob_start(); ?>
<main>
  <h1>Real Estate Insights &amp; Buying Guides</h1>
  <p>Guides on title documents, diaspora investing, payment plans and Abuja &amp; Lagos neighbourhoods from the Solap Signature research desk.</p>
  <?php foreach ($rows as $a): ?>
    <article>
      <h2><a href="/insights/<?= e($a['slug']) ?>"><?= e($a['title']) ?></a></h2>
      <p><?= e($a['category']) ?> · <time datetime="<?= e(date('c', strtotime($a['published_at']))) ?>"><?= e(date('j M Y', strtotime($a['published_at']))) ?></time></p>
      <p><?= e($a['excerpt']) ?></p>
    </article>
  <?php endforeach; ?>
</main>
<?php
    $body = site_chrome((string) ob_get_clean());
    render_page([
        'title'       => 'Real Estate Insights & Buying Guides | ' . SITE_NAME,
        'description' => 'Expert guides on buying property in Abuja and Lagos: title documents, diaspora investing, off-plan payment plans and neighbourhood comparisons.',
        'canonical'   => SITE_URL . '/insights',
        'json_ld'     => [breadcrumb_schema([['Home', SITE_URL . '/'], ['Insights', SITE_URL . '/insights']])],
    ], $body);
}

function render_not_found(): void
{
    http_response_code(404);
    render_page([
        'title'       => 'Page not found | ' . SITE_NAME,
        'description' => 'This page is no longer available. Browse current Solap Signature properties.',
        'canonical'   => SITE_URL . '/properties',
        'robots'      => 'noindex, follow',
    ], site_chrome('<main><h1>Page not found</h1><p>This listing or article is no longer available. <a href="/properties">Browse current properties</a>.</p></main>'));
}

// =============================================================== Rendering helpers

function render_page(array $seo, string $bodyHtml): void
{
    $head = build_head($seo);
    $template = is_file(APP_SHELL_FILE) ? (string) file_get_contents(APP_SHELL_FILE) : '';

    if ($template !== '' && str_contains($template, '<div id="root"></div>')) {
        $count = 0;
        $html = preg_replace('/<!--seo-head-start-->.*?<!--seo-head-end-->/s', $head, $template, 1, $count);
        if (!$count) {
            $html = str_replace('</head>', $head . "\n</head>", $template);
        }
        // createRoot (not hydrate) replaces this fallback once the app boots.
        $html = str_replace('<div id="root"></div>', '<div id="root">' . $bodyHtml . '</div>', $html);
        echo $html;
        return;
    }

    echo "<!doctype html>\n<html lang=\"en-NG\">\n<head>\n<meta charset=\"utf-8\">\n"
        . "<meta name=\"viewport\" content=\"width=device-width, initial-scale=1\">\n"
        . $head . "\n</head>\n<body>\n" . $bodyHtml . "\n</body>\n</html>";
}

function build_head(array $seo): string
{
    $title = $seo['title'];
    $description = mb_substr(trim(preg_replace('/\s+/', ' ', strip_tags((string) $seo['description']))), 0, 300);
    $image = $seo['image'] ?? absolute_url(DEFAULT_OG_IMAGE);
    $tags = [
        '<title>' . e($title) . '</title>',
        '<meta name="description" content="' . e($description) . '">',
        '<link rel="canonical" href="' . e($seo['canonical']) . '">',
        '<meta name="robots" content="' . e($seo['robots'] ?? 'index, follow, max-image-preview:large') . '">',
        '<meta property="og:site_name" content="' . e(SITE_NAME) . '">',
        '<meta property="og:locale" content="en_NG">',
        '<meta property="og:type" content="' . e($seo['og_type'] ?? 'website') . '">',
        '<meta property="og:title" content="' . e($title) . '">',
        '<meta property="og:description" content="' . e($description) . '">',
        '<meta property="og:url" content="' . e($seo['canonical']) . '">',
        '<meta property="og:image" content="' . e($image) . '">',
        '<meta property="og:image:alt" content="' . e($seo['image_alt'] ?? $title) . '">',
        '<meta name="twitter:card" content="summary_large_image">',
        '<meta name="twitter:title" content="' . e($title) . '">',
        '<meta name="twitter:description" content="' . e($description) . '">',
        '<meta name="twitter:image" content="' . e($image) . '">',
    ];
    if (!empty($seo['keywords'])) {
        $tags[] = '<meta name="keywords" content="' . e($seo['keywords']) . '">';
    }
    foreach ($seo['extra_meta'] ?? [] as $meta) {
        $tags[] = '<meta property="' . e($meta['property']) . '" content="' . e($meta['content']) . '">';
    }
    foreach ($seo['json_ld'] ?? [] as $schema) {
        $tags[] = '<script type="application/ld+json">'
            . json_encode($schema, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_HEX_AMP)
            . '</script>';
    }
    return implode("\n", $tags);
}

function site_chrome(string $main): string
{
    $s = settings();
    return '<header><a href="/"><strong>' . e(SITE_NAME) . '</strong></a>'
        . '<nav aria-label="Main"><a href="/properties">Properties</a> · <a href="/diaspora-investors">Diaspora Investors</a> · '
        . '<a href="/insights">Insights</a> · <a href="/about-solap-signature">About</a></nav></header>'
        . $main
        . '<footer><p>' . e(LEGAL_NAME) . ' · Abuja &amp; Lagos, Nigeria · Tel: ' . e($s['sales_phone'])
        . ' · Email: ' . e($s['sales_email']) . '</p></footer>';
}

function whatsapp_link(string $text): string
{
    return 'https://wa.me/' . settings()['whatsapp_number'] . '?text=' . rawurlencode($text);
}

function breadcrumb_schema(array $crumbs): array
{
    return [
        '@context'        => 'https://schema.org',
        '@type'           => 'BreadcrumbList',
        'itemListElement' => array_map(
            fn($c, $i) => ['@type' => 'ListItem', 'position' => $i + 1, 'name' => $c[0], 'item' => $c[1]],
            $crumbs,
            array_keys($crumbs)
        ),
    ];
}

function organization_schema(): array
{
    $s = settings();
    return [
        '@context'  => 'https://schema.org',
        '@type'     => 'RealEstateAgent',
        '@id'       => SITE_URL . '/#organization',
        'name'      => SITE_NAME,
        'legalName' => LEGAL_NAME,
        'url'       => SITE_URL . '/',
        'logo'      => absolute_url('/images/logo.svg'),
        'telephone' => $s['sales_phone'],
        'email'     => $s['sales_email'],
        'areaServed' => ['Abuja', 'Lagos'],
        'address'   => ['@type' => 'PostalAddress', 'addressLocality' => 'Abuja', 'addressRegion' => 'FCT', 'addressCountry' => 'NG'],
    ];
}
