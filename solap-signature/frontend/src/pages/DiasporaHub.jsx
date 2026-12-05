import { useState } from 'react';
import { Link } from 'react-router-dom';
import SeoHead, { breadcrumbSchema, faqSchema } from '../components/SeoHead.jsx';
import PropertyCard from '../components/PropertyCard.jsx';
import { useInspection } from '../components/InspectionModal.jsx';
import { getProperties, submitLead, useApiData, useInitialData, useSettings } from '../utils/api.js';
import { formatNGN, useCurrency } from '../utils/currency.js';
import { getUtm, trackLead, trackWhatsApp, whatsappUrl } from '../utils/tracking.js';

const FAQS = [
  {
    q: 'How does a virtual inspection work?',
    a: 'An advisor walks the site with you on a live WhatsApp or Zoom video call at a time that suits your time zone. You direct the camera: boundaries, access road, finishes and neighbourhood.',
  },
  {
    q: 'Can my own lawyer verify the title?',
    a: 'Yes, and we encourage it. We share copies of the title and survey documents so your lawyer in Nigeria can run an official search at AGIS (Abuja) or the Lagos State Land Registry before you pay.',
  },
  {
    q: 'How do I pay from abroad?',
    a: 'By bank transfer into Solap Signature Properties Limited\'s corporate account only. Every payment is receipted and tied to your contract of sale. We never ask for payment into a personal account.',
  },
  {
    q: 'How will I know construction is progressing?',
    a: 'Each development under construction has a public milestone tracker with dated site photos and an overall completion percentage, updated as work progresses.',
  },
  {
    q: 'Who receives the keys if I am not in Nigeria at handover?',
    a: 'You can nominate a trusted representative, typically through a Power of Attorney prepared by your lawyer, to receive keys and documents on your behalf.',
  },
];

const STEPS = [
  ['Discovery call', 'Tell us your budget, goals and timeline. We shortlist verified options in Abuja or Lagos.'],
  ['Live video inspection', 'Tour the site in real time and ask anything. Record the call for your family.'],
  ['Independent verification', 'Your lawyer reviews the title, survey and contract before any payment.'],
  ['Secure payment', 'Pay outright or by instalments into our corporate account, with receipts for each payment.'],
  ['Track & hand over', 'Follow dated progress on your property page until handover to you or your representative.'],
];

