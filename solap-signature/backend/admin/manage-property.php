<?php
/**
 * Add / edit / delete a property: pricing, payment plans, landmarks, SEO fields,
 * featured image, gallery and PDF brochure.
 */
declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';
require_login();

const TITLE_DOCUMENTS = ['FCDA C of O', 'FCDA R of O', "Governor's Consent", "Minister's Consent", 'Area Council R of O', 'Gazette (Excision)', 'Registered Deed of Assignment'];
const PROPERTY_TYPES = ['Fully Detached Duplex', 'Semi-Detached Duplex', 'Terrace Duplex', 'Terrace Bungalow', 'Apartment', 'Penthouse', 'Land', 'Commercial'];

$id = filter_var($_GET['id'] ?? $_POST['id'] ?? null, FILTER_VALIDATE_INT) ?: null;
$property = null;
if ($id) {
    $stmt = db()->prepare('SELECT * FROM properties WHERE id = ?');
    $stmt->execute([$id]);
    $row = $stmt->fetch();
    if (!$row) {
        flash('error', 'Property not found.');
        redirect('index.php');
    }
    $property = present_property($row);
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();

    if (post_str('action', 20) === 'delete' && $property) {
        db()->prepare('DELETE FROM properties WHERE id = ?')->execute([$property['id']]);
        flash('success', 'Deleted "' . $property['title'] . '". Its milestones were removed; its leads were kept.');
        redirect('index.php');
    }

    $errors = [];
    $title = post_str('title', 180);
    $slug = slugify(post_str('slug', 160) ?: $title);
    $status = post_str('status', 30);
    if ($title === '') {
        $errors[] = 'Title is required.';
    }
    if (!array_key_exists($status, PROPERTY_STATUS_LABELS)) {
        $errors[] = 'Choose a valid status.';
    }
    $dupe = db()->prepare('SELECT id FROM properties WHERE slug = ? AND id <> ?');
    $dupe->execute([$slug, $property['id'] ?? 0]);
    if ($dupe->fetchColumn()) {
        $errors[] = "The URL slug \"$slug\" is already used by another property.";
    }

    $price = (int) number_only(post_str('price_ngn', 30));
    $plans = [];
    foreach (pipe_rows('payment_plans') as $cells) {
        $plans[] = [
            'name'            => $cells[0] ?? 'Plan',
            'deposit_pct'     => (int) number_only($cells[1] ?? '0'),
            'duration_months' => (int) number_only($cells[2] ?? '0'),
            'total_price_ngn' => (int) number_only($cells[3] ?? '') ?: $price,
            'note'            => $cells[4] ?? '',
        ];
    }
    $landmarks = [];
    foreach (pipe_rows('landmarks') as $cells) {
        $landmarks[] = [
            'name'          => $cells[0] ?? '',
            'category'      => $cells[1] ?? 'Landmark',
            'distance_km'   => number_only($cells[2] ?? '0'),
            'drive_minutes' => (int) number_only($cells[3] ?? '0'),
        ];
    }

    // Uploads
    $featuredImage = $property['featured_image'] ?? '';
    $gallery = array_values(array_diff($property['gallery'] ?? [], (array) ($_POST['remove_gallery'] ?? [])));
    $brochure = $property['brochure_url'] ?? '';
    try {
        if ($url = store_upload($_FILES['featured_image'] ?? [], 'properties')) {
            $featuredImage = $url;
        }
        foreach (files_list('gallery') as $file) {
            if ($url = store_upload($file, 'properties')) {
                $gallery[] = $url;
            }
        }
        if ($url = store_upload($_FILES['brochure'] ?? [], 'brochures', 'pdf')) {
            $brochure = $url;
        }
    } catch (RuntimeException $ex) {
        $errors[] = $ex->getMessage();
    }
    if (!empty($_POST['remove_brochure'])) {
        $brochure = '';
    }

    $data = [
        'slug'              => $slug,
        'title'             => $title,
        'area'              => post_str('area', 80),
        'city'              => post_str('city', 60),
        'state'             => post_str('state', 60) ?: 'FCT',
        'address'           => post_str('address', 255),
        'property_type'     => post_str('property_type', 60),
        'status'            => $status,
        'price_ngn'         => $price,
        'bedrooms'          => max(0, post_int('bedrooms')),
        'bathrooms'         => max(0, post_int('bathrooms')),
        'size_sqm'          => max(0, post_float('size_sqm')),
        'title_document'    => post_str('title_document', 80),
        'short_description' => post_str('short_description', 300),
        'description'       => (string) ($_POST['description'] ?? ''),
        'features'          => json_encode(text_lines('features'), JSON_UNESCAPED_UNICODE),
        'payment_plans'     => json_encode($plans, JSON_UNESCAPED_UNICODE),
        'landmarks'         => json_encode($landmarks, JSON_UNESCAPED_UNICODE),
        'latitude'          => post_str('latitude', 20) === '' ? null : post_float('latitude'),
        'longitude'         => post_str('longitude', 20) === '' ? null : post_float('longitude'),
        'featured_image'    => $featuredImage,
        'gallery'           => json_encode(array_values(array_unique($gallery)), JSON_UNESCAPED_SLASHES),
        'brochure_url'      => $brochure,
        'video_url'         => filter_var(post_str('video_url', 255), FILTER_VALIDATE_URL) ?: '',
        'appreciation_pct'  => post_float('appreciation_pct'),
        'rental_yield_pct'  => post_float('rental_yield_pct'),
        'completion_date'   => post_date('completion_date'),
        'is_featured'       => isset($_POST['is_featured']) ? 1 : 0,
        'is_active'         => isset($_POST['is_active']) ? 1 : 0,
        'sort_order'        => post_int('sort_order'),
        'meta_title'        => post_str('meta_title', 180),
        'meta_description'  => post_str('meta_description', 320),
        'focus_keyword'     => post_str('focus_keyword', 120),
    ];
    foreach (['area', 'city', 'property_type', 'title_document'] as $required) {
        if ($data[$required] === '') {
            $errors[] = ucfirst(str_replace('_', ' ', $required)) . ' is required.';
        }
    }

    if (!$errors) {
        $columns = array_keys($data);
        if ($property) {
            $sql = 'UPDATE properties SET ' . implode(', ', array_map(fn($c) => "`$c` = :$c", $columns)) . ' WHERE id = :id';
            db()->prepare($sql)->execute($data + ['id' => $property['id']]);
            $savedId = $property['id'];
        } else {
            $sql = 'INSERT INTO properties (`' . implode('`, `', $columns) . '`) VALUES (:' . implode(', :', $columns) . ')';
            db()->prepare($sql)->execute($data);
            $savedId = (int) db()->lastInsertId();
        }
        flash('success', 'Saved "' . $title . '".');
        redirect('manage-property.php?id=' . $savedId);
    }

    // Re-display the form with what was submitted.
    $property = array_merge($property ?? [], $data, [
        'features' => text_lines('features'), 'payment_plans' => $plans, 'landmarks' => $landmarks, 'gallery' => $gallery,
    ]);
    foreach ($errors as $err) {
        flash('error', $err);
    }
}

