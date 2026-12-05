import { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import SeoHead, { breadcrumbSchema } from '../components/SeoHead.jsx';
import PropertyCard from '../components/PropertyCard.jsx';
import { formatDate } from '../components/MilestoneTracker.jsx';
import { useInspection } from '../components/InspectionModal.jsx';
import { SITE, absoluteUrl } from '../data/site.js';
import { getInsight, useApiData, useInitialData } from '../utils/api.js';
import { trackEvent } from '../utils/tracking.js';
import NotFound from './NotFound.jsx';

export default function InsightDetail() {
  const { slug } = useParams();
  return <InsightDetailView key={slug} slug={slug} />;
}

/** Split the article after its second <h2> so a CTA can sit mid-article. */
function splitContent(html = '') {
  const parts = html.split(/(?=<h2[\s>])/i);
  if (parts.length < 3) return [html, ''];
  return [parts.slice(0, 2).join(''), parts.slice(2).join('')];
}

function InsightDetailView({ slug }) {
  const initial = useInitialData();
  const { openLead } = useInspection();
  const cached = initial.insights?.find((a) => a.slug === slug && a.content);
  const { data, loading, error } = useApiData((s) => getInsight(slug, s), [slug], cached ? { data: cached } : undefined);
  const a = data?.data;

  useEffect(() => {
    if (a) trackEvent('view_article', { article_slug: a.slug, article_category: a.category });
  }, [a?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (error?.status === 404) return <NotFound />;
  if (!a) {
    return <div className="container-site py-24 text-center text-ink/60">{error ? 'This article could not be loaded.' : 'Loading article…'}</div>;
  }

  const path = `/insights/${a.slug}`;
  const [firstHalf, secondHalf] = splitContent(a.content);
  const related = a.related_property;
  const published = String(a.published_at).replace(' ', 'T');

  const inlineCta = (
    <aside className="not-prose my-10 rounded-2xl bg-ink p-6 text-white sm:p-8" aria-label="Talk to an advisor">
      <p className="eyebrow !text-gold-light">Ready to act?</p>
      <p className="mt-2 font-serif text-2xl font-semibold">
        {related ? `See ${related.title} in person or by video` : 'Get a verified shortlist from a Solap Signature advisor'}
      </p>
      <p className="mt-2 text-sm text-white/70">Title documents open to your lawyer before you pay. Free, no-obligation inspections.</p>
      <div className="mt-5 flex flex-wrap gap-3">
        <button type="button" className="btn-gold" onClick={() => openLead({ type: 'inspection', property: related || undefined })}>
          Book a free inspection
        </button>
        <button type="button" className="btn-outline-light" onClick={() => openLead({ type: 'callback', property: related || undefined })}>
          Request a call back
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <SeoHead
        title={a.meta_title || `${a.title} | Solap Signature Insights`}
        rawTitle
        description={a.meta_description || a.excerpt}
        path={path}
        image={a.featured_image}
        imageAlt={a.title}
        type="article"
        keywords={a.keywords}
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'BlogPosting',
            headline: a.title.slice(0, 110),
            description: a.meta_description || a.excerpt,
            image: [absoluteUrl(a.featured_image || SITE.defaultOgImage)],
            datePublished: published,
            dateModified: String(a.updated_at || a.published_at).replace(' ', 'T'),
            author: { '@type': 'Organization', name: a.author || SITE.name, url: absoluteUrl('/about-solap-signature') },
            publisher: { '@id': `${SITE.url}/#organization` },
            mainEntityOfPage: { '@type': 'WebPage', '@id': absoluteUrl(path) },
            articleSection: a.category,
            keywords: a.keywords,
          },
          breadcrumbSchema([['Home', '/'], ['Insights', '/insights'], [a.title, path]]),
        ]}
      >
        <meta property="article:published_time" content={published} />
        <meta property="article:section" content={a.category} />
      </SeoHead>

      <article className="pb-16">
        <header className="border-b border-ink/10 bg-white">
          <div className="container-site max-w-3xl py-10 sm:py-14">
            <nav aria-label="Breadcrumb" className="text-sm text-ink/60">
              <Link to="/" className="hover:text-ink">Home</Link> / <Link to="/insights" className="hover:text-ink">Insights</Link> /{' '}
              <Link to={`/insights?category=${encodeURIComponent(a.category)}`} className="hover:text-ink">{a.category}</Link>
            </nav>
            <h1 className="mt-4 font-serif text-3xl font-semibold leading-tight sm:text-5xl">{a.title}</h1>
            <p className="mt-4 text-lg text-ink/70">{a.excerpt}</p>
            <p className="mt-6 text-sm text-ink/50">
              By {a.author} · <time dateTime={published}>{formatDate(a.published_at)}</time>
            </p>
          </div>
        </header>

        <div className="container-site max-w-3xl">
          {a.featured_image ? (
            <img src={a.featured_image} alt={a.title} width="1200" height="675" className="mt-10 aspect-video w-full rounded-2xl object-cover" />
          ) : null}
          <div className="prose-article mt-10" dangerouslySetInnerHTML={{ __html: firstHalf }} />
          {inlineCta}
          {secondHalf ? <div className="prose-article" dangerouslySetInnerHTML={{ __html: secondHalf }} /> : null}

          {related ? (
            <section className="mt-12" aria-labelledby="related-property">
              <h2 id="related-property" className="mb-4 font-serif text-2xl font-semibold">Featured in this guide</h2>
              <div className="max-w-sm"><PropertyCard property={related} /></div>
            </section>
          ) : null}

          <p className="mt-12 rounded-xl bg-cream-dark/60 p-4 text-xs text-ink/60">
            This guide is general information, not legal or financial advice. Instruct your own lawyer before buying any property.
          </p>
          <p className="mt-6"><Link to="/insights" className="font-semibold text-gold-dark">← All guides</Link></p>
        </div>
      </article>
      {loading ? <span className="sr-only">Refreshing…</span> : null}
    </>
  );
}
