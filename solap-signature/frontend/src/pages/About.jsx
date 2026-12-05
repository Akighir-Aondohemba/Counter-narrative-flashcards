import { Link } from 'react-router-dom';
import SeoHead, { breadcrumbSchema } from '../components/SeoHead.jsx';
import { useInspection } from '../components/InspectionModal.jsx';
import { SITE, STATUS_LABELS, organizationSchema } from '../data/site.js';
import { getProperties, useApiData, useInitialData, useSettings } from '../utils/api.js';

const VALUES = [
  ['Transparency', 'Title documents, approvals and prices disclosed up front, and progress published with dates.'],
  ['Speed of documentation', 'Contracts, receipts and allocation letters issued promptly, so buyers are never left waiting for paperwork.'],
  ['Investor-first', 'Locations and specifications chosen for long-term value, rental demand and resale.'],
  ['Craftsmanship', 'Premium finishes, sound engineering and estate infrastructure that lasts.'],
];

export default function About() {
  const initial = useInitialData();
  const settings = useSettings();
  const { openLead } = useInspection();
  const { data } = useApiData((s) => getProperties({}, s), [], initial.properties ? { data: initial.properties } : undefined);
  const portfolio = data?.data || [];
  const byStatus = portfolio.reduce((acc, p) => ({ ...acc, [p.status]: (acc[p.status] || 0) + 1 }), {});

  return (
    <>
      <SeoHead
        title="About Solap Signature Properties Limited | Verified Real Estate Developer"
        description="Solap Signature Properties Limited develops verified luxury homes and land in Abuja and Lagos. Learn about our verification process, track record and commitments to buyers."
        path="/about-solap-signature"
        jsonLd={[
          { ...organizationSchema(settings), '@type': ['RealEstateAgent', 'Organization'] },
          breadcrumbSchema([['Home', '/'], ['About', '/about-solap-signature']]),
        ]}
      />

      <section className="bg-ink text-white">
        <div className="container-site py-16 sm:py-24">
          <p className="eyebrow !text-gold-light">About us</p>
          <h1 className="mt-4 max-w-3xl font-serif text-4xl font-semibold leading-tight sm:text-5xl">
            Building trust into every square metre.
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-white/80">
            {SITE.legalName} is a real estate development and sales company focused on prime and emerging districts of Abuja and
            Lagos. We exist to make luxury property ownership verifiable, documented and simple, whether you live in Maitama or Manchester.
          </p>
        </div>
      </section>

      <section className="section" aria-labelledby="values-heading">
        <div className="container-site">
          <p className="eyebrow">What we stand for</p>
          <h2 id="values-heading" className="section-title">Our commitments to buyers</h2>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {VALUES.map(([t, d]) => (
              <div key={t} className="rounded-2xl bg-white p-6 shadow-card">
                <h3 className="font-semibold">{t}</h3>
                <p className="mt-2 text-sm text-ink/70">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section bg-white" aria-labelledby="record-heading">
        <div className="container-site">
          <p className="eyebrow">Track record</p>
          <h2 id="record-heading" className="section-title">Our current portfolio</h2>
          <dl className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
            {Object.entries(STATUS_LABELS).map(([k, label]) => (
              <div key={k} className="rounded-2xl border border-ink/10 p-5 text-center">
                <dt className="text-xs uppercase tracking-wider text-ink/60">{label}</dt>
                <dd className="mt-1 font-serif text-3xl font-semibold">{byStatus[k] || 0}</dd>
              </div>
            ))}
          </dl>
          <div className="mt-8 overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="border-b border-ink/10 text-xs uppercase tracking-wider text-ink/60">
                <tr><th className="py-3">Development</th><th>Location</th><th>Title</th><th>Status</th></tr>
              </thead>
              <tbody className="divide-y divide-ink/10">
                {portfolio.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 font-medium"><Link to={`/properties/${p.slug}`} className="hover:text-gold-dark">{p.title}</Link></td>
                    <td>{p.area}, {p.city}</td>
                    <td>{p.title_document}</td>
                    <td>{STATUS_LABELS[p.status]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="verify-heading">
        <div className="container-site grid gap-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Verify us</p>
            <h2 id="verify-heading" className="section-title">Don't take our word for it</h2>
            <p className="mt-4 text-ink/70">
              We want every buyer to check us independently. Ask for our company registration details, visit our office, have your lawyer search the title of any
              development, and ask to speak with existing buyers.
            </p>
            {SITE.rcNumber ? <p className="mt-4 font-semibold">CAC registration: RC {SITE.rcNumber}</p> : null}
          </div>
          <div className="rounded-2xl bg-white p-6 shadow-card">
            <h3 className="font-semibold">Visit or call us</h3>
            <ul className="mt-3 space-y-2 text-sm text-ink/80">
              {SITE.offices.map((o) => <li key={o.city}><strong>{o.city}:</strong> {o.address}</li>)}
              <li><strong>Phone:</strong> {settings.sales_phone}</li>
              <li><strong>Email:</strong> {settings.sales_email}</li>
              <li><strong>Hours:</strong> {SITE.hours}</li>
            </ul>
            <button type="button" className="btn-primary mt-6 w-full" onClick={() => openLead({ type: 'callback' })}>Request a call back</button>
          </div>
        </div>
      </section>
    </>
  );
}
