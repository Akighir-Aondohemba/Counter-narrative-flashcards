import { Helmet } from 'react-helmet-async';
import { SITE, absoluteUrl } from '../data/site.js';

/**
 * Per-page <head>: title, description, canonical, robots, Open Graph, Twitter and JSON-LD.
 * Rendered into static HTML by the pre-renderer and kept in sync on client navigation.
 */
export default function SeoHead({
  title,
  rawTitle = false, // true = use the title exactly as written (admin SEO fields), no brand suffix
  description = SITE.defaultDescription,
  path = '/',
  image = SITE.defaultOgImage,
  imageAlt,
  type = 'website',
  keywords,
  noindex = false,
  jsonLd = [],
  children,
}) {
  const fullTitle = title ? (rawTitle || title.includes(SITE.name) ? title : `${title} | ${SITE.name}`) : `${SITE.name} | ${SITE.tagline}`;
  const canonical = absoluteUrl(path);
  const ogImage = absoluteUrl(image || SITE.defaultOgImage);
  const desc = String(description || '').replace(/\s+/g, ' ').trim().slice(0, 300);
  const schemas = (Array.isArray(jsonLd) ? jsonLd : [jsonLd]).filter(Boolean);

  return (
    <Helmet prioritizeSeoTags>
      <title>{fullTitle}</title>
      <meta name="description" content={desc} />
      <link rel="canonical" href={canonical} />
      <meta name="robots" content={noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large'} />
      {keywords ? <meta name="keywords" content={keywords} /> : null}
      <meta property="og:site_name" content={SITE.name} />
      <meta property="og:locale" content="en_NG" />
      <meta property="og:type" content={type} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={desc} />
      <meta property="og:url" content={canonical} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:image:alt" content={imageAlt || fullTitle} />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={desc} />
      <meta name="twitter:image" content={ogImage} />
      {schemas.map((schema, i) => (
        <script key={i} type="application/ld+json">
          {JSON.stringify(schema).replace(/</g, '\\u003c')}
        </script>
      ))}
      {children}
    </Helmet>
  );
}

export const breadcrumbSchema = (crumbs) => ({
  '@context': 'https://schema.org',
  '@type': 'BreadcrumbList',
  itemListElement: crumbs.map(([name, path], i) => ({
    '@type': 'ListItem',
    position: i + 1,
    name,
    item: absoluteUrl(path),
  })),
});

export const faqSchema = (faqs) => ({
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: faqs.map(({ q, a }) => ({
    '@type': 'Question',
    name: q,
    acceptedAnswer: { '@type': 'Answer', text: a },
  })),
});
