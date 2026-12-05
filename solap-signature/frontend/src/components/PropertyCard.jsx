import { Link } from 'react-router-dom';
import { STATUS_LABELS } from '../data/site.js';
import { formatNumber, useCurrency } from '../utils/currency.js';

const STATUS_STYLES = {
  'off-plan': 'bg-gold text-ink',
  'under-construction': 'bg-sky-100 text-sky-900',
  ready: 'bg-emerald-100 text-emerald-900',
  'sold-out': 'bg-ink/80 text-white',
};

export default function PropertyCard({ property: p, priority = false }) {
  const { formatBoth } = useCurrency();
  const price = formatBoth(p.price_ngn, { compact: true });
  const hasPlan = (p.payment_plans || []).some((plan) => plan.duration_months > 0);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl bg-white shadow-card transition hover:-translate-y-1 hover:shadow-xl focus-within:ring-2 focus-within:ring-gold">
      <div className="relative aspect-[4/3] overflow-hidden bg-cream-dark">
        <img
          src={p.featured_image || '/images/placeholders/villa.svg'}
          alt=""
          width="640"
          height="480"
          loading={priority ? 'eager' : 'lazy'}
          decoding="async"
          className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <span className={`badge ${STATUS_STYLES[p.status] || 'bg-white text-ink'}`}>{STATUS_LABELS[p.status] || p.status}</span>
          {hasPlan && p.status !== 'sold-out' ? <span className="badge bg-white/95 text-ink">Payment plan</span> : null}
        </div>
      </div>

      <div className="flex flex-1 flex-col p-5">
        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-gold-dark">
          {p.area}, {p.city}
        </p>
        <h3 className="mt-1.5 font-serif text-xl font-semibold leading-snug text-ink">
          <Link to={`/properties/${p.slug}`} className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none">
            {p.title}
          </Link>
        </h3>
        <p className="mt-2 line-clamp-2 text-sm text-ink/70">{p.short_description}</p>

        <ul className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs font-medium text-ink/70" aria-label="Key facts">
          <li>{p.property_type}</li>
          {p.bedrooms > 0 ? <li>{p.bedrooms} bed</li> : null}
          {p.size_sqm > 0 ? <li>{formatNumber(p.size_sqm)} sqm</li> : null}
          <li className="font-semibold text-emerald-800">✓ {p.title_document}</li>
        </ul>

        <div className="mt-auto flex items-end justify-between border-t border-ink/10 pt-4">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-ink/50">From</p>
            <p className="font-serif text-2xl font-semibold text-ink">{price.primary}</p>
            <p className="text-xs text-ink/50">{price.secondary}</p>
          </div>
          <span className="text-sm font-semibold text-gold-dark transition group-hover:translate-x-1" aria-hidden="true">
            View →
          </span>
        </div>
      </div>
    </article>
  );
}