export default function DiasporaHub() {
  const initial = useInitialData();
  const settings = useSettings();
  const { rate, setCurrency, currency } = useCurrency();
  const { openLead } = useInspection();
  const { data } = useApiData((s) => getProperties({}, s), [], initial.properties ? { data: initial.properties } : undefined);
  const picks = (data?.data || []).filter((p) => p.status !== 'sold-out' && p.is_featured).slice(0, 3);

  return (
    <>
      <SeoHead
        title="Buy Property in Nigeria from Abroad | Diaspora Investor Hub"
        description="Nigerians in the UK, US, Canada and beyond: buy verified homes and land in Abuja and Lagos with live video inspections, independent title checks, USD pricing and dated construction updates."
        path="/diaspora-investors"
        jsonLd={[breadcrumbSchema([['Home', '/'], ['Diaspora Investors', '/diaspora-investors']]), faqSchema(FAQS)]}
      />

      <section className="bg-ink text-white">
        <div className="container-site grid gap-12 py-16 sm:py-24 lg:grid-cols-[1.2fr_1fr] lg:items-center">
          <div>
            <p className="eyebrow !text-gold-light">Diaspora Investor Hub</p>
            <h1 className="mt-4 font-serif text-4xl font-semibold leading-tight sm:text-5xl">
              Own verified property in Nigeria <span className="text-gold">without flying home.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-white/80">
              Remote-first buying for Nigerians abroad: inspect by live video, verify through your own lawyer, see prices in dollars
              and watch your property being built.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button type="button" className="btn-gold" onClick={() => openLead({ type: 'inspection' })}>Book a video inspection</button>
              <button type="button" className="btn-outline-light" onClick={() => setCurrency(currency === 'USD' ? 'NGN' : 'USD')}>
                {currency === 'USD' ? 'Show prices in ₦' : 'Show prices in US$'}
              </button>
            </div>
            <p className="mt-4 text-xs text-white/50">USD prices use a reference rate of {formatNGN(rate)}/$1 and are indicative; final prices are confirmed in naira.</p>
          </div>
          <DiasporaForm settings={settings} />
        </div>
      </section>

      <section className="section" aria-labelledby="steps-heading">
        <div className="container-site">
          <p className="eyebrow">The remote buying process</p>
          <h2 id="steps-heading" className="section-title">Five steps, all from your phone</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-5">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="rounded-2xl bg-white p-5 shadow-card">
                <span className="font-serif text-3xl font-semibold text-gold">{i + 1}</span>
                <h3 className="mt-2 font-semibold">{title}</h3>
                <p className="mt-1 text-sm text-ink/70">{text}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="section bg-white" aria-labelledby="safety-heading">
        <div className="container-site grid gap-10 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Fraud-proof by design</p>
            <h2 id="safety-heading" className="section-title">The protections we put in writing</h2>
            <p className="mt-4 text-ink/70">
              Most diaspora property losses come from unverified titles, payments to individuals and no visibility on progress.
              Our process closes each gap.
            </p>
            <Link to="/insights/diaspora-guide-to-buying-property-in-nigeria" className="btn-outline mt-6">Read the full diaspora guide</Link>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2">
            {[
              ['Corporate account only', 'Payments go to the company account, never to individuals.'],
              ['Lawyer-friendly', 'Your lawyer gets documents before you commit.'],
              ['Receipts & contracts', 'Every payment is receipted and tied to your contract.'],
              ['Dated evidence', 'Site photos with dates on every development page.'],
            ].map(([t, d]) => (
              <li key={t} className="rounded-2xl border border-ink/10 p-5">
                <h3 className="font-semibold">✓ {t}</h3>
                <p className="mt-1 text-sm text-ink/70">{d}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {picks.length ? (
        <section className="section" aria-labelledby="picks-heading">
          <div className="container-site">
            <p className="eyebrow">Popular with diaspora buyers</p>
            <h2 id="picks-heading" className="section-title">Start your shortlist</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {picks.map((p) => <PropertyCard key={p.id} property={p} />)}
            </div>
          </div>
        </section>
      ) : null}

      <section className="section bg-white" aria-labelledby="dfaq-heading">
        <div className="container-site max-w-3xl">
          <h2 id="dfaq-heading" className="section-title">Diaspora FAQs</h2>
          <div className="mt-8 divide-y divide-ink/10 border-y border-ink/10">
            {FAQS.map(({ q, a }) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {q}<span className="text-gold-dark transition group-open:rotate-45" aria-hidden="true">+</span>
                </summary>
                <p className="mt-3 text-ink/70">{a}</p>
              </details>
            ))}
          </div>
          <p className="mt-8 text-center">
            <a href={whatsappUrl(settings.whatsapp_number, 'Hello Solap Signature, I live abroad and want to invest in property in Nigeria.')}
              target="_blank" rel="noopener" onClick={() => trackWhatsApp('diaspora-faq')} className="btn-whatsapp">
              Ask the diaspora desk on WhatsApp
            </a>
          </p>
        </div>
      </section>
    </>
  );
}

const TIME_SLOTS = ['Morning (UK time)', 'Afternoon (UK time)', 'Evening (UK time)', 'Morning (US Eastern)', 'Evening (US Eastern)', 'Weekend'];

function DiasporaForm({ settings }) {
  const [form, setForm] = useState({ name: '', phone: '', email: '', country: 'United Kingdom', budget: '', slot: TIME_SLOTS[0], website: '' });
  const [status, setStatus] = useState({ state: 'idle', message: '', errors: {} });
  const update = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setStatus({ state: 'loading', message: '', errors: {} });
    try {
      const res = await submitLead({
        lead_type: 'diaspora',
        name: form.name,
        phone: form.phone,
        email: form.email,
        country: form.country,
        budget: form.budget,
        message: `Preferred call time: ${form.slot}`,
        website: form.website,
        page_url: window.location.href,
        ...getUtm(),
      });
      trackLead({ leadType: 'diaspora' });
      setStatus({ state: 'success', message: res.message, errors: {} });
    } catch (err) {
      setStatus({ state: 'error', message: err.message, errors: err.details || {} });
    }
  }

  if (status.state === 'success') {
    return (
      <div className="rounded-2xl bg-white p-6 text-ink shadow-2xl" role="status">
        <h2 className="font-serif text-2xl font-semibold">Thank you</h2>
        <p className="mt-2 text-ink/70">{status.message}</p>
        <a href={whatsappUrl(settings.whatsapp_number, `Hello, I just requested a diaspora call (${form.name}).`)} target="_blank" rel="noopener"
          className="btn-whatsapp mt-6 w-full">Continue on WhatsApp</a>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4 rounded-2xl bg-white p-6 text-ink shadow-2xl" aria-labelledby="dform-heading">
      <h2 id="dform-heading" className="font-serif text-2xl font-semibold">Schedule a diaspora call</h2>
      <div>
        <label htmlFor="d-name" className="label">Full name</label>
        <input id="d-name" className="input" required autoComplete="name" value={form.name} onChange={update('name')} />
        {status.errors.name ? <p className="mt-1 text-xs text-red-700">{status.errors.name}</p> : null}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="d-phone" className="label">WhatsApp number</label>
          <input id="d-phone" className="input" type="tel" required autoComplete="tel" placeholder="+44 7700 900000" value={form.phone} onChange={update('phone')} />
          {status.errors.phone ? <p className="mt-1 text-xs text-red-700">{status.errors.phone}</p> : null}
        </div>
        <div>
          <label htmlFor="d-email" className="label">Email</label>
          <input id="d-email" className="input" type="email" autoComplete="email" value={form.email} onChange={update('email')} />
          {status.errors.email ? <p className="mt-1 text-xs text-red-700">{status.errors.email}</p> : null}
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="d-country" className="label">Country</label>
          <select id="d-country" className="input" value={form.country} onChange={update('country')}>
            {['United Kingdom', 'United States', 'Canada', 'Ireland', 'Germany', 'United Arab Emirates', 'South Africa', 'Other'].map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="d-budget" className="label">Budget</label>
          <select id="d-budget" className="input" value={form.budget} onChange={update('budget')}>
            <option value="">Select</option>
            {['Under $50k', '$50k – $150k', '$150k – $500k', '$500k+'].map((b) => <option key={b}>{b}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="d-slot" className="label">Best time to call</label>
        <select id="d-slot" className="input" value={form.slot} onChange={update('slot')}>
          {TIME_SLOTS.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label htmlFor="d-website">Website</label>
        <input id="d-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={update('website')} />
      </div>
      {status.state === 'error' ? <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{status.message}</p> : null}
      <button className="btn-primary w-full" disabled={status.state === 'loading'}>
        {status.state === 'loading' ? 'Sending…' : 'Book my call'}
      </button>
    </form>
  );
}
