<?php
/**
 * Admin dashboard: login, KPIs, lead pipeline, site settings (USD rate,
 * WhatsApp), and quick access to properties, milestones and insights.
 */
declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';

$loginError = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $action = post_str('action', 30);

    if ($action === 'login') {
        verify_csrf();
        $result = attempt_login(post_str('username', 60), (string) ($_POST['password'] ?? ''));
        if ($result === true) {
            redirect('index.php');
        }
        $loginError = $result;
    } elseif (is_logged_in()) {
        verify_csrf();
        switch ($action) {
            case 'logout':
                $_SESSION = [];
                session_destroy();
                redirect('index.php');

            case 'settings':
                $rate = post_float('usd_rate');
                $whatsapp = preg_replace('/\D+/', '', post_str('whatsapp_number', 20));
                $email = post_str('sales_email', 190);
                if ($rate <= 0 || strlen($whatsapp) < 10 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
                    flash('error', 'Enter a positive exchange rate, a WhatsApp number with country code and a valid email.');
                    redirect('index.php#settings');
                }
                $stmt = db()->prepare('INSERT INTO settings (setting_key, setting_value) VALUES (?, ?)
                                       ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value)');
                foreach ([
                    'usd_rate'        => (string) $rate,
                    'whatsapp_number' => $whatsapp,
                    'sales_phone'     => post_str('sales_phone', 40),
                    'sales_email'     => $email,
                ] as $key => $value) {
                    $stmt->execute([$key, $value]);
                }
                flash('success', 'Settings saved. The site picks them up within 5 minutes.');
                redirect('index.php#settings');

            case 'lead_status':
                $status = post_str('status', 20);
                if (in_array($status, ['new', 'contacted', 'inspected', 'negotiating', 'won', 'lost'], true)) {
                    db()->prepare('UPDATE leads SET status = ? WHERE id = ?')->execute([$status, post_int('id')]);
                    flash('success', 'Lead #' . post_int('id') . ' marked as ' . $status . '.');
                }
                redirect('index.php#leads');
        }
    }
}

if (!is_logged_in()) {
    admin_header('Log in');
    ?>
    <div class="card" style="max-width:420px;margin:60px auto;">
      <h1>Admin log in</h1>
      <?php if ($loginError): ?><div class="flash error"><?= e($loginError) ?></div><?php endif; ?>
      <?php if (ADMIN_PASSWORD_HASH === ''): ?>
        <div class="flash error">Set <code>ADMIN_PASSWORD_HASH</code> in <code>config/config.php</code> to enable login.</div>
      <?php endif; ?>
      <form method="post" autocomplete="on">
        <?= csrf_field() ?>
        <input type="hidden" name="action" value="login">
        <div class="row"><div><label for="u">Username</label><input id="u" type="text" name="username" required autocomplete="username"></div></div>
        <div class="row"><div><label for="p">Password</label><input id="p" type="password" name="password" required autocomplete="current-password"></div></div>
        <button class="btn">Log in</button>
      </form>
    </div>
    <?php
    admin_footer();
    exit;
}

// ------------------------------------------------------------------ Dashboard data
$pdo = db();
$stats = [
    'Active properties' => (int) $pdo->query('SELECT COUNT(*) FROM properties WHERE is_active = 1')->fetchColumn(),
    'Leads (7 days)'    => (int) $pdo->query('SELECT COUNT(*) FROM leads WHERE created_at > NOW() - INTERVAL 7 DAY')->fetchColumn(),
    'New, uncontacted'  => (int) $pdo->query("SELECT COUNT(*) FROM leads WHERE status = 'new'")->fetchColumn(),
    'Published insights' => (int) $pdo->query("SELECT COUNT(*) FROM insights WHERE status = 'published'")->fetchColumn(),
];
$leadTypes = $pdo->query('SELECT lead_type, COUNT(*) n FROM leads WHERE created_at > NOW() - INTERVAL 30 DAY GROUP BY lead_type')->fetchAll(PDO::FETCH_KEY_PAIR);
$leads = $pdo->query(
    'SELECT l.*, p.title AS property_title FROM leads l LEFT JOIN properties p ON p.id = l.property_id
      ORDER BY l.created_at DESC LIMIT 25'
)->fetchAll();
$properties = $pdo->query(
    'SELECT p.id, p.slug, p.title, p.area, p.city, p.status, p.price_ngn, p.is_active, p.is_featured,
            (SELECT COUNT(*) FROM milestones m WHERE m.property_id = p.id) AS milestone_count,
            (SELECT COUNT(*) FROM leads l WHERE l.property_id = p.id) AS lead_count
       FROM properties p ORDER BY p.sort_order, p.id'
)->fetchAll();
$s = settings();

admin_header('Dashboard', 'dashboard');
?>
<h1>Dashboard</h1>
<div class="grid">
  <?php foreach ($stats as $label => $value): ?>
    <div class="card"><div class="hint"><?= e($label) ?></div><div class="stat"><?= $value ?></div></div>
  <?php endforeach; ?>
