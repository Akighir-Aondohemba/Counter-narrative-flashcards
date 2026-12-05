import { useEffect, useRef, useState } from 'react';

const ICONS = {
  Business: '🏢',
  Transport: '✈️',
  Healthcare: '🏥',
  Shopping: '🛍️',
  Hospitality: '🏨',
  Leisure: '🏟️',
  Residential: '🏘️',
  Education: '🎓',
};

/**
 * Location map (OpenStreetMap embed, no API key) + landmark drive times.
 * The iframe only loads when scrolled into view to protect page speed.
 */
export default function LandmarkMap({ latitude, longitude, title, area, city, landmarks = [] }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  const hasCoords = Number.isFinite(Number(latitude)) && Number.isFinite(Number(longitude)) && latitude !== null;

  useEffect(() => {
    if (!hasCoords || !ref.current) return undefined;
    if (!('IntersectionObserver' in window)) {
      setVisible(true);
      return undefined;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: '200px' }
    );
    io.observe(ref.current);
    return () => io.disconnect();
  }, [hasCoords]);

  const lat = Number(latitude);
  const lng = Number(longitude);
  const d = 0.018;
  const embed = `https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik&marker=${lat},${lng}`;
  const directions = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

  return (
    <section aria-labelledby="location-heading" className="rounded-2xl bg-white p-6 shadow-card sm:p-8">
      <p className="eyebrow">Location</p>
      <h2 id="location-heading" className="mt-1 font-serif text-2xl font-semibold">
        {area}, {city}: what's nearby
      </h2>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div ref={ref} className="relative aspect-[4/3] overflow-hidden rounded-xl bg-cream-dark">
          {hasCoords && visible ? (
            <iframe title={`Map showing the location of ${title}`} src={embed} loading="lazy" className="h-full w-full border-0"
              referrerPolicy="no-referrer-when-downgrade" />
          ) : (
            <div className="flex h-full items-center justify-center p-6 text-center text-sm text-ink/60">
              {hasCoords ? 'Loading map…' : 'Exact location shared on inspection.'}
            </div>
          )}
        </div>

        <div>
          {landmarks.length ? (
            <ul className="divide-y divide-ink/10">
              {landmarks.map((l) => (
                <li key={l.name} className="flex items-center justify-between gap-3 py-3">
                  <span className="flex items-center gap-3">
                    <span className="text-xl" aria-hidden="true">{ICONS[l.category] || '📍'}</span>
                    <span>
                      <span className="block text-sm font-semibold">{l.name}</span>
                      <span className="block text-xs text-ink/60">{l.category}{l.distance_km ? ` · ${l.distance_km} km` : ''}</span>
                    </span>
                  </span>
                  {l.drive_minutes ? (
                    <span className="whitespace-nowrap rounded-full bg-cream px-3 py-1 text-xs font-semibold">~{l.drive_minutes} min drive</span>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
          <p className="mt-3 text-xs text-ink/50">Drive times are approximate and depend on traffic.</p>
          {hasCoords ? (
            <a href={directions} target="_blank" rel="noopener" className="btn-outline mt-4 w-full">
              Open in Google Maps
            </a>
          ) : null}
        </div>
      </div>
    </section>
  );
}
