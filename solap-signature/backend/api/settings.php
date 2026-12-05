<?php
/**
 * GET /api/settings.php — public, admin-editable settings the frontend needs
 * (₦/$ exchange rate for the currency toggle, WhatsApp number, sales contacts).
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/lib/bootstrap.php';

run_api(function (): void {
    api_headers(['GET']);
    json_response(['success' => true, 'data' => settings()], 200, 300);
});
