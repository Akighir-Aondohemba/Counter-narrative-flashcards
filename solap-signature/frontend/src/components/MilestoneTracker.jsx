import { getMilestones, useApiData, useInitialData } from '../utils/api.js';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const formatDate = (iso) => {
  if (!iso) return '';
  const [y, m, d] = String(iso).slice(0, 10).split('-').map(Number);
  return `${d} ${MONTHS[m - 1]} ${y}`;
};

/** Dated construction progress with site photos — proof for remote buyers. */
export default function MilestoneTracker({ propertyId, status }) {
  const initial = useInitialData();
  const seeded = initial.milestones?.filter((m) => m.property_id === propertyId);
  const { data, loading, error } = useApiData(
    (signal) => getMilestones(propertyId, signal),
    [propertyId],
    seeded?.length ? { data: [...seeded].sort((a, b) => b.milestone_date.localeCompare(a.milestone_date)) } : undefined
  );

  const milestones = data?.data || [];
  const progress = milestones.length ? Math.max(...milestones.map((m) => m.progress_pct)) : status === 'ready' ? 100 : 0;

  return (
    <section aria-labelledby="progress-heading" className="rounded-2xl bg-white p-6 shadow-card sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="eyebrow">Live construction tracker</p>
          <h2 id="progress-heading" className="mt-1 font-serif text-2xl font-semibold">Construction progress</h2>
        </div>
        {milestones[0] ? <p className="text-sm text-ink/60">Last update: {formatDate(milestones[0].milestone_date)}</p> : null}
      </div>

      <div className="mt-5">
        <div className="mb-1 flex justify-between text-sm font-medium">
          <span>Overall completion</span>
          <span>{progress}%</span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-cream-dark" role="progressbar" aria-valuenow={progress} aria-valuemin={0}
          aria-valuemax={100} aria-label="Overall construction completion">
          <div className="h-full rounded-full bg-gradient-to-r from-gold-dark to-gold transition-all" style={{ width: `${progress}%` }} />
        </div>
      </div>

      {loading && !milestones.length ? <p className="mt-6 text-sm text-ink/60">Loading updates…</p> : null}
      {error && !milestones.length ? <p className="mt-6 text-sm text-ink/60">Updates are temporarily unavailable.</p> : null}
      {!loading && !error && !milestones.length ? (
        <p className="mt-6 text-sm text-ink/70">
          {status === 'ready'
            ? 'This development is complete and ready for inspection.'
            : 'Dated site photos will be published here at every construction stage.'}
        </p>
      ) : null}

      {milestones.length ? (
        <ol className="relative mt-8 space-y-8 border-l-2 border-gold/40 pl-6">
          {milestones.map((m) => (
            <li key={m.id} className="relative">
              <span className="absolute -left-[33px] top-1 h-4 w-4 rounded-full border-4 border-white bg-gold shadow" aria-hidden="true" />
              <div className="grid gap-4 sm:grid-cols-[1fr_160px]">
                <div>
                  <time dateTime={m.milestone_date} className="text-xs font-semibold uppercase tracking-wider text-gold-dark">
                    {formatDate(m.milestone_date)} · {m.progress_pct}%
                  </time>
                  <h3 className="mt-1 font-semibold">{m.title}</h3>
                  {m.description ? <p className="mt-1 text-sm text-ink/70">{m.description}</p> : null}
                </div>
                {m.image_url ? (
                  <a href={m.image_url} target="_blank" rel="noopener" className="block overflow-hidden rounded-lg">
                    <img src={m.image_url} alt={`Site photo: ${m.title}, ${formatDate(m.milestone_date)}`} loading="lazy"
                      width="320" height="213" className="aspect-[3/2] w-full object-cover" />
                  </a>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      ) : null}
    </section>
  );
}
