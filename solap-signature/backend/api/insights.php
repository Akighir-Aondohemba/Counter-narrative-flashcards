<?php
/**
 * GET /api/insights.php                          → published articles (no body)
 *     ?category=Diaspora&q=title&page=1&limit=12
 * GET /api/insights.php?slug=the-slug            → single article with body + related property
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/lib/bootstrap.php';

run_api(function (): void {
    api_headers(['GET']);

    $published = "status = 'published' AND published_at IS NOT NULL AND published_at <= NOW()";
    $slug = query_string('slug', 160);

    if ($slug !== '') {
        if (!is_valid_slug($slug)) {
            json_error('Invalid slug', 400);
        }
        $stmt = db()->prepare("SELECT * FROM insights WHERE slug = ? AND $published LIMIT 1");
        $stmt->execute([$slug]);
        $article = $stmt->fetch();
        if (!$article) {
            json_error('Article not found', 404);
        }
        $article['id'] = (int) $article['id'];
        $article['related_property'] = null;
        if (!empty($article['related_property_id'])) {
            $p = db()->prepare('SELECT * FROM properties WHERE id = ? AND is_active = 1');
            $p->execute([(int) $article['related_property_id']]);
            $row = $p->fetch();
            $article['related_property'] = $row ? present_property($row) : null;
        }
        json_response(['success' => true, 'data' => $article], 200, 120);
    }

    $where = [$published];
    $params = [];
    $category = query_string('category', 80);
    if ($category !== '') {
        $where[] = 'category = ?';
        $params[] = $category;
    }
    $q = query_string('q', 80);
    if ($q !== '') {
        $where[] = '(title LIKE ? OR excerpt LIKE ? OR keywords LIKE ?)';
        array_push($params, like_escape($q), like_escape($q), like_escape($q));
    }

    $limit = query_int('limit', 12, 1, 100);
    $page = query_int('page', 1, 1, 10000);
    $offset = ($page - 1) * $limit;
    $whereSql = implode(' AND ', $where);

    $count = db()->prepare("SELECT COUNT(*) FROM insights WHERE $whereSql");
    $count->execute($params);
    $total = (int) $count->fetchColumn();

    $stmt = db()->prepare(
        "SELECT id, slug, title, excerpt, category, keywords, featured_image, author, related_property_id,
                meta_title, meta_description, published_at, updated_at
           FROM insights WHERE $whereSql ORDER BY published_at DESC LIMIT $limit OFFSET $offset"
    );
    $stmt->execute($params);
    $rows = $stmt->fetchAll();
    foreach ($rows as &$row) {
        $row['id'] = (int) $row['id'];
    }
    unset($row);

    $categories = db()->query("SELECT DISTINCT category FROM insights WHERE $published ORDER BY category")
        ->fetchAll(PDO::FETCH_COLUMN);

    json_response([
        'success' => true,
        'data'    => $rows,
        'meta'    => [
            'total' => $total, 'page' => $page, 'limit' => $limit,
            'pages' => (int) ceil($total / $limit), 'categories' => $categories,
        ],
    ], 200, 120);
});
