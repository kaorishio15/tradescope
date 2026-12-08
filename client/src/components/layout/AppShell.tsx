import { Suspense, useState } from "react";
import { Outlet } from "react-router-dom";
import { useMarket } from "../../context/MarketContext";
import { LoadingSkeleton } from "../ui/LoadingSkeleton";
import { Logo } from "./Logo";
import { Sidebar } from "./Sidebar";
import { TickerBar } from "./TickerBar";

export function AppShell() {
  const [open, setOpen] = useState(false);
  const { meta } = useMarket();
  return (
    <div className="min-h-screen bg-canvas">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <Sidebar open={open} onNavigate={() => setOpen(false)} />
      {open ? (
        <button
          type="button"
          className="fixed inset-0 z-30 bg-black/60 lg:hidden"
          aria-label="Close menu"
          onClick={() => setOpen(false)}
        />
      ) : null}
      <div className="min-w-0 lg:pl-60">
        <div className="sticky top-0 z-20">
          <header className="flex items-center gap-3 border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur lg:hidden">
            <button type="button" className="btn" onClick={() => setOpen(true)}>
              Menu
            </button>
            <Logo />
          </header>
          <TickerBar />
        </div>
        <main id="main" className="mx-auto w-full max-w-[1440px] px-3 py-4 sm:px-4 lg:px-5">
          <Suspense fallback={<LoadingSkeleton variant="page" />}>
            <Outlet />
          </Suspense>
        </main>
        <footer className="mx-auto w-full max-w-[1440px] px-3 pb-6 sm:px-4 lg:px-5">
          <p className="text-xs leading-5 text-muted">
            {meta?.disclaimer ?? "Prices in the sample dataset are synthetic and are not investment advice."}
          </p>
        </footer>
      </div>
    </div>
  );
}
