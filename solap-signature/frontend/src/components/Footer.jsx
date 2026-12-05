import { Link } from 'react-router-dom';
import { SITE, CITIES } from '../data/site.js';
import { useSettings } from '../utils/api.js';
import { trackCall, trackWhatsApp, whatsappUrl } from '../utils/tracking.js';
import { Logo } from './Navbar.jsx';

export default function Footer() {
  const settings = useSettings();
  const year = new Date().getFullYear();

  return (
    <footer className="bg-ink pb-24 pt-16 text-white/80 md:pb-10">
      <div className="container-site grid gap-10 md:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo light />
          <p className="mt-5 text-sm leading-relaxed text-white/70">
            Verified luxury homes and land in Abuja and Lagos. Title documents open for inspection, flexible payment plans and
            dated construction updates on every development.
          </p>
        </div>

        <div>
          <h2 className="footer-heading">Explore</h2>
          <ul className="space-y-2 text-sm">
            <li><Link className="footer-link" to="/properties">All properties</Link></li>
            <li><Link className="footer-link" to="/properties?status=off-plan">Off-plan deals</Link></li>
            <li><Link className="footer-link" to="/properties?type=Land">Land for sale</Link></li>
            <li><Link className="footer-link" to="/diaspora-investors">Diaspora investors</Link></li>
            <li><Link className="footer-link" to="/insights">Insights & guides</Link></li>
            <li><Link className="footer-link" to="/about-solap-signature">About Solap Signature</Link></li>
          </ul>
        </div>

        <div>
          <h2 className="footer-heading">Locations</h2>
          {Object.entries(CITIES).map(([city, areas]) => (
            <p key={city} className="mb-3 text-sm">
              <span className="font-semibold text-white">{city}: </span>
              {areas.map((area, i) => (
                <span key={area}>
                  <Link className="footer-link" to={`/properties?area=${encodeURIComponent(area)}`}>{area}</Link>
                  {i < areas.length - 1 ? ', ' : ''}
                </span>
              ))}
            </p>
          ))}
        </div>

        <div>
          <h2 className="footer-heading">Talk to sales</h2>
          <ul className="space-y-2 text-sm">
            <li>
              <a className="footer-link" href={`tel:${settings.sales_phone.replace(/[^\d+]/g, '')}`} onClick={() => trackCall('footer')}>
                {settings.sales_phone}
              </a>
            </li>
            <li>
              <a className="footer-link" href={whatsappUrl(settings.whatsapp_number, 'Hello Solap Signature, I have an enquiry.')}
                target="_blank" rel="noopener" onClick={() => trackWhatsApp('footer')}>
                WhatsApp chat
              </a>
            </li>
            <li><a className="footer-link" href={`mailto:${settings.sales_email}`}>{settings.sales_email}</a></li>
            <li className="text-white/60">{SITE.hours}</li>
            {SITE.offices.map((o) => (
              <li key={o.city} className="text-white/60">{o.address}</li>
            ))}
          </ul>
        </div>
      </div>

      <div className="container-site mt-12 border-t border-white/10 pt-6 text-xs leading-relaxed text-white/50">
        <p>
          © {year} {SITE.legalName}{SITE.rcNumber ? ` · RC ${SITE.rcNumber}` : ''}. All rights reserved.
        </p>
        <p className="mt-2">
          Prices, payment plans and availability can change without notice. Projected appreciation and rental yields are
          estimates, not guarantees. Always verify title documents with your own lawyer before payment, and pay only into
          the company's corporate account.
        </p>
      </div>
    </footer>
  );
}
