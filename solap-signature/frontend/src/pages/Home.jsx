import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import SeoHead, { faqSchema } from '../components/SeoHead.jsx';
import PropertyCard from '../components/PropertyCard.jsx';
import RoiCalculator from '../components/RoiCalculator.jsx';
import { useInspection } from '../components/InspectionModal.jsx';
import { CITIES, SITE, organizationSchema } from '../data/site.js';
import { getInsights, getProperties, useApiData, useInitialData, useSettings } from '../utils/api.js';
import { formatDate } from '../components/MilestoneTracker.jsx';

export const HOME_FAQS = [
  {
    q: 'How do I know a Solap Signature property title is genuine?',
    a: 'Title documents for every development are available for your lawyer to inspect before you pay anything. We encourage an independent search at AGIS (Abuja) or the Lagos State Land Registry.',
  },
  {
    q: 'Can I buy from abroad without travelling to Nigeria?',
    a: 'Yes. We run live video inspections, share documents digitally for your lawyer, accept payment into our corporate account only and post dated construction photos on every listing.',
  },
  {
    q: 'Do you offer payment plans?',
    a: 'Most developments offer outright, 12-month and 24-month options. The exact deposit, duration and total price for each plan are shown on every property page.',
  },
  {
    q: 'What is the difference between C of O, R of O and Governor\'s Consent?',
    a: "A C of O evidences a statutory right of occupancy. In Abuja an R of O is the earlier grant before a C of O is processed. Governor's Consent perfects a transfer of land that already has a title in states such as Lagos. Our insights guide explains each in detail.",
  },
];

