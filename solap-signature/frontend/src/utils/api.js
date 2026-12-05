/**
 * API client + shared data contexts.
 *
 * - Calls the PHP endpoints in /api (same origin on cPanel).
 * - In `npm run dev` only, falls back to the sample seed when the PHP API isn't running.
 * - DataProvider exposes the data the page was pre-rendered with (window.__INITIAL_DATA__),
 *   so hydration renders exactly what the server rendered, then pages refresh in the background.
 */
import { createContext, createElement, useContext, useEffect, useState } from 'react';

const API_BASE = (import.meta.env.VITE_API_BASE || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  constructor(message, status, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

async function request(file, { params, method = 'GET', body, signal } = {}) {
  const query = params
    ? '?' +
      new URLSearchParams(
        Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '')
      ).toString()
    : '';
  const res = await fetch(`${API_BASE}/${file}${query}`, {
    method,
    signal,
    headers: body ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    credentials: 'same-origin',
  });
  let json = null;
  try {
    json = await res.json();
  } catch {
    /* non-JSON error page */
  }
  if (!res.ok || !json || json.success === false) {
    throw new ApiError(json?.error || `Request failed (${res.status})`, res.status, json?.errors);
  }
  return json;
}

/** Development convenience: use the sample seed when the PHP API is offline. */
async function withDevFallback(promise, fallback) {
  try {
    return await promise;
  } catch (err) {
    if (import.meta.env.DEV && (err.status === undefined || err.status >= 500 || err.status === 404) && fallback) {
      const { SEED } = await import('../data/seed.js');
      const result = fallback(SEED);
      if (result) {
        console.info('[dev] PHP API unavailable, using sample seed data.');
        return result;
      }
    }
    throw err;
  }
}

export const getProperties = (params = {}, signal) =>
  withDevFallback(request('properties.php', { params: { limit: 200, ...params }, signal }), (s) => ({
    data: s.properties,
    meta: { total: s.properties.length },
  }));

export const getProperty = (slug, signal) =>
  withDevFallback(request('properties.php', { params: { slug }, signal }), (s) => {
    const data = s.properties.find((p) => p.slug === slug);
    return data ? { data } : null;
  });

export const getInsights = (params = {}, signal) =>
  withDevFallback(request('insights.php', { params: { limit: 50, ...params }, signal }), (s) => ({
    data: s.insights.map(({ content, ...rest }) => rest),
    meta: { categories: [...new Set(s.insights.map((a) => a.category))] },
  }));

export const getInsight = (slug, signal) =>
  withDevFallback(request('insights.php', { params: { slug }, signal }), (s) => {
    const a = s.insights.find((i) => i.slug === slug);
    return a ? { data: { ...a, related_property: s.properties.find((p) => p.id === a.related_property_id) || null } } : null;
  });

export const getMilestones = (propertyId, signal) =>
  withDevFallback(request('milestones.php', { params: { property_id: propertyId }, signal }), (s) => {
    const data = s.milestones
      .filter((m) => m.property_id === propertyId)
      .sort((a, b) => b.milestone_date.localeCompare(a.milestone_date));
    return { data, meta: { progress_pct: Math.max(0, ...data.map((m) => m.progress_pct)) } };
  });

export const getSettings = (signal) =>
  withDevFallback(request('settings.php', { signal }), (s) => ({ data: s.settings }));

export const submitLead = (payload) => request('leads.php', { method: 'POST', body: payload });

// ------------------------------------------------------------------ Initial (pre-rendered) data

const DataContext = createContext({});

export function DataProvider({ value, children }) {
  return createElement(DataContext.Provider, { value: value || {} }, children);
}

export const useInitialData = () => useContext(DataContext);

// ------------------------------------------------------------------ Site settings (WhatsApp, USD rate…)

export const DEFAULT_SETTINGS = {
  usd_rate: 1500,
  whatsapp_number: import.meta.env.VITE_WHATSAPP_NUMBER || '2348000000000',
  sales_phone: '+234 800 000 0000',
  sales_email: 'sales@solapsignature.com',
};

const SettingsContext = createContext(DEFAULT_SETTINGS);

export function SettingsProvider({ initial, children }) {
  const [settings, setSettings] = useState({ ...DEFAULT_SETTINGS, ...(initial || {}) });
  useEffect(() => {
    const ctrl = new AbortController();
    getSettings(ctrl.signal)
      .then((r) => r?.data && setSettings((prev) => ({ ...prev, ...r.data, usd_rate: Number(r.data.usd_rate) || prev.usd_rate })))
      .catch(() => {});
    return () => ctrl.abort();
  }, []);
  return createElement(SettingsContext.Provider, { value: settings }, children);
}

export const useSettings = () => useContext(SettingsContext);

/**
 * Small data hook: seeds state from pre-rendered data, then refreshes from the API.
 * `loader(signal)` must resolve to the API JSON.
 */
export function useApiData(loader, deps, initial) {
  const [state, setState] = useState({ data: initial ?? null, loading: initial == null, error: null });
  useEffect(() => {
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: s.data == null, error: null }));
    loader(ctrl.signal)
      .then((json) => !ctrl.signal.aborted && setState({ data: json, loading: false, error: null }))
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setState((s) => ({ ...s, loading: false, error }));
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return state;
}
