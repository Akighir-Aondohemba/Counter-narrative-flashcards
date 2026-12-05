import React from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router-dom/server';
import { HelmetProvider } from 'react-helmet-async';
import App, { PRERENDER_ROUTES } from './App.jsx';
import { SEED } from './data/seed.js';

export { PRERENDER_ROUTES, SEED };

/** Render one route to HTML plus its <head> tags (used by prerender.js at build time). */
export function render(url, initialData) {
  const helmetContext = {};
  const html = renderToString(
    <React.StrictMode>
      <HelmetProvider context={helmetContext}>
        <StaticRouter location={url}>
          <App initialData={initialData} />
        </StaticRouter>
      </HelmetProvider>
    </React.StrictMode>
  );
  const { helmet } = helmetContext;
  const head = helmet
    ? [helmet.title, helmet.priority, helmet.meta, helmet.link, helmet.script].map((part) => (part ? part.toString() : '')).join('\n')
    : '';
  return { html, head };
}