const PILLARS = [
  ['Verifiable titles', 'FCDA C of O, R of O and Governor\'s Consent documents open to your lawyer before you pay.', 'M9 12l2 2 4-4M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4Z'],
  ['Fast documentation', 'Contract of sale, receipts and allocation letters issued promptly after each payment.', 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6'],
  ['Transparent progress', 'Dated site photos and milestone updates on every development under construction.', 'M3 17l6-6 4 4 8-8M15 7h6v6'],
  ['Capital appreciation', 'Prime and emerging districts in Abuja and Lagos selected for long-term value.', 'M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6'],
];

const STEPS = [
  ['Inspect', 'Visit in person or join a live video inspection.'],
  ['Verify', 'Your lawyer reviews the title and survey documents.'],
  ['Pay securely', 'Outright or by instalments into our corporate account.'],
  ['Track', 'Follow dated construction milestones online.'],
  ['Move in or let', 'Collect your keys and documents at handover.'],
];

export default function Home() {
  const initial = useInitialData();
  const settings = useSettings();
  const { openLead } = useInspection();
  const navigate = useNavigate();

  const { data: propertiesJson } = useApiData((s) => getProperties({}, s), [], initial.properties ? { data: initial.properties } : undefined);
  const { data: insightsJson } = useApiData((s) => getInsights({ limit: 3 }, s), [], initial.insights ? { data: initial.insights } : undefined);

  const properties = propertiesJson?.data || [];
  const featured = (properties.filter((p) => p.is_featured).length ? properties.filter((p) => p.is_featured) : properties).slice(0, 6);
  const insights = (insightsJson?.data || []).slice(0, 3);
  const developmentCount = properties.length;
  const areaCount = new Set(properties.map((p) => p.area)).size;
  const calcProperty = featured.find((p) => p.status !== 'ready' && p.payment_plans?.length) || featured[0];

  const [search, setSearch] = useState({ city: '', type: '', budget: '' });
  const submitSearch = (e) => {
    e.preventDefault();
    const params = new URLSearchParams(Object.entries(search).filter(([, v]) => v));
    navigate(`/properties${params.toString() ? '?' + params : ''}`);
  };

  return (
    <>
      <SeoHead
        title="Verified Luxury Homes & Land for Sale in Abuja and Lagos | Solap Signature"
        description="Buy verified luxury homes and land in Maitama, Guzape, Katampe Extension, Lekki Phase 1 and Ikoyi. FCDA C of O & Governor's Consent titles, payment plans and live construction updates."
        path="/"
        jsonLd={[
          organizationSchema(settings),
          {
            '@context': 'https://schema.org',
            '@type': 'WebSite',
            '@id': `${SITE.url}/#website`,
            url: `${SITE.url}/`,
            name: SITE.name,
            publisher: { '@id': `${SITE.url}/#organization` },
            potentialAction: {
              '@type': 'SearchAction',
              target: `${SITE.url}/properties?q={search_term_string}`,
              'query-input': 'required name=search_term_string',
            },
          },
          faqSchema(HOME_FAQS),
        ]}
      />

      {/* HERO */}
      <section className="relative overflow-hidden bg-ink text-white">
        <div className="absolute inset-0 opacity-30" aria-hidden="true">
          <img src="/images/placeholders/hero.svg" alt="" className="h-full w-full object-cover" fetchpriority="high" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-ink via-ink/90 to-ink/40" aria-hidden="true" />
        <div className="container-site relative grid gap-12 py-16 sm:py-24 lg:grid-cols-[1.2fr_1fr] lg:items-center lg:py-28">
          <div>
            <p className="eyebrow !text-gold-light">Abuja · Lagos · Diaspora-ready</p>
            <h1 className="mt-4 font-serif text-4xl font-semibold leading-[1.1] sm:text-5xl lg:text-6xl">
              Verified luxury homes &amp; land, <span className="text-gold">documented before you pay.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/80">
              Solap Signature builds and sells investor-grade properties in Maitama, Guzape, Katampe Extension, Lekki Phase 1,
              Ikoyi and more, with titles open for inspection, flexible payment plans and dated construction updates.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/properties" className="btn-gold">Browse properties</Link>
              <button type="button" className="btn-outline-light" onClick={() => openLead({ type: 'inspection' })}>
                Book a free inspection
              </button>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/75">
              <li>✓ Titles open to your lawyer</li>
              <li>✓ Live video inspections</li>
              <li>✓ Up to 24-month payment plans</li>
            </ul>
          </div>

          <form onSubmit={submitSearch} className="rounded-2xl bg-white p-6 text-ink shadow-2xl" aria-label="Find a property">
            <h2 className="font-serif text-2xl font-semibold">Find your property</h2>
            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="hs-city" className="label">City</label>
                <select id="hs-city" className="input" value={search.city} onChange={(e) => setSearch({ ...search, city: e.target.value })}>
                  <option value="">Abuja &amp; Lagos</option>
                  {Object.keys(CITIES).map((c) => <option key={c}>{c}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="hs-type" className="label">Property type</label>
                <select id="hs-type" className="input" value={search.type} onChange={(e) => setSearch({ ...search, type: e.target.value })}>
                  <option value="">Any type</option>
                  {['Fully Detached Duplex', 'Semi-Detached Duplex', 'Terrace Duplex', 'Terrace Bungalow', 'Apartment', 'Penthouse', 'Land'].map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="hs-budget" className="label">Budget</label>
                <select id="hs-budget" className="input" value={search.budget} onChange={(e) => setSearch({ ...search, budget: e.target.value })}>
                  <option value="">Any budget</option>
                  <option value="0-50000000">Up to ₦50M</option>
                  <option value="50000000-150000000">₦50M – ₦150M</option>
                  <option value="150000000-500000000">₦150M – ₦500M</option>
                  <option value="500000000-">₦500M+</option>
                </select>
              </div>
              <button className="btn-primary w-full">Search properties</button>
            </div>
          </form>
        </div>
      </section>

      {/* PROOF BAR */}
      <section className="border-b border-ink/10 bg-white" aria-label="At a glance">
        <dl className="container-site grid grid-cols-2 gap-6 py-8 text-center md:grid-cols-4">
          <div><dt className="text-xs uppercase tracking-wider text-ink/60">Active developments</dt><dd className="font-serif text-3xl font-semibold">{developmentCount || '—'}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-ink/60">Prime districts</dt><dd className="font-serif text-3xl font-semibold">{areaCount || '—'}</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-ink/60">Cities</dt><dd className="font-serif text-3xl font-semibold">Abuja &amp; Lagos</dd></div>
          <div><dt className="text-xs uppercase tracking-wider text-ink/60">Inspections</dt><dd className="font-serif text-3xl font-semibold">On-site &amp; video</dd></div>
        </dl>
      </section>

      {/* FEATURED */}
      <section className="section" aria-labelledby="featured-heading">
        <div className="container-site">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Featured portfolio</p>
              <h2 id="featured-heading" className="section-title">Properties investors are booking now</h2>
            </div>
            <Link to="/properties" className="btn-outline">View all properties</Link>
          </div>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((p, i) => <PropertyCard key={p.id} property={p} priority={i < 3} />)}
          </div>
          {!featured.length ? <p className="mt-10 text-ink/60">New listings are being prepared. <Link className="underline" to="/properties">See all properties</Link>.</p> : null}
        </div>
      </section>

      {/* PILLARS */}
      <section className="section bg-white" aria-labelledby="why-heading">
        <div className="container-site">
          <p className="eyebrow">Why Solap Signature</p>
          <h2 id="why-heading" className="section-title max-w-2xl">Real estate you can verify, not just admire</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {PILLARS.map(([title, text, icon]) => (
              <div key={title} className="rounded-2xl border border-ink/10 p-6">
                <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="#9E7E3C" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d={icon} />
                </svg>
                <h3 className="mt-4 text-lg font-semibold">{title}</h3>
                <p className="mt-2 text-sm text-ink/70">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* PROCESS */}
      <section className="section" aria-labelledby="process-heading">
        <div className="container-site">
          <p className="eyebrow">How buying works</p>
          <h2 id="process-heading" className="section-title">From first inspection to keys in hand</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-5">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="rounded-2xl bg-white p-5 shadow-card">
                <span className="font-serif text-3xl font-semibold text-gold">{String(i + 1).padStart(2, '0')}</span>
                <h3 className="mt-2 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-ink/70">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ROI */}
      {calcProperty ? (
        <section className="section bg-white" aria-labelledby="roi-heading">
          <div className="container-site">
            <p className="eyebrow">Investment calculator</p>
            <h2 id="roi-heading" className="section-title">See what your investment could be worth</h2>
            <p className="mt-3 max-w-2xl text-ink/70">
              Pre-filled with {calcProperty.title}. Adjust the price, plan and assumptions to model your own scenario.
            </p>
            <div className="mt-8">
              <RoiCalculator
                price={calcProperty.price_ngn}
                appreciation={calcProperty.appreciation_pct}
                rentalYield={calcProperty.rental_yield_pct}
                paymentPlans={calcProperty.payment_plans}
                propertyTitle={calcProperty.title}
                onCta={() => openLead({ type: 'inspection', property: calcProperty })}
              />
            </div>
          </div>
        </section>
      ) : null}

      {/* DIASPORA */}
      <section className="section bg-ink text-white" aria-labelledby="diaspora-heading">
        <div className="container-site grid gap-10 lg:grid-cols-2 lg:items-center">
          <div>
            <p className="eyebrow !text-gold-light">For Nigerians abroad</p>
            <h2 id="diaspora-heading" className="section-title !text-white">Invest at home without flying home</h2>
            <p className="mt-4 text-white/75">
              Live video inspections, documents shared with your lawyer, prices in US dollars at the tap of a button and a
              construction tracker you can check from London, Houston or Toronto.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/diaspora-investors" className="btn-gold">Explore the Diaspora Hub</Link>
              <button type="button" className="btn-outline-light" onClick={() => openLead({ type: 'callback' })}>Schedule a call</button>
            </div>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {['Virtual inspections on your schedule', 'Title verification support', 'USD price view', 'Dated progress photos'].map((t) => (
              <li key={t} className="rounded-2xl border border-white/15 p-5 text-sm font-medium">✓ {t}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* INSIGHTS */}
      {insights.length ? (
        <section className="section" aria-labelledby="insights-heading">
          <div className="container-site">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="eyebrow">Insights</p>
                <h2 id="insights-heading" className="section-title">Buy smarter: guides from our research desk</h2>
              </div>
              <Link to="/insights" className="btn-outline">All guides</Link>
            </div>
            <div className="mt-10 grid gap-6 md:grid-cols-3">
              {insights.map((a) => (
                <article key={a.id} className="group relative rounded-2xl bg-white p-6 shadow-card">
                  <p className="text-xs font-semibold uppercase tracking-wider text-gold-dark">{a.category}</p>
                  <h3 className="mt-2 font-serif text-xl font-semibold leading-snug">
                    <Link to={`/insights/${a.slug}`} className="after:absolute after:inset-0 after:content-['']">{a.title}</Link>
                  </h3>
                  <p className="mt-2 line-clamp-3 text-sm text-ink/70">{a.excerpt}</p>
                  <p className="mt-4 text-xs text-ink/50">{formatDate(a.published_at)}</p>
                </article>
              ))}
            </div>
          </div>
        </section>
      ) : null}

      {/* FAQ */}
      <section className="section bg-white" aria-labelledby="faq-heading">
        <div className="container-site max-w-3xl">
          <p className="eyebrow">Questions</p>
          <h2 id="faq-heading" className="section-title">Frequently asked questions</h2>
          <div className="mt-8 divide-y divide-ink/10 border-y border-ink/10">
            {HOME_FAQS.map(({ q, a }) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {q}
                  <span className="text-gold-dark transition group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 text-ink/70">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="section">
        <div className="container-site">
          <div className="rounded-3xl bg-gold px-6 py-12 text-center sm:px-12">
            <h2 className="font-serif text-3xl font-semibold text-ink sm:text-4xl">See it for yourself this week</h2>
            <p className="mx-auto mt-3 max-w-xl text-ink/80">Book a free on-site or video inspection. No obligation, and your lawyer is welcome.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <button type="button" className="btn-primary" onClick={() => openLead({ type: 'inspection' })}>Book inspection</button>
              <button type="button" className="btn-outline !border-ink" onClick={() => openLead({ type: 'callback' })}>Request a call back</button>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
