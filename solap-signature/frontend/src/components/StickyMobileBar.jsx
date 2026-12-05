import { useSettings } from '../utils/api.js';
import { trackCall, trackWhatsApp, whatsappUrl } from '../utils/tracking.js';
import { useInspection } from './InspectionModal.jsx';

/** Always-visible conversion bar on phones: Call · WhatsApp · Book Inspection. */
export default function StickyMobileBar() {
  const settings = useSettings();
  const { openLead, pageProperty } = useInspection();
  const waText = pageProperty
    ? `Hello Solap Signature, I'm interested in ${pageProperty.title} (${pageProperty.area}, ${pageProperty.city}).`
    : 'Hello Solap Signature, I would like to know more about your properties.';

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 border-t border-ink/10 bg-white/95 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-4px_20px_rgba(14,27,44,.08)] backdrop-blur md:hidden"
      role="region"
      aria-label="Quick contact"
    >
      <div className="grid grid-cols-[1fr_1fr_1.4fr] gap-2">
        <a
          href={`tel:${settings.sales_phone.replace(/[^\d+]/g, '')}`}
          onClick={() => trackCall('sticky-bar')}
          className="flex flex-col items-center justify-center rounded-xl border border-ink/15 py-2 text-xs font-semibold text-ink"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />
          </svg>
          Call
        </a>
        <a
          href={whatsappUrl(settings.whatsapp_number, waText)}
          target="_blank"
          rel="noopener"
          onClick={() => trackWhatsApp('sticky-bar')}
          className="flex flex-col items-center justify-center rounded-xl bg-[#25D366] py-2 text-xs font-semibold text-white"
        >
          <WhatsAppIcon />
          WhatsApp
        </a>
        <button
          type="button"
          onClick={() => openLead({ type: 'inspection' })}
          className="rounded-xl bg-ink py-2 text-sm font-semibold text-white"
        >
          Book Inspection
        </button>
      </div>
    </div>
  );
}

export function WhatsAppIcon({ size = 18 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.5 14.4c-.3-.1-1.8-.9-2-1-.3-.1-.5-.1-.7.1-.2.3-.8 1-.9 1.2-.2.2-.3.2-.6.1-.3-.1-1.3-.5-2.4-1.5-.9-.8-1.5-1.8-1.7-2.1-.2-.3 0-.5.1-.6l.4-.5c.2-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.8-.7 2-1.4.2-.7.2-1.3.2-1.4-.1-.1-.3-.2-.6-.3ZM12 21.8c-1.8 0-3.5-.5-5-1.4l-.4-.2-3.7 1 1-3.6-.2-.4a9.8 9.8 0 1 1 8.3 4.6Zm8.4-18.2A11.8 11.8 0 0 0 1.8 17.8L.1 24l6.4-1.7A11.8 11.8 0 0 0 24 12c0-3.2-1.2-6.1-3.5-8.4Z" />
    </svg>
  );
}