$p = $property ?? [
    'title' => '', 'slug' => '', 'area' => '', 'city' => 'Abuja', 'state' => 'FCT', 'address' => '', 'property_type' => 'Terrace Duplex',
    'status' => 'off-plan', 'price_ngn' => '', 'bedrooms' => 4, 'bathrooms' => 4, 'size_sqm' => '', 'title_document' => 'FCDA C of O',
    'short_description' => '', 'description' => '', 'features' => [], 'payment_plans' => [], 'landmarks' => [], 'latitude' => '',
    'longitude' => '', 'featured_image' => '', 'gallery' => [], 'brochure_url' => '', 'video_url' => '', 'appreciation_pct' => 12,
    'rental_yield_pct' => 6, 'completion_date' => '', 'is_featured' => 0, 'is_active' => 1, 'sort_order' => 0,
    'meta_title' => '', 'meta_description' => '', 'focus_keyword' => '',
];
$plansText = implode("\n", array_map(fn($pl) => implode(' | ', [
    $pl['name'] ?? '', $pl['deposit_pct'] ?? 0, $pl['duration_months'] ?? 0, $pl['total_price_ngn'] ?? '', $pl['note'] ?? '',
]), $p['payment_plans']));
$landmarksText = implode("\n", array_map(fn($l) => implode(' | ', [
    $l['name'] ?? '', $l['category'] ?? '', $l['distance_km'] ?? '', $l['drive_minutes'] ?? '',
]), $p['landmarks']));

