import { Link } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";

export default function NotFoundPage() {
  usePageTitle("Not found");
  return (
    <div className="card px-6 py-16 text-center">
      <h1 className="text-xl font-semibold">Page not found</h1>
      <p className="mt-2 text-sm text-muted">That route is not part of TradeScope.</p>
      <Link to="/dashboard" className="btn mt-4">
        Back to dashboard
      </Link>
    </div>
  );
}
