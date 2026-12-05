import { useId, useMemo, useRef, useState } from 'react';
import { formatNumber, parseAmount, useCurrency } from '../utils/currency.js';
import { trackEvent } from '../utils/tracking.js';

/**
 * Investment projection: capital appreciation + rental income over a holding period,
 * plus the deposit/instalment schedule for the chosen payment plan.
 * Projections are illustrative; the disclaimer says so.
 */
export default function RoiCalculator({
  price = 150000000,
  appreciation = 12,
  rentalYield = 6,
  paymentPlans = [],
  propertyTitle,
  onCta,
  compact = false,
}) {
  const id = useId();
  const { format, currency } = useCurrency();
  const [priceInput, setPriceInput] = useState(formatNumber(price));
  const [growth, setGrowth] = useState(appreciation || 10);
  const [yieldPct, setYieldPct] = useState(rentalYield || 0);
  const [years, setYears] = useState(5);
  const [planIndex, setPlanIndex] = useState(0);
  const tracked = useRef(false);

  const touch = () => {
    if (!tracked.current) {
      tracked.current = true;
      trackEvent('roi_calculator_used', { property_title: propertyTitle });
    }
  };

  const plan = paymentPlans[planIndex];
  const result = useMemo(() => {
    const base = parseAmount(priceInput) || price;
    const cost = plan?.total_price_ngn || base;
    const futureValue = base * Math.pow(1 + growth / 100, years);
    const capitalGain = futureValue - cost;
    const rental = base * (yieldPct / 100) * years;
    const totalReturn = capitalGain + rental;
    const roi = cost > 0 ? totalReturn / cost : 0;
    const annualised = cost > 0 && 1 + roi > 0 ? Math.pow(1 + roi, 1 / years) - 1 : 0;
    const deposit = plan ? Math.round((cost * (plan.deposit_pct || 0)) / 100) : cost;
    const monthly = plan && plan.duration_months > 0 ? Math.round((cost - deposit) / plan.duration_months) : 0;
    return { cost, futureValue, capitalGain, rental, totalReturn, roi, annualised, deposit, monthly };
  }, [priceInput, price, plan, growth, yieldPct, years]);

  const pct = (n) => `${(n * 100).toFixed(1)}%`;

  return (
    <div className={`rounded-2xl bg-ink text-white ${compact ? 'p-5' : 'p-6 sm:p-8'}`}>
      <div className="grid gap-8 lg:grid-cols-2">
        <form className="space-y-5" onSubmit={(e) => e.preventDefault()} onChange={touch}>
          <div>
            <label htmlFor={`${id}-price`} className="label !text-white/80">Property price (₦)</label>
            <input
              id={`${id}-price`}
              className="input !border-white/20 !bg-white/10 !text-white"
              inputMode="numeric"
              value={priceInput}
              onChange={(e) => setPriceInput(e.target.value)}
              onBlur={() => setPriceInput(formatNumber(parseAmount(priceInput) || price))}
            />
            {currency === 'USD' ? <p className="mt-1 text-xs text-white/60">≈ {format(parseAmount(priceInput) || price)}</p> : null}
          </div>

          {paymentPlans.length ? (
            <div>
              <label htmlFor={`${id}-plan`} className="label !text-white/80">Payment plan</label>
              <select id={`${id}-plan`} className="input !border-white/20 !bg-white/10 !text-white" value={planIndex}
                onChange={(e) => setPlanIndex(Number(e.target.value))}>
                {paymentPlans.map((pl, i) => (
                  <option key={pl.name + i} value={i} className="text-ink">
                    {pl.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <Slider id={`${id}-growth`} label="Projected annual appreciation" value={growth} min={0} max={30} step={0.5}
            suffix="%" onChange={setGrowth} />
          <Slider id={`${id}-yield`} label="Gross rental yield" value={yieldPct} min={0} max={15} step={0.5} suffix="%"
            onChange={setYieldPct} />
          <Slider id={`${id}-years`} label="Holding period" value={years} min={1} max={10} step={1} suffix=" yrs"
            onChange={setYears} />
        </form>

        <div className="flex flex-col" aria-live="polite">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-gold-light">Projected after {years} years</p>
          <p className="mt-2 font-serif text-4xl font-semibold text-gold">{format(result.futureValue, { compact: true })}</p>
          <p className="text-sm text-white/60">estimated property value</p>

          <dl className="mt-6 grid grid-cols-2 gap-4 text-sm">
            <Stat label="Capital gain" value={format(result.capitalGain, { compact: true })} />
            <Stat label="Rental income" value={format(result.rental, { compact: true })} />
            <Stat label="Total return" value={pct(result.roi)} highlight />
            <Stat label="Annualised" value={pct(result.annualised)} />
            {plan && plan.duration_months > 0 ? (
              <>
                <Stat label={`Deposit (${plan.deposit_pct}%)`} value={format(result.deposit, { compact: true })} />
                <Stat label={`Monthly × ${plan.duration_months}`} value={format(result.monthly, { compact: true })} />
              </>
            ) : null}
          </dl>

          {onCta ? (
            <button type="button" onClick={onCta} className="btn-gold mt-6">
              Lock in this price — book an inspection
            </button>
          ) : null}
          <p className="mt-4 text-[11px] leading-relaxed text-white/50">
            Illustrative projection only, based on the assumptions above. Property values and rents can fall as well as rise;
            past performance is not a guarantee of future returns.
          </p>
        </div>
      </div>
    </div>
  );
}

function Slider({ id, label, value, min, max, step, suffix, onChange }) {
  return (
    <div>
      <div className="mb-1 flex items-center justify-between">
        <label htmlFor={id} className="label !mb-0 !text-white/80">{label}</label>
        <span className="text-sm font-semibold text-gold">{value}{suffix}</span>
      </div>
      <input id={id} type="range" min={min} max={max} step={step} value={value}
        onChange={(e) => onChange(Number(e.target.value))} className="w-full accent-[#C8A45D]" />
    </div>
  );
}

function Stat({ label, value, highlight }) {
  return (
    <div className={`rounded-xl p-3 ${highlight ? 'bg-gold text-ink' : 'bg-white/5'}`}>
      <dt className={`text-xs ${highlight ? 'text-ink/70' : 'text-white/60'}`}>{label}</dt>
      <dd className="mt-0.5 text-lg font-semibold">{value}</dd>
    </div>
  );
}
