<?php
/**
 * POST /api/leads.php  (JSON or form-encoded)
 *
 * {
 *   "lead_type": "inspection" | "brochure" | "callback" | "diaspora" | "enquiry",
 *   "name": "Ada Obi", "phone": "+2348012345678", "email": "ada@example.com",
 *   "country": "United Kingdom", "property_id": 2,
 *   "preferred_date": "2026-12-12", "inspection_mode": "physical" | "virtual",
 *   "budget": "₦100m – ₦300m", "message": "...",
 *   "utm_source": "", "utm_medium": "", "utm_campaign": "", "page_url": "",
 *   "website": ""   // honeypot: must stay empty
 * }
 */
declare(strict_types=1);

require_once dirname(__DIR__) . '/lib/bootstrap.php';

run_api(function (): void {
    api_headers(['POST']);

    $raw = file_get_contents('php://input', false, null, 0, 65536) ?: '';
    $input = str_contains($_SERVER['CONTENT_TYPE'] ?? '', 'application/json')
        ? (json_decode($raw, true) ?: [])
        : $_POST;
    if (!is_array($input)) {
        json_error('Invalid request body');
    }

    $field = static function (string $key, int $max = 255) use ($input): string {
        $value = $input[$key] ?? '';
        if (!is_scalar($value)) {
            return '';
        }
        $value = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', (string) $value) ?? '';
        if ($key !== 'message') {
            $value = preg_replace('/[\r\n\t]+/', ' ', $value) ?? ''; // single-line fields
        }
        $value = trim($value);
        return mb_substr($value, 0, $max);
    };

    // Honeypot: pretend success so bots don't retry.
    if ($field('website') !== '') {
        json_response(['success' => true, 'message' => 'Thank you.']);
    }

    $errors = [];
    $leadType = $field('lead_type', 20);
    if (!in_array($leadType, ['inspection', 'brochure', 'callback', 'diaspora', 'enquiry'], true)) {
        $errors['lead_type'] = 'Unknown request type.';
    }

    $name = $field('name', 120);
    if (mb_strlen($name) < 2) {
        $errors['name'] = 'Please enter your full name.';
    }

    $phone = $field('phone', 40);
    if (!preg_match('/^\+?[0-9][0-9\s\-().]{6,24}$/', $phone)) {
        $errors['phone'] = 'Please enter a valid phone number, with country code if outside Nigeria.';
    }

    $email = $field('email', 190);
    if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $errors['email'] = 'Please enter a valid email address.';
    }
    if ($leadType === 'brochure' && $email === '') {
        $errors['email'] = 'We need your email to send the brochure.';
    }

    $propertyId = filter_var($input['property_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]) ?: null;
    $property = null;
    if ($propertyId !== null) {
        $stmt = db()->prepare('SELECT id, title, slug, brochure_url FROM properties WHERE id = ? AND is_active = 1');
        $stmt->execute([$propertyId]);
        $property = $stmt->fetch() ?: null;
        if ($property === null) {
            $propertyId = null;
        }
    }

    $preferredDate = $field('preferred_date', 10);
    if ($preferredDate !== '') {
        $date = DateTimeImmutable::createFromFormat('!Y-m-d', $preferredDate);
        if (!$date || $date->format('Y-m-d') !== $preferredDate || $date < new DateTimeImmutable('today')) {
            $errors['preferred_date'] = 'Please choose a date from today onwards.';
        }
    } else {
        $preferredDate = null;
    }
    if ($leadType === 'inspection' && $preferredDate === null) {
        $errors['preferred_date'] = 'Please choose an inspection date.';
    }

    $mode = $field('inspection_mode', 10);
    $mode = in_array($mode, ['physical', 'virtual'], true) ? $mode : null;

    if ($errors) {
        json_error('Please correct the highlighted fields.', 422, ['errors' => $errors]);
    }

    // Simple per-IP rate limit.
    $ip = client_ip();
    $recent = db()->prepare('SELECT COUNT(*) FROM leads WHERE ip_address = ? AND created_at > (NOW() - INTERVAL ? MINUTE)');
    $recent->execute([$ip, LEAD_RATE_WINDOW_MIN]);
    if ((int) $recent->fetchColumn() >= LEAD_RATE_LIMIT) {
        json_error('Too many requests. Please try again in a few minutes or chat with us on WhatsApp.', 429);
    }

    $stmt = db()->prepare(
        'INSERT INTO leads (lead_type, name, email, phone, country, property_id, preferred_date, inspection_mode,
                            budget, message, utm_source, utm_medium, utm_campaign, page_url, ip_address, user_agent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    );
    $stmt->execute([
        $leadType, $name, $email, $phone, $field('country', 80), $propertyId, $preferredDate, $mode,
        $field('budget', 60), $field('message', 2000), $field('utm_source', 100), $field('utm_medium', 100),
        $field('utm_campaign', 150), $field('page_url', 500), $ip, mb_substr($_SERVER['HTTP_USER_AGENT'] ?? '', 0, 255),
    ]);
    $leadId = (int) db()->lastInsertId();

    notify_sales($leadId, $leadType, $name, $phone, $email, $property, $preferredDate, $mode, $field('country', 80), $field('message', 2000));

    $settings = settings();
    $waText = sprintf(
        'Hello Solap Signature, I just submitted %s (ref #%d)%s.',
        [
            'inspection' => 'an inspection request', 'brochure' => 'a brochure request', 'callback' => 'a call-back request',
            'diaspora' => 'a diaspora call request', 'enquiry' => 'an enquiry',
        ][$leadType],
        $leadId,
        $property ? ' for ' . $property['title'] : ''
    );

    $messages = [
        'inspection' => 'Your inspection request is booked. Our team will call you within 2 business hours to confirm.',
        'brochure'   => 'Thank you! Your brochure is ready below and a copy is on its way to your inbox.',
        'callback'   => 'Thank you! A property advisor will call you shortly.',
        'diaspora'   => 'Thank you! A diaspora desk advisor will contact you at your preferred time.',
        'enquiry'    => 'Thank you! We have received your enquiry and will respond shortly.',
    ];

    json_response([
        'success'      => true,
        'lead_id'      => $leadId,
        'message'      => $messages[$leadType],
        'brochure_url' => ($leadType === 'brochure' && !empty($property['brochure_url'])) ? absolute_url($property['brochure_url']) : null,
        'whatsapp_url' => 'https://wa.me/' . $settings['whatsapp_number'] . '?text=' . rawurlencode($waText),
    ], 201);
});

function notify_sales(int $id, string $type, string $name, string $phone, string $email, ?array $property, ?string $date, ?string $mode, string $country, string $message): void
{
    $to = settings()['sales_email'];
    if ($to === '' || !filter_var($to, FILTER_VALIDATE_EMAIL)) {
        return;
    }
    $subject = sprintf('[New %s lead #%d] %s%s', ucfirst($type), $id, $name, $property ? ' — ' . $property['title'] : '');
    $lines = [
        "Lead #$id ($type)",
        "Name: $name",
        "Phone: $phone",
        'WhatsApp: https://wa.me/' . preg_replace('/\D+/', '', $phone),
        'Email: ' . ($email ?: '—'),
        'Country: ' . ($country ?: '—'),
        'Property: ' . ($property ? $property['title'] . ' (' . SITE_URL . '/properties/' . $property['slug'] . ')' : '—'),
        'Preferred date: ' . ($date ?: '—') . ($mode ? " ($mode)" : ''),
        '',
        'Message:',
        $message ?: '—',
        '',
        'Export all leads: ' . SITE_URL . '/admin/export-leads.php',
    ];
    $headers = [
        'From: ' . SITE_NAME . ' <' . MAIL_FROM . '>',
        'Content-Type: text/plain; charset=UTF-8',
    ];
    if ($email !== '' && filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $headers[] = 'Reply-To: ' . $email;
    }
    // Single-line fields have CR/LF stripped and Reply-To is a validated address, so no header injection.
    $subject = '=?UTF-8?B?' . base64_encode(str_replace(["\r", "\n"], ' ', $subject)) . '?=';
    if (!@mail($to, $subject, implode("\n", $lines), implode("\r\n", $headers))) {
        error_log("Lead #$id saved but notification email failed.");
    }
}