admin_header($property ? 'Edit property' : 'Add property', 'properties');
?>
<h1><?= $property && !empty($property['id']) ? 'Edit: ' . e($p['title']) : 'Add property' ?></h1>
<form method="post" enctype="multipart/form-data">
  <?= csrf_field() ?>
  <?php if (!empty($property['id'])): ?><input type="hidden" name="id" value="<?= (int) $property['id'] ?>"><?php endif; ?>

  <div class="card">
    <h2 style="margin-top:0">Listing</h2>
    <div class="row">
      <div><label>Title *</label><input type="text" name="title" value="<?= e((string) $p['title']) ?>" required></div>
      <div><label>URL slug <span class="hint">/properties/<b>slug</b> — blank = from title</span></label><input type="text" name="slug" value="<?= e((string) $p['slug']) ?>" pattern="[a-z0-9\-]*"></div>
    </div>
    <div class="row">
      <div><label>Area / district *</label><input type="text" name="area" value="<?= e((string) $p['area']) ?>" list="areas" required>
        <datalist id="areas"><?php foreach (['Maitama', 'Guzape', 'Katampe Extension', 'Kaura', 'Dakwo', 'Lugbe', 'Apo', 'Kuje', 'Asokoro', 'Wuse 2', 'Jahi', 'Lekki Phase 1', 'Ikoyi', 'Victoria Island', 'Epe', 'Ibeju-Lekki'] as $a): ?><option value="<?= e($a) ?>"><?php endforeach; ?></datalist></div>
      <div><label>City *</label><select name="city"><?php foreach (['Abuja', 'Lagos'] as $c): ?><option <?= $p['city'] === $c ? 'selected' : '' ?>><?= $c ?></option><?php endforeach; ?></select></div>
      <div><label>State</label><input type="text" name="state" value="<?= e((string) $p['state']) ?>"></div>
    </div>
    <div class="row"><div><label>Address</label><input type="text" name="address" value="<?= e((string) $p['address']) ?>"></div></div>
    <div class="row">
      <div><label>Property type *</label><select name="property_type"><?php foreach (PROPERTY_TYPES as $t): ?><option <?= $p['property_type'] === $t ? 'selected' : '' ?>><?= e($t) ?></option><?php endforeach; ?></select></div>
      <div><label>Status *</label><select name="status"><?php foreach (PROPERTY_STATUS_LABELS as $k => $label): ?><option value="<?= $k ?>" <?= $p['status'] === $k ? 'selected' : '' ?>><?= e($label) ?></option><?php endforeach; ?></select></div>
      <div><label>Title document *</label><input type="text" name="title_document" value="<?= e((string) $p['title_document']) ?>" list="titles" required>
        <datalist id="titles"><?php foreach (TITLE_DOCUMENTS as $t): ?><option value="<?= e($t) ?>"><?php endforeach; ?></datalist></div>
    </div>
    <div class="row">
      <div><label>Price (₦) *</label><input type="text" name="price_ngn" value="<?= e((string) $p['price_ngn']) ?>" inputmode="numeric" required></div>
      <div><label>Bedrooms</label><input type="number" name="bedrooms" min="0" value="<?= e((string) $p['bedrooms']) ?>"></div>
      <div><label>Bathrooms</label><input type="number" name="bathrooms" min="0" value="<?= e((string) $p['bathrooms']) ?>"></div>
      <div><label>Size (sqm)</label><input type="text" name="size_sqm" value="<?= e((string) $p['size_sqm']) ?>"></div>
    </div>
    <div class="row">
      <div><label>Projected appreciation % / yr</label><input type="text" name="appreciation_pct" value="<?= e((string) $p['appreciation_pct']) ?>"></div>
      <div><label>Projected rental yield %</label><input type="text" name="rental_yield_pct" value="<?= e((string) $p['rental_yield_pct']) ?>"></div>
      <div><label>Completion date</label><input type="date" name="completion_date" value="<?= e((string) $p['completion_date']) ?>"></div>
      <div><label>Sort order <span class="hint">lower first</span></label><input type="number" name="sort_order" value="<?= e((string) $p['sort_order']) ?>"></div>
    </div>
    <p>
      <label class="inline"><input type="checkbox" name="is_active" <?= $p['is_active'] ? 'checked' : '' ?>> Visible on site</label> &nbsp;
      <label class="inline"><input type="checkbox" name="is_featured" <?= $p['is_featured'] ? 'checked' : '' ?>> Featured on home page</label>
    </p>
  </div>

  <div class="card">
    <h2 style="margin-top:0">Content</h2>
    <div class="row"><div><label>Short description <span class="hint">cards &amp; previews, max 300 chars</span></label><input type="text" name="short_description" maxlength="300" value="<?= e((string) $p['short_description']) ?>"></div></div>
    <div class="row"><div><label>Full description <span class="hint">HTML allowed: &lt;p&gt;, &lt;ul&gt;, &lt;h2&gt;</span></label><textarea name="description" rows="8"><?= e((string) $p['description']) ?></textarea></div></div>
    <div class="row"><div><label>Features <span class="hint">one per line</span></label><textarea name="features"><?= e(implode("\n", $p['features'])) ?></textarea></div></div>
    <div class="row"><div><label>Payment plans <span class="hint">one per line: Name | deposit % | months (0 = outright) | total price ₦ | note</span></label>
      <textarea name="payment_plans" placeholder="12-month instalment | 30 | 12 | 285000000 | No interest"><?= e($plansText) ?></textarea></div></div>
  </div>

  <div class="card">
    <h2 style="margin-top:0">Location</h2>
    <div class="row">
      <div><label>Latitude</label><input type="text" name="latitude" value="<?= e((string) $p['latitude']) ?>" placeholder="9.0882"></div>
      <div><label>Longitude</label><input type="text" name="longitude" value="<?= e((string) $p['longitude']) ?>" placeholder="7.4934"></div>
    </div>
    <div class="row"><div><label>Landmarks <span class="hint">one per line: Name | category | distance km | drive minutes</span></label>
      <textarea name="landmarks" placeholder="Central Business District | Business | 4.5 | 10"><?= e($landmarksText) ?></textarea></div></div>
  </div>

  <div class="card">
    <h2 style="margin-top:0">Media</h2>
    <div class="row">
      <div><label>Featured image <span class="hint">JPG/PNG/WebP, max 5 MB, 1600×1067 ideal</span></label>
        <?php if ($p['featured_image']): ?><div class="thumbs"><figure><img src="<?= e($p['featured_image']) ?>" alt=""></figure></div><?php endif; ?>
        <input type="file" name="featured_image" accept="image/jpeg,image/png,image/webp"></div>
      <div><label>Add gallery images</label><input type="file" name="gallery[]" accept="image/jpeg,image/png,image/webp" multiple></div>
    </div>
    <?php if ($p['gallery']): ?>
      <label>Current gallery <span class="hint">tick to remove</span></label>
      <div class="thumbs">
        <?php foreach ($p['gallery'] as $img): ?>
          <figure><img src="<?= e($img) ?>" alt=""><label class="inline"><input type="checkbox" name="remove_gallery[]" value="<?= e($img) ?>"> remove</label></figure>
        <?php endforeach; ?>
      </div>
    <?php endif; ?>
    <div class="row" style="margin-top:14px">
      <div><label>Brochure PDF <span class="hint">sent to brochure leads, max 15 MB</span></label>
        <?php if ($p['brochure_url']): ?><p><a href="<?= e($p['brochure_url']) ?>" target="_blank" rel="noopener">Current brochure</a> <label class="inline"><input type="checkbox" name="remove_brochure" value="1"> remove</label></p><?php endif; ?>
        <input type="file" name="brochure" accept="application/pdf"></div>
      <div><label>Video tour URL <span class="hint">YouTube / Vimeo</span></label><input type="url" name="video_url" value="<?= e((string) $p['video_url']) ?>"></div>
    </div>
  </div>

  <div class="card">
    <h2 style="margin-top:0">SEO</h2>
    <div class="row"><div><label>Meta title <span class="hint">50–60 chars, keyword first</span></label><input type="text" name="meta_title" maxlength="180" value="<?= e((string) $p['meta_title']) ?>"></div></div>
    <div class="row"><div><label>Meta description <span class="hint">140–160 chars with a call to action</span></label><input type="text" name="meta_description" maxlength="320" value="<?= e((string) $p['meta_description']) ?>"></div></div>
    <div class="row"><div><label>Focus keyword</label><input type="text" name="focus_keyword" value="<?= e((string) $p['focus_keyword']) ?>" placeholder="terrace duplex for sale in Guzape"></div></div>
  </div>

  <button class="btn gold">Save property</button>
  <?php if (!empty($property['id'])): ?>
    <a class="btn ghost" href="manage-milestones.php?property_id=<?= (int) $property['id'] ?>">Construction milestones →</a>
  <?php endif; ?>
</form>

<?php if (!empty($property['id'])): ?>
<form method="post" style="margin-top:30px" onsubmit="return confirm('Delete this property and its milestones? This cannot be undone.');">
  <?= csrf_field() ?><input type="hidden" name="id" value="<?= (int) $property['id'] ?>"><input type="hidden" name="action" value="delete">
  <button class="btn danger sm">Delete property</button>
</form>
<?php endif;
admin_footer();
