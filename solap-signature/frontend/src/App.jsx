import { useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import Footer from './components/Footer.jsx';
import StickyMobileBar from './components/StickyMobileBar.jsx';
import { InspectionProvider } from './components/InspectionModal.jsx';
import Home from './pages/Home.jsx';
import AllProperties from './pages/AllProperties.jsx';
import PropertyDetail from './pages/PropertyDetail.jsx';
import InsightsList from './pages/InsightsList.jsx';
import InsightDetail from './pages/InsightDetail.jsx';
import DiasporaHub from './pages/DiasporaHub.jsx';
import About from './pages/About.jsx';
import NotFound from './pages/NotFound.jsx';
import { DataProvider, SettingsProvider } from './utils/api.js';
import { CurrencyProvider } from './utils/currency.js';
import { trackPageView } from './utils/tracking.js';

/** Static routes pre-rendered to HTML at build time (see prerender.js). */
export const PRERENDER_ROUTES = [
  { path: '/', file: 'index.html' },
  { path: '/properties', file: 'properties.html' },
  { path: '/insights', file: 'insights.html' },
  { path: '/diaspora-investors', file: 'diaspora-investors.html' },
  { path: '/about-solap-signature', file: 'about-solap-signature.html' },
];

function RouteEffects() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
    // Let Helmet update the title first.
    const t = setTimeout(() => trackPageView(pathname, document.title), 0);
    return () => clearTimeout(t);
  }, [pathname]);
  return null;
}

export default function App({ initialData = {} }) {
  return (
    <DataProvider value={initialData}>
      <SettingsProvider initial={initialData.settings}>
        <CurrencyProvider>
          <InspectionProvider>
            <RouteEffects />
            <div className="flex min-h-screen flex-col">
              <Navbar />
              <main id="main" className="flex-1">
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/properties" element={<AllProperties />} />
                  <Route path="/properties/:slug" element={<PropertyDetail />} />
                  <Route path="/insights" element={<InsightsList />} />
                  <Route path="/insights/:slug" element={<InsightDetail />} />
                  <Route path="/diaspora-investors" element={<DiasporaHub />} />
                  <Route path="/about-solap-signature" element={<About />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </main>
              <Footer />
              <StickyMobileBar />
            </div>
          </InspectionProvider>
        </CurrencyProvider>
      </SettingsProvider>
    </DataProvider>
  );
}
