import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { formatNGN, useCurrency } from '../utils/currency.js';
import { useInspection } from './InspectionModal.jsx';

const LINKS = [
  ['/properties', 'Properties'],
  ['/diaspora-investors', 'Diaspora Investors'],
  ['/insights', 'Insights'],
  ['/about-solap-signature', 'About'],
];

export function Logo({ light = false }) {
  return (
    <span className="flex items-center gap-2.5">
      <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="8" fill={light ? '#C8A45D' : '#0E1B2C'} />
        <path d="M12 26c1.6 1.6 3.9 2.4 6.3 2.4 3.3 0 5.5-1.6 5.5-4.1 0-5.4-11.2-3.4-11.2-9.3 0-2.6 2.4-4.6 5.8-4.6 2.1 0 4 .6 5.4 1.8"
          fill="none" stroke={light ? '#0E1B2C' : '#C8A45D'} strokeWidth="2.4" strokeLinecap="round" />
        <path d="M27 13.5v13" stroke={light ? '#0E1B2C' : '#C8A45D'} strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span className="leading-none">
        <span className={`block font-serif text-lg font-semibold tracking-wide ${light ? 'text-white' : 'text-ink'}`}>Solap Signature</span>
        <span className={`hidden text-[10px] uppercase sm:block tracking-[0.28em] ${light ? 'text-gold-light' : 'text-gold-dark'}`}>Properties Limited</span>
      </span>
    </span>
  );
}

export function CurrencyToggle({ className = '' }) {
  const { currency, setCurrency, rate } = useCurrency();
  return (
    <div
      role="group"
      aria-label="Display prices in"
      title={`Rate used: ${formatNGN(rate)} = $1`}
      className={`inline-flex rounded-full border border-ink/15 bg-white p-0.5 text-xs font-semibold ${className}`}
    >
      {['NGN', 'USD'].map((c) => (
        <button
          key={c}
          type="button"
          onClick={() => setCurrency(c)}
          aria-pressed={currency === c}
          className={`whitespace-nowrap rounded-full px-3 py-1.5 transition ${currency === c ? 'bg-ink text-white' : 'text-ink/70 hover:text-ink'}`}
        >
          <span className="sm:hidden">{c === 'NGN' ? '₦' : '$'}</span>
          <span className="hidden sm:inline">{c === 'NGN' ? '₦ NGN' : '$ USD'}</span>
          <span className="sr-only sm:hidden">{c === 'NGN' ? ' Naira' : ' US dollars'}</span>
        </button>
      ))}
    </div>
  );
}

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const { openLead } = useInspection();
  const { pathname } = useLocation();

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`sticky top-0 z-40 border-b transition ${
        scrolled ? 'border-ink/10 bg-cream/95 shadow-sm backdrop-blur' : 'border-transparent bg-cream'
      }`}
    >
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-ink focus:px-4 focus:py-2 focus:text-white">
        Skip to content
      </a>
      <nav className="container-site flex h-16 items-center justify-between gap-4 lg:h-20" aria-label="Main">
        <Link to="/" aria-label="Solap Signature home">
          <Logo />
        </Link>

        <ul className="hidden items-center gap-7 lg:flex">
          {LINKS.map(([to, label]) => (
            <li key={to}>
              <NavLink
                to={to}
                className={({ isActive }) =>
                  `text-sm font-medium transition hover:text-gold-dark ${isActive ? 'text-gold-dark' : 'text-ink/80'}`
                }
              >
                {label}
              </NavLink>
            </li>
          ))}
        </ul>

        <div className="hidden items-center gap-3 lg:flex">
          <CurrencyToggle />
          <button type="button" className="btn-primary !py-2.5" onClick={() => openLead({ type: 'inspection' })}>
            Book Inspection
          </button>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <CurrencyToggle />
          <button
            type="button"
            className="rounded-lg p-2 text-ink"
            aria-expanded={open}
            aria-controls="mobile-menu"
            aria-label={open ? 'Close menu' : 'Open menu'}
            onClick={() => setOpen((o) => !o)}
          >
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </nav>

      {open ? (
        <div id="mobile-menu" className="border-t border-ink/10 bg-cream lg:hidden">
          <ul className="container-site space-y-1 py-4">
            {LINKS.map(([to, label]) => (
              <li key={to}>
                <NavLink to={to} className="block rounded-lg px-3 py-3 text-base font-medium text-ink hover:bg-white">
                  {label}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </header>
  );
}
