<?php
/**
 * Insights (SEO blog): list, add, edit, delete articles with meta fields,
 * keywords, featured image and a related property for the inline CTA.
 */
declare(strict_types=1);

require_once __DIR__ . '/_bootstrap.php';
require_login();

const INSIGHT_CATEGORIES = ['Market Insights', 'Legal & Titles', 'Diaspora', 'Buying Guide', 'Investment', 'Company News'];

$id = filter_var($_GET['id'] ?? $_POST['id'] ?? null, FILTER_VALIDATE_INT) ?: 0;
$showForm = $id > 0 || isset($_GET['new']) || $_SERVER['REQUEST_METHOD'] === 'POST';
$article = null;
if ($id) {
    $stmt = db()->prepare('SELECT * FROM insights WHERE id = ?');
    $stmt->execute([$id]);
    $article = $stmt->fetch() ?: null;
    if (!$article) {
        flash('error', 'Article not found.');
        redirect('manage-insights.php');
    }
}

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    verify_csrf();

    if (post_str('action', 20) === 'delete' && $article) {
        db()->prepare('DELETE FROM insights WHERE id = ?')->execute([$article['id']]);
        flash('success', 'Article deleted.');
        redirect('manage-insights.php');
    }

    $errors = [];
    $title = post_str('title', 200);
    $slug = slugify(post_str('slug', 160) ?: $title);
    $status = post_str('status', 10) === 'published' ? 'published' : 'draft';
    if ($title === '') {
        $errors[] = 'Title is required.';
    }
    $dupe = db()->prepare('SELECT id FROM insights WHERE slug = ? AND id <> ?');
    $dupe->execute([$slug, $article['id'] ?? 0]);
    if ($dupe->fetchColumn()) {
        $errors[] = "The URL slug \"$slug\" is already used.";
    }

    $publishedAt = post_str('published_at', 16);
    $publishedAt = $publishedAt !== '' && strtotime($publishedAt) ? date('Y-m-d H:i:s', strtotime($publishedAt)) : null;
    if ($status === 'published' && $publishedAt === null) {
        $publishedAt = date('Y-m-d H:i:s');
    }

    $featured = $article['featured_image'] ?? '';
    try {
        if ($url = store_upload($_FILES['featured_image'] ?? [], 'insights')) {
            $featured = $url;
        }
    } catch (RuntimeException $ex) {
        $errors[] = $ex->getMessage();
    }

    $related = post_int('related_property_id') ?: null;
    $data = [
        'slug'                => $slug,
        'title'               => $title,
        'excerpt'             => post_str('excerpt', 400),
        'content'             => (string) ($_POST['content'] ?? ''),
        'category'            => post_str('category', 80) ?: 'Market Insights',
        'keywords'            => post_str('keywords', 300),
        'meta_title'          => post_str('meta_title', 180),
        'meta_description'    => post_str('meta_description', 320),
        'featured_image'      => $featured,
        'author'              => post_str('author', 120) ?: 'Solap Signature',
        'related_property_id' => $related,
        'status'              => $status,
        'published_at'        => $publishedAt,
    ];

    if (!$errors) {
        $cols = array_keys($data);
        if ($article) {
            db()->prepare('UPDATE insights SET ' . implode(', ', array_map(fn($c) => "`$c` = :$c", $cols)) . ' WHERE id = :id')
                ->execute($data + ['id' => $article['id']]);
            $savedId = (int) $article['id'];
        } else {
            db()->prepare('INSERT INTO insights (`' . implode('`, `', $cols) . '`) VALUES (:' . implode(', :', $cols) . ')')->execute($data);
            $savedId = (int) db()->lastInsertId();
        }
        flash('success', $status === 'published' ? 'Article published.' : 'Draft saved.');
        redirect('manage-insights.php?id=' . $savedId);
    }
    foreach ($errors as $err) {
        flash('error', $err);
    }
    $article = array_merge($article ?? [], $data);
}

$properties = db()->query('SELECT id, title FROM properties ORDER BY title')->fetchAll();

if (!$showForm) {
    $rows = db()->query('SELECT id, slug, title, category, status, published_at, updated_at FROM insights ORDER BY COALESCE(published_at, created_at) DESC')->fetchAll();
    admin_header('Insights', 'insights');
    ?>
    <h1>Insights <a class="btn sm gold" href="manage-insights.php?new=1">+ New article</a></h1>
    <div class="table-wrap">
    <table>
      <thead><tr><th>Title</th><th>Category</th><th>Status</th><th>Published</th><th></th></tr></thead>
      <tbody>
      <?php if (!$rows): ?><tr><td colspan="5">No articles yet.</td></tr><?php endif; ?>
      <?php foreach ($rows as $r): ?>
        <tr>
          <td><strong><?= e($r['title']) ?></strong><br><span class="hint">/insights/<?= e($r['slug']) ?></span></td>
          <td><?= e($r['category']) ?></td>
          <td><span class="badge <?= $r['status'] === 'draft' ? 'new' : '' ?>"><?= e($r['status']) ?></span></td>
          <td><?= $r['published_at'] ? e(date('j M Y', strtotime($r['published_at']))) : '—' ?></td>
          <td><a class="btn sm" href="manage-insights.php?id=<?= (int) $r['id'] ?>">Edit</a>
            <?php if ($r['status'] === 'published'): ?><a class="btn sm ghost" href="/insights/<?= e($r['slug']) ?>" target="_blank" rel="noopener">View</a><?php endif; ?></td>
        </tr>
      <?php endforeach; ?>
      </tbody>
    </table>
    </div>
    <?php
    admin_footer();
    exit;
}

