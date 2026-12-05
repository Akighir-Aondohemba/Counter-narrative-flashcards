<?php
/**
 * Dated construction milestones with site photos for one property.
 * These power the public MilestoneTracker — the proof remote buyers rely on.
 */
declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';
require_login();

$propertyId = filter_var($_GET['property_id'] ?? $_POST['property_id'] ?? null, FILTER_VALIDATE_INT) ?: 0;
$stmt = db()->prepare('SELECT id, title, slug FROM properties WHERE id = ?');
$stmt->execute([$propertyId]);
$property = $stmt->fetch();
if (!$property) {
    flash('error', 'Choose a property first.');
    redirect('index.php');
}
$self = 'manage-milestones.php?property_id=' . (int) $property['id'];

$editId = filter_var($_GET['edit'] ?? null, FILTER_VALIDATE_INT) ?: 0;
$editing = null;
if ($editId) {
    $e = db()->prepare('SELECT * FROM milestones WHERE id = ? AND property_id = ?');
    $e->execute([$editId, $property['id']]);
    $editing = $e->fetch() ?: null;
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();
    $action = post_str('action', 20);

    if ($action === 'delete') {
        db()->prepare('DELETE FROM milestones WHERE id = ? AND property_id = ?')->execute([post_int('milestone_id'), $property['id']]);
        flash('success', 'Milestone deleted.');
        redirect($self);
    }

    $title = post_str('title', 180);
    $date = post_date('milestone_date');
    $progress = max(0, min(100, post_int('progress_pct')));
    $milestoneId = post_int('milestone_id');

    if ($title === '' || $date === null) {
        flash('error', 'Title and a valid date are required.');
        redirect($self . ($milestoneId ? '&edit=' . $milestoneId : ''));
    }
    try {
        $image = store_upload($_FILES['image'] ?? [], 'milestones');
    } catch (RuntimeException $ex) {
        flash('error', $ex->getMessage());
        redirect($self . ($milestoneId ? '&edit=' . $milestoneId : ''));
    }

    if ($milestoneId) {
        $sql = 'UPDATE milestones SET title = ?, description = ?, milestone_date = ?, progress_pct = ?'
            . ($image ? ', image_url = ?' : '') . ' WHERE id = ? AND property_id = ?';
        $params = [$title, post_str('description', 2000), $date, $progress];
        if ($image) {
            $params[] = $image;
        }
        array_push($params, $milestoneId, $property['id']);
        db()->prepare($sql)->execute($params);
    } else {
        db()->prepare('INSERT INTO milestones (property_id, title, description, milestone_date, progress_pct, image_url) VALUES (?, ?, ?, ?, ?, ?)')
            ->execute([$property['id'], $title, post_str('description', 2000), $date, $progress, $image ?? '']);
    }
    // Bump the property so the sitemap lastmod reflects new progress.
    db()->prepare('UPDATE properties SET updated_at = NOW() WHERE id = ?')->execute([$property['id']]);
    flash('success', 'Milestone saved and published.');
    redirect($self);
}

$list = db()->prepare('SELECT * FROM milestones WHERE property_id = ? ORDER BY milestone_date DESC, id DESC');
$list->execute([$property['id']]);
$milestones = $list->fetchAll();
$m = $editing ?? ['id' => 0, 'title' => '', 'description' => '', 'milestone_date' => date('Y-m-d'), 'progress_pct' => $milestones[0]['progress_pct'] ?? 0, 'image_url' => ''];

admin_header('Milestones · ' . $property['title'], 'properties');
?>
<h1>Construction milestones: <?= e($property['title']) ?></h1>
<p><a href="manage-property.php?id=<?= (int) $property['id'] ?>">← Edit property</a> · <a href="/properties/<?= e($property['slug']) ?>" target="_blank" rel="noopener">View public tracker ↗</a></p>

<div class="card">
  <h2 style="margin-top:0"><?= $editing ? 'Edit milestone' : 'Post a new milestone' ?></h2>
  <form method="post" enctype="multipart/form-data" action="<?= e($self) ?>">
    <?= csrf_field() ?>
    <input type="hidden" name="property_id" value="<?= (int) $property['id'] ?>">
    <input type="hidden" name="milestone_id" value="<?= (int) $m['id'] ?>">
    <div class="row">
      <div><label>Title *</label><input type="text" name="title" value="<?= e($m['title']) ?>" placeholder="Roofing completed on block A" required></div>
      <div><label>Date on site *</label><input type="date" name="milestone_date" value="<?= e($m['milestone_date']) ?>" required></div>
      <div><label>Overall progress %</label><input type="number" name="progress_pct" min="0" max="100" value="<?= (int) $m['progress_pct'] ?>"></div>
    </div>
    <div class="row"><div><label>Update for buyers</label><textarea name="description" style="font-family:inherit"><?= e((string) $m['description']) ?></textarea></div></div>
    <div class="row"><div><label>Site photo <span class="hint">JPG/PNG/WebP, max 5 MB<?= $editing ? ', leave empty to keep the current photo' : '' ?></span></label>
      <?php if ($m['image_url']): ?><div class="thumbs"><figure><img src="<?= e($m['image_url']) ?>" alt=""></figure></div><?php endif; ?>
      <input type="file" name="image" accept="image/jpeg,image/png,image/webp"></div></div>
    <button class="btn gold"><?= $editing ? 'Save changes' : 'Publish milestone' ?></button>
    <?php if ($editing): ?><a class="btn ghost" href="<?= e($self) ?>">Cancel</a><?php endif; ?>
  </form>
</div>

<h2>Timeline (<?= count($milestones) ?>)</h2>
<div class="table-wrap">
<table>
  <thead><tr><th>Date</th><th>Photo</th><th>Milestone</th><th>Progress</th><th></th></tr></thead>
  <tbody>
  <?php if (!$milestones): ?><tr><td colspan="5">No milestones yet.</td></tr><?php endif; ?>
  <?php foreach ($milestones as $row): ?>
    <tr>
      <td><?= e(date('j M Y', strtotime($row['milestone_date']))) ?></td>
      <td><?php if ($row['image_url']): ?><img src="<?= e($row['image_url']) ?>" alt="" style="width:90px;height:60px;object-fit:cover;border-radius:6px"><?php endif; ?></td>
      <td><strong><?= e($row['title']) ?></strong><br><span class="hint"><?= e((string) $row['description']) ?></span></td>
      <td><?= (int) $row['progress_pct'] ?>%</td>
      <td>
        <a class="btn sm ghost" href="<?= e($self) ?>&amp;edit=<?= (int) $row['id'] ?>">Edit</a>
        <form method="post" class="inline" action="<?= e($self) ?>" onsubmit="return confirm('Delete this milestone?');">
          <?= csrf_field() ?><input type="hidden" name="property_id" value="<?= (int) $property['id'] ?>">
          <input type="hidden" name="action" value="delete"><input type="hidden" name="milestone_id" value="<?= (int) $row['id'] ?>">
          <button class="btn sm danger">Delete</button>
        </form>
      </td>
    </tr>
  <?php endforeach; ?>
  </tbody>
</table>
</div>
<?php
admin_footer();
