import { Link } from "react-router-dom";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5 rounded-md">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
        <rect width="32" height="32" rx="7" fill="#152033" />
        <path d="M8 23h16M8 17h16M8 11h16" stroke="#2C415C" strokeWidth="1" />
        <path d="M11 9v14M17 9v14M23 9v14" stroke="#2C415C" strokeWidth="1" />
        <path
          d="M7 21.5 12.2 16.8 16.8 18.4 25 10"
          fill="none"
          stroke="#7CBAFF"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="25" cy="10" r="1.5" fill="#3DDC97" />
      </svg>
      {compact ? null : <span className="text-[15px] font-semibold tracking-tight text-ink">TradeScope</span>}
    </Link>
  );
}
