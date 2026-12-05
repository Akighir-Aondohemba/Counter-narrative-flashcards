/**
 * Static pre-renderer (runs after `vite build` + the SSR build).
 *
 * For each static route it renders the React app to HTML with the route's
 * <head> tags and writes a flat file into dist/ (properties.html, insights.html…),
 * which .htaccess serves for /properties, /insights, etc. It also writes
 * dist/app-shell.html — the empty shell used for dynamic routes and by
 * seo-bridge.php, which fills it with server-rendered content for crawlers.
 *
 * Data: set PRERENDER_API_URL (e.g. https://www.solapsignature.com/api) to bake in
 * the live portfolio. Without it, the sample seed in src/data/seed.js is used.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(root, 'dist');
const ssrDir = path.join(root, 'dist-ssr');

const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
const { render, PRERENDER_ROUTES, SEED } = await import(pathToFileURL(path.join(ssrDir, 'entry-server.js')).href);

async function loadData() {
  const api = process.env.PRERENDER_API_URL?.replace(/\/$/, '');
  const stripContent = (list) => list.map(({ content, ...rest }) => rest); // eslint-disable-line no-unused-vars

  if (api) {
    const get = async (file) => {
      const res = await fetch(`${api}/${file}`, { headers: { Accept: 'application/json' } });
      if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
      return (await res.json()).data;
    };
    const [properties, insights, settings] = await Promise.all([
      get('properties.php?limit=200'),
      get('insights.php?limit=100'),
      get('settings.php'),
    ]);
    console.log(`prerender: live data from ${api} (${properties.length} properties, ${insights.length} insights)`);
    return { properties, insights: stripContent(insights), settings };
  }

  console.warn(
    '\n⚠  prerender: PRERENDER_API_URL not set, using SAMPLE seed data from src/data/seed.js.\n' +
      '   Run `PRERENDER_API_URL=https://your-domain/api npm run build` once your API is live.\n'
  );
  return { properties: SEED.properties, insights: stripContent(SEED.insights), settings: SEED.settings };
}

// U+2028/2029 are valid in JS string literals since ES2019; only '<' needs escaping inside <script>.
const serialize = (data) => JSON.stringify(data).replace(/</g, '\\u003c');

const data = await loadData();

for (const route of PRERENDER_ROUTES) {
  const { html, head } = render(route.path, data);
  const page = template
    .replace('<!--app-head-->', head)
    .replace('<div id="root"><!--app-html--></div>', `<div id="root" data-prerendered="true">${html}</div>`)
    .replace('<!--app-data-->', `<script>window.__INITIAL_DATA__=${serialize(data)}</script>`);
  fs.writeFileSync(path.join(dist, route.file), page);
  console.log(`prerender: ${route.path.padEnd(24)} → dist/${route.file} (${(page.length / 1024).toFixed(1)} kB)`);
}

// App shell for dynamic routes. Default head tags sit between the SEO markers so
// seo-bridge.php can swap them for page-specific ones.
const defaultHead = [
  '<title>Solap Signature | Verified Luxury Real Estate in Abuja &amp; Lagos</title>',
  '<meta name="description" content="Verified luxury homes and land in Abuja and Lagos with title documents open for inspection, payment plans and live construction updates.">',
].join('\n');
const shell = template
  .replace('<!--app-head-->', defaultHead)
  .replace('<div id="root"><!--app-html--></div>', '<div id="root"></div>')
  .replace('<!--app-data-->', '');
fs.writeFileSync(path.join(dist, 'app-shell.html'), shell);
console.log('prerender: app shell              → dist/app-shell.html');

fs.rmSync(ssrDir, { recursive: true, force: true });