$a = $article ?? [
    'title' => '', 'slug' => '', 'excerpt' => '', 'content' => '', 'category' => 'Market Insights', 'keywords' => '',
    'meta_title' => '', 'meta_description' => '', 'featured_image' => '', 'author' => 'Solap Signature Research Desk',
    'related_property_id' => null, 'status' => 'draft', 'published_at' => null,
];

admin_header($article ? 'Edit article' : 'New article', 'insights');
?>
<h1><?= !empty($article['id']) ? 'Edit: ' . e($a['title']) : 'New article' ?></h1>
<p><a href="manage-insights.php">← All articles</a></p>
<form method="post" enctype="multipart/form-data">
  <?= csrf_field() ?>
  <?php if (!empty($article['id'])): ?><input type="hidden" name="id" value="<?= (int) $article['id'] ?>"><?php endif; ?>
  <div class="card">
    <div class="row">
      <div><label>Title (H1) *</label><input type="text" name="title" value="<?= e($a['title']) ?>" required></div>
      <div><label>URL slug <span class="hint">/insights/<b>slug</b></span></label><input type="text" name="slug" value="<?= e($a['slug']) ?>" pattern="[a-z0-9\-]*"></div>
    </div>
    <div class="row">
      <div><label>Category</label><input type="text" name="category" value="<?= e($a['category']) ?>" list="cats">
        <datalist id="cats"><?php foreach (INSIGHT_CATEGORIES as $c): ?><option value="<?= e($c) ?>"><?php endforeach; ?></datalist></div>
      <div><label>Author</label><input type="text" name="author" value="<?= e($a['author']) ?>"></div>
      <div><label>Related property <span class="hint">inline CTA in the article</span></label>
        <select name="related_property_id"><option value="">— none —</option>
          <?php foreach ($properties as $p): ?><option value="<?= (int) $p['id'] ?>" <?= (int) $a['related_property_id'] === (int) $p['id'] ? 'selected' : '' ?>><?= e($p['title']) ?></option><?php endforeach; ?>
        </select></div>
    </div>
    <div class="row"><div><label>Excerpt <span class="hint">shown on cards, max 400 chars</span></label><input type="text" name="excerpt" maxlength="400" value="<?= e($a['excerpt']) ?>"></div></div>
    <div class="row"><div><label>Article body <span class="hint">HTML: &lt;h2&gt;, &lt;p&gt;, &lt;ul&gt;, &lt;a&gt;. Use H2 sub-headings for featured snippets.</span></label>
      <textarea name="content" rows="18"><?= e((string) $a['content']) ?></textarea></div></div>
  </div>
  <div class="card">
    <h2 style="margin-top:0">SEO &amp; publishing</h2>
    <div class="row"><div><label>Meta title <span class="hint">50–60 chars</span></label><input type="text" name="meta_title" maxlength="180" value="<?= e($a['meta_title']) ?>"></div></div>
    <div class="row"><div><label>Meta description <span class="hint">140–160 chars</span></label><input type="text" name="meta_description" maxlength="320" value="<?= e($a['meta_description']) ?>"></div></div>
    <div class="row"><div><label>Keywords <span class="hint">comma separated</span></label><input type="text" name="keywords" value="<?= e($a['keywords']) ?>"></div></div>
    <div class="row">
      <div><label>Featured image</label>
        <?php if ($a['featured_image']): ?><div class="thumbs"><figure><img src="<?= e($a['featured_image']) ?>" alt=""></figure></div><?php endif; ?>
        <input type="file" name="featured_image" accept="image/jpeg,image/png,image/webp"></div>
      <div><label>Status</label><select name="status"><option value="draft" <?= $a['status'] === 'draft' ? 'selected' : '' ?>>Draft</option><option value="published" <?= $a['status'] === 'published' ? 'selected' : '' ?>>Published</option></select></div>
      <div><label>Publish date <span class="hint">future = scheduled</span></label><input type="datetime-local" name="published_at" value="<?= $a['published_at'] ? e(date('Y-m-d\TH:i', strtotime($a['published_at']))) : '' ?>"></div>
    </div>
  </div>
  <button class="btn gold">Save article</button>
</form>
<?php if (!empty($article['id'])): ?>
<form method="post" style="margin-top:30px" onsubmit="return confirm('Delete this article?');">
  <?= csrf_field() ?><input type="hidden" name="id" value="<?= (int) $article['id'] ?>"><input type="hidden" name="action" value="delete">
  <button class="btn danger sm">Delete article</button>
</form>
<?php endif;
admin_footer();
