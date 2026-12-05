import React from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { HelmetProvider } from 'react-helmet-async';
import App from './App.jsx';
import { initTracking } from './utils/tracking.js';
import './index.css';

const container = document.getElementById('root');
const initialData = window.__INITIAL_DATA__ || {};

const app = (
  <React.StrictMode>
    <HelmetProvider>
      <BrowserRouter>
        <App initialData={initialData} />
      </BrowserRouter>
    </HelmetProvider>
  </React.StrictMode>
);

// Pre-rendered pages are hydrated. The app shell (and the SEO bridge's crawler
// fallback markup) is replaced by a fresh client render.
if (container.dataset.prerendered === 'true') {
  hydrateRoot(container, app);
} else {
  container.textContent = '';
  createRoot(container).render(app);
}

initTracking();
