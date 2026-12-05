import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import SeoHead, { breadcrumbSchema } from '../components/SeoHead.jsx';
import RoiCalculator from '../components/RoiCalculator.jsx';
import MilestoneTracker from '../components/MilestoneTracker.jsx';
import LandmarkMap from '../components/LandmarkMap.jsx';
import PropertyCard from '../components/PropertyCard.jsx';
import { useInspection } from '../components/InspectionModal.jsx';
import { WhatsAppIcon } from '../components/StickyMobileBar.jsx';
import { STATUS_LABELS, absoluteUrl } from '../data/site.js';
import { getProperty, useApiData, useInitialData, useSettings } from '../utils/api.js';
import { formatNumber, useCurrency } from '../utils/currency.js';
import { trackEvent, trackWhatsApp, whatsappUrl } from '../utils/tracking.js';
import { formatDate } from '../components/MilestoneTracker.jsx';
import NotFound from './NotFound.jsx';

/** Remount per slug so state never shows the previous property while the next one loads. */
export default function PropertyDetail() {
  const { slug } = useParams();
  return <PropertyDetailView key={slug} slug={slug} />;
}

function PropertyDetailView({ slug }) {
  const initial = useInitialData();
  const settings = useSettings();
  const { formatBoth, format } = useCurrency();
  const { openLead, setPageProperty } = useInspection();
  const cached = initial.properties?.find((p) => p.slug === slug);

  const { data, loading, error } = useApiData((s) => getProperty(slug, s), [slug], cached ? { data: cached } : undefined);
  const p = data?.data;
  const [activeImage, setActiveImage] = useState(0);
  useEffect(() => {
    if (!p) return undefined;
    setPageProperty(p);
    trackEvent('view_item', { item_id: p.id, item_name: p.title, item_category: p.property_type, price: p.price_ngn, currency: 'NGN' });
    return () => setPageProperty(null);
  }, [p?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error?.status === 404) return <NotFound />;
  if (!p) {
    return (
      <div className="container-site py-24 text-center text-ink/60" aria-busy={loading}>
        {error ? 'This property could not be loaded. Please refresh or contact us on WhatsApp.' : 'Loading property…'}
      </div>
    );
  }

  const images = [...new Set([p.featured_image, ...(p.gallery || [])].filter(Boolean))];
  const price = formatBoth(p.price_ngn);
  const path = `/properties/${p.slug}`;
  const url = absoluteUrl(path);
  const waText = `Hello Solap Signature, I'm interested in ${p.title} (${url}). Please share availability and the payment plan.`;
  const plans = p.payment_plans || [];
  const related = (initial.properties || []).filter((x) => x.id !== p.id && (x.city === p.city)).slice(0, 3);

  const isLand = p.property_type === 'Land';
  const listingSchema = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: p.title,
    url,
    description: p.meta_description || p.short_description,
    image: images.map((i) => absoluteUrl(i)),
    dateModified: p.updated_at ? String(p.updated_at).replace(' ', 'T') : undefined,
    about: {
      '@type': isLand ? 'Place' : /apartment|penthouse/i.test(p.property_type) ? 'Apartment' : 'SingleFamilyResidence',
      name: p.title,
      address: {
        '@type': 'PostalAddress',
        streetAddress: p.address,
        addressLocality: `${p.area}, ${p.city}`,
        addressRegion: p.state,
        addressCountry: 'NG',
      },
      ...(p.latitude != null ? { geo: { '@type': 'GeoCoordinates', latitude: p.latitude, longitude: p.longitude } } : {}),
      ...(!isLand && p.bedrooms ? { numberOfRooms: p.bedrooms } : {}),
      ...(!isLand && p.bathrooms ? { numberOfBathroomsTotal: p.bathrooms } : {}),
      ...(!isLand && p.size_sqm ? { floorSize: { '@type': 'QuantitativeValue', value: p.size_sqm, unitCode: 'MTK' } } : {}),
    },
    offers: {
      '@type': 'Offer',
      price: p.price_ngn,
      priceCurrency: 'NGN',
      availability:
        p.status === 'sold-out' ? 'https://schema.org/SoldOut' : p.status === 'ready' ? 'https://schema.org/InStock' : 'https://schema.org/PreOrder',
      url,
    },
  };

  const facts = [
    ['Price', price.primary],
    ['Title', p.title_document],
    ['Status', STATUS_LABELS[p.status] || p.status],
    ...(p.bedrooms ? [['Bedrooms', p.bedrooms]] : []),
    ...(p.bathrooms ? [['Bathrooms', p.bathrooms]] : []),
    ...(p.size_sqm ? [['Size', `${formatNumber(p.size_sqm)} sqm`]] : []),
    ...(p.completion_date && p.status !== 'ready' ? [['Completion', formatDate(p.completion_date).replace(/^\d+ /, '')]] : []),
    ['Type', p.property_type],
  ];

  return (
    <>
      <SeoHead
        title={p.meta_title || `${p.title} in ${p.area}, ${p.city}`}
        rawTitle={Boolean(p.meta_title)}
        description={p.meta_description || p.short_description}
        path={path}
        image={p.featured_image}
        imageAlt={p.title}
        keywords={p.focus_keyword}
        jsonLd={[listingSchema, breadcrumbSchema([['Home', '/'], ['Properties', '/properties'], [p.title, path]])]}
      />

      <div className="container-site pt-6">
        <nav aria-label="Breadcrumb" className="text-sm text-ink/60">
          <ol className="flex flex-wrap gap-1.5">
            <li><Link to="/" className="hover:text-ink">Home</Link> /</li>
            <li><Link to="/properties" className="hover:text-ink">Properties</Link> /</li>
            <li><Link to={`/properties?city=${p.city}&area=${encodeURIComponent(p.area)}`} className="hover:text-ink">{p.area}</Link> /</li>
            <li aria-current="page" className="text-ink">{p.title}</li>
          </ol>
        </nav>
      </div>

      <div className="container-site grid gap-10 py-8 lg:grid-cols-[1fr_380px]">
        <div className="min-w-0 space-y-8">
          {/* Gallery */}
          <div>
            <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-cream-dark">
              <img src={images[activeImage] || '/images/placeholders/villa.svg'} alt={`${p.title}, ${p.area}, ${p.city}`}
                width="1200" height="750" className="h-full w-full object-cover" fetchpriority="high" />
              <span className="badge absolute left-4 top-4 bg-gold text-ink">{STATUS_LABELS[p.status]}</span>
            </div>
            {images.length > 1 ? (
              <div className="mt-3 flex gap-3 overflow-x-auto pb-1">
                {images.map((src, i) => (
                  <button key={src} type="button" onClick={() => setActiveImage(i)} aria-label={`Show photo ${i + 1}`}
                    aria-pressed={i === activeImage}
                    className={`h-16 w-24 flex-none overflow-hidden rounded-lg border-2 ${i === activeImage ? 'border-gold' : 'border-transparent opacity-70'}`}>
                    <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <header>
            <p className="eyebrow">{p.property_type} · {p.area}, {p.city}</p>
            <h1 className="mt-2 font-serif text-3xl font-semibold leading-tight sm:text-4xl">{p.title}</h1>
            <p className="mt-2 text-ink/70">{p.address}</p>
          </header>

          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {facts.map(([k, v]) => (
              <div key={k} className="rounded-xl bg-white p-4 shadow-card">
                <dt className="text-xs uppercase tracking-wider text-ink/50">{k}</dt>
                <dd className="mt-1 font-semibold">{v}</dd>
              </div>
            ))}
          </dl>

          <section aria-labelledby="about-heading" className="rounded-2xl bg-white p-6 shadow-card sm:p-8">
            <h2 id="about-heading" className="font-serif text-2xl font-semibold">About this property</h2>
            <p className="mt-3 text-lg text-ink/80">{p.short_description}</p>
            <div className="prose-article mt-4" dangerouslySetInnerHTML={{ __html: p.description || '' }} />
            {p.features?.length ? (
              <>
                <h3 className="mt-8 font-semibold">Features &amp; finishes</h3>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {p.features.map((f) => <li key={f} className="flex gap-2 text-sm"><span className="text-gold-dark">✓</span>{f}</li>)}
                </ul>
              </>
            ) : null}
            {p.video_url ? (
              <a href={p.video_url} target="_blank" rel="noopener" className="btn-outline mt-6">Watch the video tour</a>
            ) : null}
          </section>

          {plans.length ? (
            <section aria-labelledby="plans-heading" className="rounded-2xl bg-white p-6 shadow-card sm:p-8">
              <p className="eyebrow">Flexible payment</p>
              <h2 id="plans-heading" className="mt-1 font-serif text-2xl font-semibold">Payment plans</h2>
              <div className="mt-6 grid gap-4 md:grid-cols-3">
                {plans.map((plan, i) => {
                  const total = plan.total_price_ngn || p.price_ngn;
                  const deposit = Math.round((total * (plan.deposit_pct || 0)) / 100);
                  const monthly = plan.duration_months > 0 ? Math.round((total - deposit) / plan.duration_months) : 0;
                  return (
                    <div key={plan.name + i} className={`flex flex-col rounded-xl border p-5 ${i === 1 ? 'border-gold bg-gold/5' : 'border-ink/10'}`}>
                      <h3 className="font-semibold">{plan.name}</h3>
                      <p className="mt-2 font-serif text-2xl font-semibold">{format(total, { compact: true })}</p>
                      <ul className="mt-3 space-y-1 text-sm text-ink/70">
                        {plan.duration_months > 0 ? (
                          <>
                            <li>{plan.deposit_pct}% deposit: {format(deposit, { compact: true })}</li>
                            <li>{plan.duration_months} × {format(monthly, { compact: true })}/month</li>
                          </>
                        ) : <li>Single payment</li>}
                        {plan.note ? <li className="text-xs">{plan.note}</li> : null}
                      </ul>
                      <button type="button" className="btn-outline mt-auto !mt-5" onClick={() => openLead({ type: 'inspection', property: p })}>
                        Choose this plan
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          {p.status !== 'sold-out' ? (
            <section aria-labelledby="roi-heading">
              <h2 id="roi-heading" className="mb-4 font-serif text-2xl font-semibold">Investment projection</h2>
              <RoiCalculator price={p.price_ngn} appreciation={p.appreciation_pct} rentalYield={p.rental_yield_pct} paymentPlans={plans}
                propertyTitle={p.title} onCta={() => openLead({ type: 'inspection', property: p })} />
            </section>
          ) : null}

          {p.status !== 'ready' || p.property_type !== 'Land' ? <MilestoneTracker propertyId={p.id} status={p.status} /> : null}

          <LandmarkMap latitude={p.latitude} longitude={p.longitude} title={p.title} area={p.area} city={p.city} landmarks={p.landmarks} />

          <section className="rounded-2xl border border-ink/10 bg-cream-dark/50 p-6 text-sm text-ink/80">
            <h2 className="font-semibold text-ink">Buy with confidence</h2>
            <ul className="mt-3 list-disc space-y-1 pl-5">
              <li>Title documents ({p.title_document}) available for your lawyer to inspect before payment.</li>
              <li>Payments go only to {`Solap Signature Properties Limited`}'s corporate account. We never ask for payment into a personal account.</li>
              <li>Receipts and a contract of sale are issued for every payment.</li>
            </ul>
          </section>
        </div>

        {/* Conversion sidebar */}
        <aside className="lg:sticky lg:top-24 lg:self-start" aria-label="Book or enquire">
          <div className="rounded-2xl bg-white p-6 shadow-card">
            <p className="text-xs uppercase tracking-wider text-ink/50">{plans.some((x) => x.duration_months > 0) ? 'From' : 'Price'}</p>
            <p className="font-serif text-4xl font-semibold">{price.primary}</p>
            <p className="text-sm text-ink/50">{price.secondary}</p>
            <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
              ✓ {p.title_document}
            </p>
            <div className="mt-6 space-y-3">
              <button type="button" className="btn-primary w-full" onClick={() => openLead({ type: 'inspection', property: p })}>
                Book a free inspection
              </button>
              <a href={whatsappUrl(settings.whatsapp_number, waText)} target="_blank" rel="noopener"
                onClick={() => trackWhatsApp(`property:${p.slug}`)} className="btn-whatsapp w-full">
                <WhatsAppIcon /> Chat on WhatsApp
              </a>
              <button type="button" className="btn-outline w-full" onClick={() => openLead({ type: 'brochure', property: p })}>
                Download brochure &amp; price list
              </button>
            </div>
            <p className="mt-4 text-center text-xs text-ink/50">On-site or live video inspection · No obligation</p>
          </div>
        </aside>
      </div>

      {related.length ? (
        <section className="section bg-white" aria-labelledby="related-heading">
          <div className="container-site">
            <h2 id="related-heading" className="section-title">More in {p.city}</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => <PropertyCard key={r.id} property={r} />)}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
