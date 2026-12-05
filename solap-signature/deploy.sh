#!/usr/bin/env bash
# Builds the frontend and assembles an upload-ready public_html/ folder:
#   frontend/dist/*  +  backend/{api,admin,config,lib,uploads,seo-bridge.php,sitemap.php}  +  .htaccess
# Usage:  ./deploy.sh                       (sample data baked into static pages)
#         PRERENDER_API_URL=https://www.solapsignature.com/api ./deploy.sh   (live data)
set -euo pipefail
cd "$(dirname "$0")"

OUT=build/public_html
rm -rf build && mkdir -p "$OUT"

(cd frontend && { [ -d node_modules ] || npm ci || npm install; } && npm run build)

cp -R frontend/dist/. "$OUT/"
cp -R backend/api backend/admin backend/config backend/lib backend/uploads "$OUT/"
cp backend/seo-bridge.php backend/sitemap.php .htaccess "$OUT/"
rm -f "$OUT/uploads/.gitkeep"

(cd build && zip -qr solap-signature-public_html.zip public_html) 2>/dev/null || true

echo
echo "✔ Ready: $OUT  (and build/solap-signature-public_html.zip if zip is installed)"
echo "  Upload the CONTENTS of public_html to your cPanel public_html, then import backend/database.sql."
echo "  Remember to edit public_html/config/config.php (DB credentials, ADMIN_PASSWORD_HASH, SITE_URL)."
