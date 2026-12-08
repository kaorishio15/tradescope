import { CartesianGrid, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis, ZAxis } from "recharts";
import { formatPercent } from "../../format";
import { axisTick } from "./chartTheme";
import type { RankingRow } from "../../types";

export function RiskReturnChart({ rows, height = 320 }: { rows: RankingRow[]; height?: number }) {
  const data = rows.map((row) => ({
    ticker: row.ticker,
    volatility: (row.volatility ?? 0) * 100,
    periodReturn: (row.periodReturn ?? 0) * 100,
  }));
  return (
    <div style={{ height }} className="w-full" role="img" aria-label="Risk and return scatter plot">
      <ResponsiveContainer width="100%" height="100%">
        <ScatterChart margin={{ top: 12, right: 12, left: 0, bottom: 8 }}>
          <CartesianGrid stroke="#243044" />
          <XAxis
            dataKey="volatility"
            name="Volatility"
            tick={axisTick}
            tickFormatter={(value: number) => `${value.toFixed(0)}%`}
            tickLine={false}
            axisLine={false}
            label={{ value: "Annualized volatility", position: "bottom", offset: 0, fill: "#5C6B7C", fontSize: 11 }}
          />
          <YAxis
            dataKey="periodReturn"
            name="Return"
            tick={axisTick}
            tickFormatter={(value: number) => `${value.toFixed(0)}%`}
            tickLine={false}
            axisLine={false}
            width={56}
          />
          <ZAxis range={[70, 70]} />
          <Tooltip
            cursor={{ strokeDasharray: "3 3" }}
            content={({ active, payload }) => {
              const point = payload?.[0]?.payload as { ticker?: string; volatility?: number; periodReturn?: number } | undefined;
              if (!active || !point) return null;
              return (
                <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-card">
                  <p className="font-medium text-ink">{point.ticker}</p>
                  <p className="mt-1 text-muted">Return {formatPercent((point.periodReturn ?? 0) / 100)}</p>
                  <p className="text-muted">Volatility {formatPercent((point.volatility ?? 0) / 100)}</p>
                </div>
              );
            }}
          />
          <Scatter data={data} fill="#7CBAFF" isAnimationActive={false} />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  );
}
