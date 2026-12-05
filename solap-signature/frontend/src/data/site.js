/**
 * Brand constants. Items marked TODO must be confirmed by Solap Signature before launch:
 * nothing here should be published as fact until it has been checked.
 */
export const SITE = {
  name: 'Solap Signature',
  legalName: 'Solap Signature Properties Limited',
  url: (import.meta.env.VITE_SITE_URL || 'https://www.solapsignature.com').replace(/\/$/, ''),
  tagline: 'Verified luxury real estate in Abuja & Lagos',
  defaultDescription:
    'Solap Signature develops and sells verified luxury homes and land in Abuja and Lagos, with title documents open for inspection, flexible payment plans and dated construction updates.',
  defaultOgImage: '/images/og-default.png',
  // TODO: confirm office addresses, RC number and social handles.
  offices: [
    { city: 'Abuja', address: 'Head office address, Abuja, FCT' },
    { city: 'Lagos', address: 'Lagos office address, Lagos' },
  ],
  rcNumber: '',
  hours: 'Mon–Sat, 8:00am – 6:00pm WAT',
  social: {
    instagram: '',
    facebook: '',
    linkedin: '',
    youtube: '',
  },
};

export const CITIES = {
  Abuja: ['Maitama', 'Guzape', 'Katampe Extension', 'Kaura', 'Dakwo', 'Lugbe', 'Apo', 'Kuje'],
  Lagos: ['Lekki Phase 1', 'Ikoyi', 'Epe'],
};

export const STATUS_LABELS = {
  'off-plan': 'Off-Plan',
  'under-construction': 'Under Construction',
  ready: 'Ready / Completed',
  'sold-out': 'Sold Out',
};

export const TITLE_DOCUMENTS = [
  'FCDA C of O',
  'FCDA R of O',
  "Governor's Consent",
  "Minister's Consent",
  'Area Council R of O',
  'Gazette (Excision)',
];

export const absoluteUrl = (path = '/') =>
  /^https?:\/\//i.test(path) ? path : SITE.url + (path.startsWith('/') ? path : '/' + path);

export const organizationSchema = (settings = {}) => ({
  '@context': 'https://schema.org',
  '@type': 'RealEstateAgent',
  '@id': `${SITE.url}/#organization`,
  name: SITE.name,
  legalName: SITE.legalName,
  url: `${SITE.url}/`,
  logo: absoluteUrl('/images/logo.svg'),
  image: absoluteUrl(SITE.defaultOgImage),
  description: SITE.defaultDescription,
  telephone: settings.sales_phone,
  email: settings.sales_email,
  areaServed: [
    { '@type': 'City', name: 'Abuja' },
    { '@type': 'City', name: 'Lagos' },
  ],
  address: { '@type': 'PostalAddress', addressLocality: 'Abuja', addressRegion: 'FCT', addressCountry: 'NG' },
  sameAs: Object.values(SITE.social).filter(Boolean),
});
