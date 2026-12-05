<?php
/**
 * GET /api/properties.php                → filtered listing
 * GET /api/properties.php?slug=the-slug  → single property
 *
 * Filters: city, area, type, status, title, min_price, max_price, bedrooms (minimum),
 *          featured=1, q (search), sort=newest|price_asc|price_desc|featured, page, limit (max 200)
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/lib/bootstrap.php';

run_api(function (): void {
    api_headers(['GET']);

    $slug = query_string('slug', 160);
    if ($slug !== '') {
        if (!is_valid_slug($slug)) {
            json_error('Invalid slug', 400);
        }
        $stmt = db()->prepare('SELECT * FROM properties WHERE slug = ? AND is_active = 1 LIMIT 1');
        $stmt->execute([$slug]);
        $row = $stmt->fetch();
        if (!$row) {
            json_error('Property not found', 404);
        }
        json_response(['success' => true, 'data' => present_property($row)], 200, 60);
    }

    $where = ['is_active = 1'];
    $params = [];

    $exact = ['city' => 'city', 'area' => 'area', 'type' => 'property_type', 'title' => 'title_document'];
    foreach ($exact as $param => $column) {
        $value = query_string($param, 80);
        if ($value !== '') {
            $where[] = "$column = ?";
            $params[] = $value;
        }
    }

    $status = query_string('status', 30);
    if ($status !== '' && array_key_exists($status, PROPERTY_STATUS_LABELS)) {
        $where[] = 'status = ?';
        $params[] = $status;
    }

    $minPrice = query_int('min_price', 0, 0, PHP_INT_MAX);
    if ($minPrice > 0) {
        $where[] = 'price_ngn >= ?';
        $params[] = $minPrice;
    }
    $maxPrice = query_int('max_price', 0, 0, PHP_INT_MAX);
    if ($maxPrice > 0) {
        $where[] = 'price_ngn <= ?';
        $params[] = $maxPrice;
    }
    $bedrooms = query_int('bedrooms', 0, 0, 20);
    if ($bedrooms > 0) {
        $where[] = 'bedrooms >= ?';
        $params[] = $bedrooms;
    }
    if (query_string('featured', 1) === '1') {
        $where[] = 'is_featured = 1';
    }

    $q = query_string('q', 80);
    if ($q !== '') {
        $where[] = '(title LIKE ? OR area LIKE ? OR city LIKE ? OR property_type LIKE ? OR short_description LIKE ?)';
        array_push($params, ...array_fill(0, 5, like_escape($q)));
    }

    $orderBy = match (query_string('sort', 20)) {
        'price_asc'  => 'price_ngn ASC',
        'price_desc' => 'price_ngn DESC',
        'newest'     => 'created_at DESC',
        default      => 'is_featured DESC, sort_order ASC, updated_at DESC',
    };

    $limit = query_int('limit', 24, 1, 200);
    $page = query_int('page', 1, 1, 10000);
    $offset = ($page - 1) * $limit;
    $whereSql = implode(' AND ', $where);

    $count = db()->prepare("SELECT COUNT(*) FROM properties WHERE $whereSql");
    $count->execute($params);
    $total = (int) $count->fetchColumn();

    // LIMIT/OFFSET are validated integers, safe to inline (PDO cannot bind them as strings with native prepares).
    $stmt = db()->prepare("SELECT * FROM properties WHERE $whereSql ORDER BY $orderBy LIMIT $limit OFFSET $offset");
    $stmt->execute($params);
    $rows = array_map('present_property', $stmt->fetchAll());

    json_response([
        'success' => true,
        'data'    => $rows,
        'meta'    => ['total' => $total, 'page' => $page, 'limit' => $limit, 'pages' => (int) ceil($total / $limit)],
    ], 200, 60);
});
