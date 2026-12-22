import { Link } from "react-router-dom";
import { Logo } from "../components/layout/Logo";
import { useMarket } from "../context/MarketContext";
import { formatCompact, formatInteger, formatPercent, toneClass } from "../format";
import { usePageTitle } from "../hooks/usePageTitle";

const FEATURES = [
  {
    title: "Price first",
    body: "The workspace opens on the chart, the session tape, and a short list of movers. Moving averages and volume sit on the same name.",
  },
  {
    title: "One comparison scale",
    body: "Put several companies on a base of 100 and read return, volatility, and drawdown without leaving the page.",
  },
  {
    title: "Deeper work stays tucked away",
    body: "Sector aggregates, volume alerts, and the SQL that computes them live in their own views, not on top of the price.",
  },
];

export default function LandingPage() {
  usePageTitle("Home");
  const { meta, companies } = useMarket();
  const movers = [...(companies ?? [])].sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent)).slice(0, 4);

  return (
    <div className="min-h-screen bg-canvas text-ink">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-6 py-5">
        <Logo />
        <nav className="flex items-center gap-2" aria-label="Marketing">
          <Link to="/dashboard" className="btn btn-primary">Open workspace</Link>
        </nav>
      </header>
      <main>
        <section className="mx-auto grid max-w-6xl gap-10 px-6 pb-8 pt-8 lg:grid-cols-[1.2fr_0.8fr] lg:pt-16">
          <div>
            <p className="eyebrow">Historical market workspace</p>
            <h1 className="mt-4 max-w-xl text-4xl font-semibold tracking-tight sm:text-6xl sm:leading-[1.05]">
              Read the tape. Leave the rest in a tab.
            </h1>
            <p className="mt-5 max-w-lg text-base leading-7 text-muted">
              TradeScope is a dense analytics desk for historical prices, sector moves, and the queries behind them. {meta?.disclaimer ?? "Prices are delayed or synthetic, and they are not investment advice."}
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/dashboard" className="btn btn-primary h-11 px-4">Enter the workspace</Link>
              <Link to="/analytics" className="btn h-11 px-4">See the SQL</Link>
            </div>
          </div>
          <aside className="card p-4">
            <p className="eyebrow">Largest session moves</p>
            <ul className="mt-3 divide-y divide-line">
              {movers.length === 0 ? <li className="py-6 text-sm text-muted">Loading the sample tape…</li> : null}
              {movers.map((company) => (
                <li key={company.ticker}>
                  <Link to={`/stocks/${company.ticker}`} className="flex items-center justify-between gap-3 py-3">
                    <span>
                      <span className="num text-xs text-accent">{company.ticker}</span>
                      <span className="mt-0.5 block text-sm">{company.companyName}</span>
                    </span>
                    <span className={`num text-sm ${toneClass(company.changePercent)}`}>{formatPercent(company.changePercent)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        </section>
        <section className="mx-auto grid max-w-6xl gap-3 px-6 sm:grid-cols-3">
          <Proof label="Companies" value={meta ? formatInteger(meta.counts.companies) : "—"} />
          <Proof label="Price rows" value={meta ? formatCompact(meta.counts.priceRecords) : "—"} />
          <Proof label="Sectors" value={meta ? formatInteger(meta.counts.sectors) : "—"} />
        </section>
        <section className="mx-auto grid max-w-6xl gap-3 px-6 py-12 md:grid-cols-3">
          {FEATURES.map((feature) => (
            <article key={feature.title} className="card p-5">
              <h2 className="text-base font-semibold">{feature.title}</h2>
              <p className="mt-2 text-sm leading-6 text-muted">{feature.body}</p>
            </article>
          ))}
        </section>
      </main>
      <footer className="mx-auto max-w-6xl px-6 pb-10">
        <p className="text-xs leading-5 text-muted">
          {meta?.disclaimer ?? "Prices in the sample dataset are synthetic and are not investment advice."}
        </p>
      </footer>
    </div>
  );
}

function Proof({ label, value }: { label: string; value: string }) {
  return (
    <article className="card px-4 py-3">
      <p className="eyebrow">{label}</p>
      <p className="mt-2 text-2xl font-semibold num">{value}</p>
    </article>
  );
}
