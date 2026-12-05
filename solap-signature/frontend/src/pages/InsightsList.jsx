import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import SeoHead, { breadcrumbSchema } from '../components/SeoHead.jsx';
import { formatDate } from '../components/MilestoneTracker.jsx';
import { absoluteUrl } from '../data/site.js';
import { getInsights, useApiData, useInitialData } from '../utils/api.js';

export default function InsightsList() {
  const initial = useInitialData();
  const [params, setParams] = useSearchParams();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { data, loading, error } = useApiData((s) => getInsights({ limit: 100 }, s), [], initial.insights ? { data: initial.insights } : undefined);
  const all = data?.data || [];
  const categories = useMemo(() => [...new Set(all.map((a) => a.category))].sort(), [all]);

  const category = mounted ? params.get('category') || '' : '';
  const q = mounted ? params.get('q') || '' : '';
  const set = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const articles = all.filter(
    (a) =>
      (!category || a.category === category) &&
      (!q || `${a.title} ${a.excerpt} ${a.keywords || ''}`.toLowerCase().includes(q.toLowerCase()))
  );
  const [lead, ...rest] = articles;

  return (
    <>
      <SeoHead
        title="Real Estate Insights & Buying Guides for Abuja and Lagos"
        description="Guides on C of O and Governor's Consent, diaspora property investment, off-plan payment plans and the best areas to buy in Abuja and Lagos."
        path="/insights"
        jsonLd={[
          breadcrumbSchema([['Home', '/'], ['Insights', '/insights']]),
          {
            '@context': 'https://schema.org',
            '@type': 'Blog',
            name: 'Solap Signature Insights',
            url: absoluteUrl('/insights'),
            blogPost: all.slice(0, 20).map((a) => ({
              '@type': 'BlogPosting',
              headline: a.title,
              url: absoluteUrl(`/insights/${a.slug}`),
              datePublished: String(a.published_at).replace(' ', 'T'),
            })),
          },
        ]}
      />

      <section className="border-b border-ink/10 bg-white">
        <div className="container-site py-10 sm:py-14">
          <p className="eyebrow">Insights</p>
          <h1 className="mt-2 font-serif text-3xl font-semibold sm:text-5xl">Real estate guides &amp; market insights</h1>
          <p className="mt-3 max-w-2xl text-ink/70">
            Plain-English guides to buying safely in Abuja and Lagos, from title documents to payment plans, by the Solap Signature research desk.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-2" role="group" aria-label="Filter by category">
            {['', ...categories].map((c) => (
              <button key={c || 'all'} type="button" onClick={() => set('category', c)} aria-pressed={category === c}
                className={`rounded-full px-4 py-2 text-sm font-medium transition ${category === c ? 'bg-ink text-white' : 'bg-cream text-ink hover:bg-cream-dark'}`}>
                {c || 'All'}
              </button>
            ))}
            <label htmlFor="insight-q" className="sr-only">Search guides</label>
            <input id="insight-q" type="search" className="input !w-full sm:!ml-auto sm:!w-64" placeholder="Search guides…" value={q}
              onChange={(e) => set('q', e.target.value)} />
          </div>
        </div>
      </section>

      <div className="container-site py-12">
        {loading && !all.length ? <p className="text-ink/60">Loading guides…</p> : null}
        {error && !all.length ? <p className="text-ink/60">Guides are temporarily unavailable. Please try again shortly.</p> : null}
        {!loading && all.length > 0 && !articles.length ? <p className="text-ink/60">No guides match your search.</p> : null}

        {lead ? (
          <article className="group relative grid overflow-hidden rounded-3xl bg-white shadow-card md:grid-cols-2">
            <img src={lead.featured_image || '/images/placeholders/article.svg'} alt="" className="aspect-[16/10] h-full w-full object-cover" width="800" height="500" />
            <div className="flex flex-col justify-center p-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-gold-dark">{lead.category}</p>
              <h2 className="mt-2 font-serif text-3xl font-semibold leading-tight">
                <Link to={`/insights/${lead.slug}`} className="after:absolute after:inset-0 after:content-['']">{lead.title}</Link>
              </h2>
              <p className="mt-3 text-ink/70">{lead.excerpt}</p>
              <p className="mt-4 text-sm text-ink/50">{formatDate(lead.published_at)} · {lead.author}</p>
            </div>
          </article>
        ) : null}

        {rest.length ? (
          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {rest.map((a) => (
              <article key={a.id} className="group relative overflow-hidden rounded-2xl bg-white shadow-card">
                <img src={a.featured_image || '/images/placeholders/article.svg'} alt="" loading="lazy" className="aspect-[16/10] w-full object-cover" width="600" height="375" />
                <div className="p-6">
                  <p className="text-xs font-semibold uppercase tracking-wider text-gold-dark">{a.category}</p>
                  <h2 className="mt-2 font-serif text-xl font-semibold leading-snug">
                    <Link to={`/insights/${a.slug}`} className="after:absolute after:inset-0 after:content-['']">{a.title}</Link>
                  </h2>
                  <p className="mt-2 line-clamp-3 text-sm text-ink/70">{a.excerpt}</p>
                  <p className="mt-4 text-xs text-ink/50">{formatDate(a.published_at)}</p>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </div>
    </>
  );
}
