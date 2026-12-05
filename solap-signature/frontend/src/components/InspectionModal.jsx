import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { submitLead, useSettings } from '../utils/api.js';
import { getUtm, trackLead, trackWhatsApp, whatsappUrl } from '../utils/tracking.js';

/**
 * Global lead-capture modal (inspection booking, brochure download, callback request).
 * Open it from anywhere with: const { openLead } = useInspection(); openLead({ type, property }).
 */
const InspectionContext = createContext(null);

const COPY = {
  inspection: {
    title: 'Book a free inspection',
    intro: 'Visit the site with a property advisor, or inspect live by video call from anywhere in the world.',
    cta: 'Confirm my inspection',
  },
  brochure: {
    title: 'Get the brochure & price list',
    intro: 'Floor plans, finishes, payment plans and title documents summary, sent to your inbox.',
    cta: 'Send me the brochure',
  },
  callback: {
    title: 'Request a call back',
    intro: 'Leave your number and a property advisor will call you, usually within 2 business hours.',
    cta: 'Call me back',
  },
};

export function InspectionProvider({ children }) {
  const [state, setState] = useState({ open: false, type: 'inspection', property: null });
  const [pageProperty, setPageProperty] = useState(null);

  const openLead = useCallback(
    ({ type = 'inspection', property } = {}) => setState({ open: true, type, property: property ?? pageProperty }),
    [pageProperty]
  );
  const close = useCallback(() => setState((s) => ({ ...s, open: false })), []);
  const value = useMemo(() => ({ openLead, close, pageProperty, setPageProperty }), [openLead, close, pageProperty]);

  return (
    <InspectionContext.Provider value={value}>
      {children}
      {state.open ? <InspectionModal type={state.type} property={state.property} onClose={close} /> : null}
    </InspectionContext.Provider>
  );
}

export function useInspection() {
  const ctx = useContext(InspectionContext);
  if (!ctx) throw new Error('useInspection must be used inside <InspectionProvider>');
  return ctx;
}

function tomorrowISO() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}

