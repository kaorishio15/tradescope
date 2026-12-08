import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useMarket } from "../../context/MarketContext";
import { formatPercent, formatPrice, toneClass } from "../../format";

export function TickerBar() {
  const { companies } = useMarket();
  const items = useMemo(() => {
    if (!companies?.length) return [];
    return [...companies].sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent)).slice(0, 18);
  }, [companies]);
  const loop = items.length ? [...items, ...items] : [];

  return (
    <div className="flex h-9 items-center border-b border-line bg-surface/90 backdrop-blur">
      <p className="shrink-0 border-r border-line px-3 text-[10px] font-medium uppercase tracking-[0.14em] text-muted">
        Session
      </p>
      {loop.length === 0 ? (
        <p className="px-3 text-xs text-muted">Loading the session tape</p>
      ) : (
        <div className="ticker-mask min-w-0 flex-1 overflow-hidden">
          <ul className="ticker-track flex w-max" aria-label="Largest session moves">
            {loop.map((company, index) => (
              <li key={`${company.ticker}-${index}`} className="border-r border-line/70" aria-hidden={index >= items.length}>
                <Link to={`/stocks/${company.ticker}`} className="flex items-baseline gap-2 px-3 py-2 text-xs hover:bg-white/5">
                  <span className="font-medium text-ink">{company.ticker}</span>
                  <span className="num text-muted">{formatPrice(company.lastPrice)}</span>
                  <span className={`num ${toneClass(company.changePercent)}`}>{formatPercent(company.changePercent)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
