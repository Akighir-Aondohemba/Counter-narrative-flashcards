/**
 * ₦ / $ formatting and the site-wide currency toggle.
 * Prices are stored in NGN; USD is derived from the admin-editable rate (₦ per $1).
 * Formatting is hand-rolled (not Intl compact) so server and client output match exactly.
 */
import { createContext, createElement, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useSettings } from './api.js';

const STORAGE_KEY = 'solap-currency';

function groupThousands(n) {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

function compact(n) {
  const abs = Math.abs(n);
  const units = [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'K'],
  ];
  for (const [size, suffix] of units) {
    if (abs >= size) {
      const value = n / size;
      const digits = Math.abs(value) >= 100 ? 0 : Math.abs(value) >= 10 ? 1 : 2;
      let text = value.toFixed(digits);
      if (text.includes('.')) text = text.replace(/0+$/, '').replace(/\.$/, '');
      return text + suffix;
    }
  }
  return groupThousands(n);
}

/** 1234567.8 → "1,234,568" (deterministic on server and client). */
export const formatNumber = (n) => groupThousands(Number(n) || 0);

export function formatNGN(amount, { compact: isCompact = false } = {}) {
  const n = Number(amount) || 0;
  return '₦' + (isCompact ? compact(n) : groupThousands(n));
}

export function formatUSD(amount, { compact: isCompact = false } = {}) {
  const n = Number(amount) || 0;
  return '$' + (isCompact ? compact(n) : groupThousands(n));
}

export const toUSD = (ngn, rate) => (rate > 0 ? (Number(ngn) || 0) / rate : 0);

/** Parse "₦285,000,000" / "285m" / "1.2b" into a number of naira. */
export function parseAmount(input) {
  const s = String(input).trim().toLowerCase().replace(/[₦$,\s]/g, '');
  const match = s.match(/^(\d+(?:\.\d+)?)([kmb])?$/);
  if (!match) return 0;
  const mult = { k: 1e3, m: 1e6, b: 1e9 }[match[2]] || 1;
  return Math.round(parseFloat(match[1]) * mult);
}

const CurrencyContext = createContext(null);

export function CurrencyProvider({ children }) {
  const { usd_rate: rate } = useSettings();
  const [currency, setCurrencyState] = useState('NGN'); // NGN on first render = matches pre-rendered HTML

  useEffect(() => {
    try {
      if (localStorage.getItem(STORAGE_KEY) === 'USD') setCurrencyState('USD');
    } catch {
      /* storage unavailable */
    }
  }, []);

  const setCurrency = useCallback((next) => {
    setCurrencyState(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
  }, []);

  const value = useMemo(() => {
    const format = (ngn, opts = {}) =>
      currency === 'USD' ? formatUSD(toUSD(ngn, rate), opts) : formatNGN(ngn, opts);
    return {
      currency,
      rate,
      setCurrency,
      toggle: () => setCurrency(currency === 'NGN' ? 'USD' : 'NGN'),
      format,
      /** Primary price in the chosen currency plus the other one as a hint. */
      formatBoth: (ngn, opts = {}) =>
        currency === 'USD'
          ? { primary: formatUSD(toUSD(ngn, rate), opts), secondary: formatNGN(ngn, opts) }
          : { primary: formatNGN(ngn, opts), secondary: '≈ ' + formatUSD(toUSD(ngn, rate), opts) },
    };
  }, [currency, rate, setCurrency]);

  return createElement(CurrencyContext.Provider, { value }, children);
}

export function useCurrency() {
  const ctx = useContext(CurrencyContext);
  if (!ctx) throw new Error('useCurrency must be used inside <CurrencyProvider>');
  return ctx;
}
