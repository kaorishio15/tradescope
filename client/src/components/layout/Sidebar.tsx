import { NavLink } from "react-router-dom";
import { useMarket } from "../../context/MarketContext";
import { Logo } from "./Logo";

const NAV = [
  { to: "/dashboard", label: "Dashboard" },
  { to: "/market", label: "Market Overview" },
  { to: "/stocks", label: "Stocks" },
  { to: "/compare", label: "Compare" },
  { to: "/sectors", label: "Sectors" },
  { to: "/analytics", label: "Analytics" },
];

export function Sidebar({ open, onNavigate }: { open: boolean; onNavigate: () => void }) {
  const { meta } = useMarket();
  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 flex w-60 flex-col border-r border-line bg-surface transition-transform ${
        open ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
      }`}
    >
      <div className="flex h-16 items-center px-5">
        <Logo />
      </div>
      <nav className="flex flex-1 flex-col gap-1 px-3" aria-label="Primary">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            onClick={onNavigate}
            className={({ isActive }) =>
              `rounded-lg px-3 py-2 text-sm transition-colors ${
                isActive ? "bg-accent/15 font-medium text-accent" : "text-muted hover:bg-white/5 hover:text-ink"
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="border-t border-line px-5 py-4">
        <p className="text-xs font-medium text-ink">{meta?.sourceLabel ?? "Loading dataset"}</p>
        <p className="mt-1 text-xs leading-5 text-muted">
          {meta ? `Through ${meta.endDate}` : "Connecting"}
          <span className="block">Not investment advice</span>
        </p>
      </div>
    </aside>
  );
}
