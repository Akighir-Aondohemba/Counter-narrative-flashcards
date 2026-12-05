<?php
/**
 * GET /api/milestones.php?property_id=2   (or ?slug=guzape-hills-terraces)
 * Dated construction progress logs, newest first, plus the latest overall progress.
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/lib/bootstrap.php';

run_api(function (): void {
    api_headers(['GET']);

    $propertyId = query_int('property_id', 0, 0, PHP_INT_MAX);
    $slug = query_string('slug', 160);

    if ($propertyId === 0 && $slug !== '') {
        if (!is_valid_slug($slug)) {
            json_error('Invalid slug', 400);
        }
        $stmt = db()->prepare('SELECT id FROM properties WHERE slug = ? AND is_active = 1');
        $stmt->execute([$slug]);
        $propertyId = (int) $stmt->fetchColumn();
    }
    if ($propertyId === 0) {
        json_error('property_id or slug is required', 400);
    }

    $stmt = db()->prepare(
        'SELECT m.id, m.property_id, m.title, m.description, m.milestone_date, m.progress_pct, m.image_url
           FROM milestones m
           JOIN properties p ON p.id = m.property_id AND p.is_active = 1
          WHERE m.property_id = ?
          ORDER BY m.milestone_date DESC, m.id DESC'
    );
    $stmt->execute([$propertyId]);
    $rows = $stmt->fetchAll();
    foreach ($rows as &$row) {
        $row['id'] = (int) $row['id'];
        $row['property_id'] = (int) $row['property_id'];
        $row['progress_pct'] = (int) $row['progress_pct'];
    }
    unset($row);

    json_response([
        'success' => true,
        'data'    => $rows,
        'meta'    => [
            'property_id'     => $propertyId,
            'progress_pct'    => $rows ? max(array_column($rows, 'progress_pct')) : 0,
            'last_updated'    => $rows[0]['milestone_date'] ?? null,
        ],
    ], 200, 120);
});
