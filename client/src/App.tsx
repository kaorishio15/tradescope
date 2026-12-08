import { lazy, Suspense } from "react";
import { Route, Routes } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell";
import { LoadingSkeleton } from "./components/ui/LoadingSkeleton";
import { MarketProvider } from "./context/MarketContext";

const LandingPage = lazy(() => import("./pages/LandingPage"));
const DashboardPage = lazy(() => import("./pages/DashboardPage"));
const MarketPage = lazy(() => import("./pages/MarketPage"));
const StocksPage = lazy(() => import("./pages/StocksPage"));
const StockDetailPage = lazy(() => import("./pages/StockDetailPage"));
const ComparePage = lazy(() => import("./pages/ComparePage"));
const SectorsPage = lazy(() => import("./pages/SectorsPage"));
const SectorDetailPage = lazy(() => import("./pages/SectorDetailPage"));
const AnalyticsPage = lazy(() => import("./pages/AnalyticsPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

export default function App() {
  return (
    <MarketProvider>
      <Suspense fallback={<div className="min-h-screen bg-canvas p-6"><LoadingSkeleton variant="page" /></div>}>
      <Routes>
        <Route index element={<LandingPage />} />
        <Route element={<AppShell />}>
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="market" element={<MarketPage />} />
          <Route path="stocks" element={<StocksPage />} />
          <Route path="stocks/:ticker" element={<StockDetailPage />} />
          <Route path="compare" element={<ComparePage />} />
          <Route path="sectors" element={<SectorsPage />} />
          <Route path="sectors/:slug" element={<SectorDetailPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
      </Suspense>
    </MarketProvider>
  );
}