export default function InspectionModal({ type = 'inspection', property, onClose }) {
  const dialogRef = useRef(null);
  const settings = useSettings();
  const copy = COPY[type] || COPY.inspection;
  const [form, setForm] = useState({
    name: '',
    phone: '',
    email: '',
    country: 'Nigeria',
    preferred_date: type === 'inspection' ? tomorrowISO() : '',
    inspection_mode: 'physical',
    message: '',
    website: '', // honeypot
  });
  const [status, setStatus] = useState({ state: 'idle', message: '', errors: {} });
  const [result, setResult] = useState(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    const onCancel = (e) => {
      e.preventDefault();
      onClose();
    };
    dialog?.addEventListener('cancel', onCancel);
    return () => dialog?.removeEventListener('cancel', onCancel);
  }, [onClose]);

  const update = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleSubmit(e) {
    e.preventDefault();
    setStatus({ state: 'loading', message: '', errors: {} });
    try {
      const res = await submitLead({
        ...form,
        lead_type: type,
        property_id: property?.id,
        preferred_date: type === 'inspection' ? form.preferred_date : '',
        inspection_mode: type === 'inspection' ? form.inspection_mode : '',
        page_url: window.location.href,
        ...getUtm(),
      });
      trackLead({ leadType: type, propertyId: property?.id, propertyTitle: property?.title, value: property?.price_ngn });
      setResult(res);
      setStatus({ state: 'success', message: res.message, errors: {} });
    } catch (err) {
      setStatus({ state: 'error', message: err.message, errors: err.details || {} });
    }
  }

  const waText = `Hello Solap Signature, I'm interested in ${property ? property.title : 'your properties'}${
    property ? ` (${window.location.origin}/properties/${property.slug})` : ''
  }.`;
  const fieldError = (k) =>
    status.errors?.[k] ? (
      <p className="mt-1 text-xs text-red-700" id={`${k}-error`}>
        {status.errors[k]}
      </p>
    ) : null;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="lead-modal-title"
      className="lead-dialog w-full max-w-lg rounded-2xl bg-white p-0 text-ink shadow-2xl backdrop:bg-ink/70 backdrop:backdrop-blur-sm"
      onClick={(e) => e.target === dialogRef.current && onClose()}
    >
      <div className="max-h-[90vh] overflow-y-auto p-6 sm:p-8">
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-dark">Solap Signature</p>
            <h2 id="lead-modal-title" className="mt-1 font-serif text-2xl font-semibold">
              {copy.title}
            </h2>
            {property ? <p className="mt-1 text-sm text-ink/70">{property.title} · {property.area}, {property.city}</p> : null}
          </div>
          <button type="button" onClick={onClose} className="rounded-full p-2 text-ink/60 hover:bg-cream hover:text-ink" aria-label="Close">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        {status.state === 'success' ? (
          <div className="space-y-4" role="status">
            <div className="rounded-xl bg-emerald-50 p-4 text-emerald-800">{status.message}</div>
            {result?.brochure_url ? (
              <a href={result.brochure_url} className="btn-primary w-full" target="_blank" rel="noopener">
                Download brochure (PDF)
              </a>
            ) : null}
            <a
              href={result?.whatsapp_url || whatsappUrl(settings.whatsapp_number, waText)}
              target="_blank"
              rel="noopener"
              onClick={() => trackWhatsApp('lead-success')}
              className="btn-whatsapp w-full"
            >
              Continue on WhatsApp
            </a>
            <button type="button" onClick={onClose} className="btn-outline w-full">
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <p className="text-sm text-ink/70">{copy.intro}</p>

            {type === 'inspection' ? (
              <fieldset>
                <legend className="label">Inspection type</legend>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ['physical', 'On-site visit'],
                    ['virtual', 'Live video call'],
                  ].map(([value, label]) => (
                    <label
                      key={value}
                      className={`cursor-pointer rounded-lg border px-3 py-2.5 text-center text-sm font-medium transition ${
                        form.inspection_mode === value ? 'border-gold bg-gold/10 text-ink' : 'border-ink/15 text-ink/70 hover:border-ink/30'
                      }`}
                    >
                      <input
                        type="radio"
                        name="inspection_mode"
                        value={value}
                        checked={form.inspection_mode === value}
                        onChange={update('inspection_mode')}
                        className="sr-only"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>
            ) : null}

            <div>
              <label htmlFor="lead-name" className="label">Full name</label>
              <input id="lead-name" className="input" required autoComplete="name" value={form.name} onChange={update('name')}
                aria-invalid={!!status.errors?.name} aria-describedby={status.errors?.name ? 'name-error' : undefined} />
              {fieldError('name')}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="lead-phone" className="label">Phone / WhatsApp</label>
                <input id="lead-phone" className="input" type="tel" required autoComplete="tel" placeholder="+234 803 000 0000"
                  value={form.phone} onChange={update('phone')} aria-invalid={!!status.errors?.phone}
                  aria-describedby={status.errors?.phone ? 'phone-error' : undefined} />
                {fieldError('phone')}
              </div>
              <div>
                <label htmlFor="lead-email" className="label">
                  Email {type === 'brochure' ? '' : <span className="font-normal text-ink/50">(optional)</span>}
                </label>
                <input id="lead-email" className="input" type="email" autoComplete="email" required={type === 'brochure'}
                  value={form.email} onChange={update('email')} aria-invalid={!!status.errors?.email}
                  aria-describedby={status.errors?.email ? 'email-error' : undefined} />
                {fieldError('email')}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="lead-country" className="label">Country of residence</label>
                <input id="lead-country" className="input" autoComplete="country-name" value={form.country} onChange={update('country')} />
              </div>
              {type === 'inspection' ? (
                <div>
                  <label htmlFor="lead-date" className="label">Preferred date</label>
                  <input id="lead-date" className="input" type="date" required min={tomorrowISO()} value={form.preferred_date}
                    onChange={update('preferred_date')} aria-invalid={!!status.errors?.preferred_date} />
                  {fieldError('preferred_date')}
                </div>
              ) : null}
            </div>
            <div>
              <label htmlFor="lead-message" className="label">
                Anything we should know? <span className="font-normal text-ink/50">(optional)</span>
              </label>
              <textarea id="lead-message" className="input min-h-[80px]" value={form.message} onChange={update('message')}
                placeholder="Budget, preferred payment plan, best time to call…" />
            </div>
            {/* Honeypot — hidden from people, filled by bots */}
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label htmlFor="lead-website">Website</label>
              <input id="lead-website" tabIndex={-1} autoComplete="off" value={form.website} onChange={update('website')} />
            </div>

            {status.state === 'error' ? (
              <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800" role="alert">{status.message}</p>
            ) : null}

            <button type="submit" className="btn-primary w-full" disabled={status.state === 'loading'}>
              {status.state === 'loading' ? 'Sending…' : copy.cta}
            </button>
            <p className="text-center text-xs text-ink/60">
              Prefer to chat?{' '}
              <a
                href={whatsappUrl(settings.whatsapp_number, waText)}
                target="_blank"
                rel="noopener"
                onClick={() => trackWhatsApp('lead-modal')}
                className="font-semibold text-emerald-700 underline"
              >
                Message us on WhatsApp
              </a>
              . We never share your details.
            </p>
          </form>
        )}
      </div>
    </dialog>
  );
}
