import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import SeoHead, { breadcrumbSchema } from '../components/SeoHead.jsx';
import PropertyCard from '../components/PropertyCard.jsx';
import { useInspection } from '../components/InspectionModal.jsx';
import { CITIES, STATUS_LABELS, absoluteUrl } from '../data/site.js';
import { getProperties, useApiData, useInitialData } from '../utils/api.js';

const BUDGETS = [
  ['', 'Any budget'],
  ['0-50000000', 'Up to ₦50M'],
  ['50000000-150000000', '₦50M – ₦150M'],
  ['150000000-500000000', '₦150M – ₦500M'],
  ['500000000-1000000000', '₦500M – ₦1B'],
  ['1000000000-', '₦1B+'],
];
const SORTS = [
  ['featured', 'Recommended'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['newest', 'Recently updated'],
];
const FILTER_KEYS = ['city', 'area', 'type', 'status', 'title', 'budget', 'bedrooms', 'q', 'sort'];

export default function AllProperties() {
  const initial = useInitialData();
  const { openLead } = useInspection();
  const [params, setParams] = useSearchParams();
  // Filters from the URL apply after mount, so hydration matches the pre-rendered (unfiltered) HTML.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { data, loading, error } = useApiData((s) => getProperties({}, s), [], initial.properties ? { data: initial.properties } : undefined);
  const all = data?.data || [];

  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, mounted ? params.get(k) || '' : '']));
  const setFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    if (key === 'city') next.delete('area');
    setParams(next, { replace: true });
  };
  const clearAll = () => setParams(new URLSearchParams(), { replace: true });

  const types = useMemo(() => [...new Set(all.map((p) => p.property_type))].sort(), [all]);
  const titles = useMemo(() => [...new Set(all.map((p) => p.title_document))].sort(), [all]);
  const areas = filters.city ? CITIES[filters.city] || [] : Object.values(CITIES).flat();

  const results = useMemo(() => {
    const [min, max] = (filters.budget || '-').split('-').map((n) => (n ? Number(n) : null));
    const q = filters.q.trim().toLowerCase();
    const list = all.filter(
      (p) =>
        (!filters.city || p.city === filters.city) &&
        (!filters.area || p.area === filters.area) &&
        (!filters.type || p.property_type === filters.type) &&
        (!filters.status || p.status === filters.status) &&
        (!filters.title || p.title_document === filters.title) &&
        (!filters.bedrooms || p.bedrooms >= Number(filters.bedrooms)) &&
        (min == null || p.price_ngn >= min) &&
        (max == null || p.price_ngn <= max) &&
        (!q || [p.title, p.area, p.city, p.property_type, p.short_description].join(' ').toLowerCase().includes(q))
    );
    const sorters = {
      price_asc: (a, b) => a.price_ngn - b.price_ngn,
      price_desc: (a, b) => b.price_ngn - a.price_ngn,
      newest: (a, b) => String(b.updated_at).localeCompare(String(a.updated_at)),
    };
    return sorters[filters.sort] ? [...list].sort(sorters[filters.sort]) : list;
  }, [all, filters.city, filters.area, filters.type, filters.status, filters.title, filters.bedrooms, filters.budget, filters.q, filters.sort]);

  const activeCount = FILTER_KEYS.filter((k) => k !== 'sort' && filters[k]).length;
  const heading = filters.area
    ? `Properties for sale in ${filters.area}, ${filters.city || (CITIES.Lagos.includes(filters.area) ? 'Lagos' : 'Abuja')}`
    : filters.city
      ? `Properties for sale in ${filters.city}`
      : 'Luxury homes & land for sale in Abuja and Lagos';

  return (
    <>
      <SeoHead
        title="Properties for Sale in Abuja & Lagos | Homes, Apartments & Land"
        description="Browse verified Solap Signature homes, apartments and land for sale in Maitama, Guzape, Katampe Extension, Lekki Phase 1, Ikoyi, Epe and more. Filter by price, title and payment plan."
        path="/properties"
        jsonLd={[
          breadcrumbSchema([['Home', '/'], ['Properties', '/properties']]),
          {
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: 'Solap Signature properties',
            itemListElement: all.map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: absoluteUrl(`/properties/${p.slug}`), name: p.title })),
          },
        ]}
      />

      <section className="border-b border-ink/10 bg-white">
        <div className="container-site py-10 sm:py-14">
          <p className="eyebrow">Portfolio</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold sm:text-5xl">{heading}</h1>
          <p className="mt-3 max-w-2xl text-ink/70">
            Every listing shows its title document, payment plans and construction status. Switch to USD with the toggle at the top.
          </p>
        </div>
      </section>

      <div className="container-site grid gap-8 py-10 lg:grid-cols-[280px_1fr]">
        <aside aria-label="Filters" className="lg:sticky lg:top-24 lg:self-start">
          <form className="space-y-4 rounded-2xl bg-white p-5 shadow-card" onSubmit={(e) => e.preventDefault()} role="search">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Filter</h2>
              {activeCount ? (
                <button type="button" className="text-sm text-gold-dark underline" onClick={clearAll}>Clear ({activeCount})</button>
              ) : null}
            </div>
            <div>
              <label htmlFor="f-q" className="label">Search</label>
              <input id="f-q" className="input" type="search" placeholder="e.g. duplex, Lekki" value={filters.q}
                onChange={(e) => setFilter('q', e.target.value)} />
            </div>
            <Select id="f-city" label="City" value={filters.city} onChange={(v) => setFilter('city', v)}
              options={[['', 'Abuja & Lagos'], ...Object.keys(CITIES).map((c) => [c, c])]} />
            <Select id="f-area" label="District" value={filters.area} onChange={(v) => setFilter('area', v)}
              options={[['', 'All districts'], ...areas.map((a) => [a, a])]} />
            <Select id="f-type" label="Property type" value={filters.type} onChange={(v) => setFilter('type', v)}
              options={[['', 'Any type'], ...types.map((t) => [t, t])]} />
            <Select id="f-budget" label="Budget" value={filters.budget} onChange={(v) => setFilter('budget', v)} options={BUDGETS} />
            <Select id="f-beds" label="Bedrooms" value={filters.bedrooms} onChange={(v) => setFilter('bedrooms', v)}
              options={[['', 'Any'], ['2', '2+'], ['3', '3+'], ['4', '4+'], ['5', '5+']]} />
            <Select id="f-status" label="Status" value={filters.status} onChange={(v) => setFilter('status', v)}
              options={[['', 'Any status'], ...Object.entries(STATUS_LABELS)]} />
            <Select id="f-title" label="Title document" value={filters.title} onChange={(v) => setFilter('title', v)}
              options={[['', 'Any title'], ...titles.map((t) => [t, t])]} />
          </form>
        </aside>

        <section aria-labelledby="results-heading">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <h2 id="results-heading" className="text-sm text-ink/70" aria-live="polite">
              {loading && !all.length ? 'Loading properties…' : `${results.length} ${results.length === 1 ? 'property' : 'properties'} found`}
            </h2>
            <Select id="f-sort" label="Sort by" inline value={filters.sort || 'featured'} onChange={(v) => setFilter('sort', v === 'featured' ? '' : v)}
              options={SORTS} />
          </div>

          {error && !all.length ? (
            <EmptyState title="We couldn't load listings right now." onCta={() => openLead({ type: 'callback' })} />
          ) : results.length ? (
            <div className="grid gap-6 sm:grid-cols-2 xl:grid-cols-3">
              {results.map((p, i) => <PropertyCard key={p.id} property={p} priority={i < 3} />)}
            </div>
          ) : !loading ? (
            <EmptyState title="No properties match these filters yet." onCta={() => openLead({ type: 'callback' })} onClear={clearAll} />
          ) : null}
        </section>
      </div>
    </>
  );
}

function Select({ id, label, value, onChange, options, inline = false }) {
  return (
    <div className={inline ? 'flex items-center gap-2' : ''}>
      <label htmlFor={id} className={inline ? 'text-sm text-ink/70' : 'label'}>{label}</label>
      <select id={id} className={inline ? 'input !w-auto !py-2' : 'input'} value={value} onChange={(e) => onChange(e.target.value)}>
        {options.map(([v, l]) => <option key={v || 'any'} value={v}>{l}</option>)}
      </select>
    </div>
  );
}

function EmptyState({ title, onCta, onClear }) {
  return (
    <div className="rounded-2xl border border-dashed border-ink/20 bg-white p-10 text-center">
      <p className="font-serif text-xl font-semibold">{title}</p>
      <p className="mt-2 text-ink/70">Tell us what you're looking for. New and off-market listings are often shared with our list first.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <button type="button" className="btn-primary" onClick={onCta}>Get matched by an advisor</button>
        {onClear ? <button type="button" className="btn-outline" onClick={onClear}>Clear filters</button> : null}
      </div>
    </div>
  );
}