</div>
<p class="hint">Last 30 days by type:
  <?php foreach (['inspection', 'brochure', 'callback', 'diaspora', 'enquiry'] as $t): ?>
    <span class="badge"><?= e($t) ?>: <?= (int) ($leadTypes[$t] ?? 0) ?></span>
  <?php endforeach; ?>
</p>

<h2 id="leads">Latest leads <a class="btn sm ghost" href="export-leads.php">Export all as CSV</a></h2>
<div class="table-wrap">
<table>
  <thead><tr><th>Date</th><th>Type</th><th>Name / contact</th><th>Property</th><th>Preferred</th><th>Source</th><th>Status</th></tr></thead>
  <tbody>
  <?php if (!$leads): ?><tr><td colspan="7">No leads yet.</td></tr><?php endif; ?>
  <?php foreach ($leads as $l): ?>
    <tr>
      <td><?= e(date('j M, H:i', strtotime($l['created_at']))) ?></td>
      <td><span class="badge <?= $l['status'] === 'new' ? 'new' : '' ?>"><?= e($l['lead_type']) ?></span></td>
      <td>
        <strong><?= e($l['name']) ?></strong><br>
        <a href="tel:<?= e(preg_replace('/[^\d+]/', '', $l['phone'])) ?>"><?= e($l['phone']) ?></a> ·
        <a href="https://wa.me/<?= e(preg_replace('/\D+/', '', $l['phone'])) ?>" target="_blank" rel="noopener">WhatsApp</a>
        <?php if ($l['email']): ?><br><a href="mailto:<?= e($l['email']) ?>"><?= e($l['email']) ?></a><?php endif; ?>
        <?php if ($l['country']): ?><br><span class="hint"><?= e($l['country']) ?></span><?php endif; ?>
      </td>
      <td><?= e($l['property_title'] ?? '—') ?></td>
      <td><?= e($l['preferred_date'] ?? '—') ?><?= $l['inspection_mode'] ? '<br><span class="hint">' . e($l['inspection_mode']) . '</span>' : '' ?></td>
      <td class="hint"><?= e(trim($l['utm_source'] . ' ' . $l['utm_campaign']) ?: 'direct') ?></td>
      <td>
        <form method="post" class="inline">
          <?= csrf_field() ?><input type="hidden" name="action" value="lead_status"><input type="hidden" name="id" value="<?= (int) $l['id'] ?>">
          <select name="status" onchange="this.form.submit()" aria-label="Lead status">
            <?php foreach (['new', 'contacted', 'inspected', 'negotiating', 'won', 'lost'] as $st): ?>
              <option value="<?= $st ?>" <?= $l['status'] === $st ? 'selected' : '' ?>><?= ucfirst($st) ?></option>
            <?php endforeach; ?>
          </select>
        </form>
      </td>
    </tr>
  <?php endforeach; ?>
  </tbody>
</table>
</div>

<h2>Properties <a class="btn sm gold" href="manage-property.php">+ Add property</a></h2>
<div class="table-wrap">
<table>
  <thead><tr><th>Title</th><th>Location</th><th>Status</th><th>Price</th><th>Leads</th><th>Actions</th></tr></thead>
  <tbody>
  <?php foreach ($properties as $p): ?>
    <tr>
      <td><strong><?= e($p['title']) ?></strong><?= $p['is_featured'] ? ' <span class="badge">featured</span>' : '' ?><?= $p['is_active'] ? '' : ' <span class="badge new">hidden</span>' ?></td>
      <td><?= e($p['area'] . ', ' . $p['city']) ?></td>
      <td><?= e(PROPERTY_STATUS_LABELS[$p['status']] ?? $p['status']) ?></td>
      <td><?= e(format_naira((int) $p['price_ngn'])) ?></td>
      <td><?= (int) $p['lead_count'] ?></td>
      <td>
        <a class="btn sm" href="manage-property.php?id=<?= (int) $p['id'] ?>">Edit</a>
        <a class="btn sm ghost" href="manage-milestones.php?property_id=<?= (int) $p['id'] ?>">Milestones (<?= (int) $p['milestone_count'] ?>)</a>
        <a class="btn sm ghost" href="/properties/<?= e($p['slug']) ?>" target="_blank" rel="noopener">View</a>
      </td>
    </tr>
  <?php endforeach; ?>
  </tbody>
</table>
</div>

<h2 id="settings">Site settings</h2>
<div class="card">
  <form method="post">
    <?= csrf_field() ?><input type="hidden" name="action" value="settings">
    <div class="row">
      <div><label>USD exchange rate <span class="hint">₦ per US$1, drives the ₦/$ toggle</span></label><input type="text" name="usd_rate" value="<?= e((string) $s['usd_rate']) ?>" required></div>
      <div><label>WhatsApp number <span class="hint">country code, digits only</span></label><input type="text" name="whatsapp_number" value="<?= e($s['whatsapp_number']) ?>" required></div>
      <div><label>Sales phone</label><input type="text" name="sales_phone" value="<?= e($s['sales_phone']) ?>"></div>
      <div><label>Lead notification email</label><input type="email" name="sales_email" value="<?= e($s['sales_email']) ?>" required></div>
    </div>
    <button class="btn">Save settings</button>
  </form>
</div>
<?php
admin_footer();
