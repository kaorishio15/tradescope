import { useMemo, useState } from "react";
import { formatAxisDate, formatCompact, formatPrice } from "../../format";
import type { StockChartPoint } from "../../types";
import { downColor, upColor } from "./chartTheme";

const WIDTH = 800;
const PAD = { left: 58, right: 12, top: 16, bottom: 28 };

export function CandleChart({
  points,
  showMa20,
  showMa50,
  height = 360,
}: {
  points: StockChartPoint[];
  showMa20: boolean;
  showMa50: boolean;
  height?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const layout = useMemo(() => layoutCandles(points, showMa20, showMa50, height), [height, points, showMa20, showMa50]);
  if (!points.length) return <p className="py-16 text-center text-sm text-muted">No prices in this range.</p>;
  const active = hover === null ? null : layout.candles[hover];

  return (
    <div className="relative w-full" style={{ height }}>
      <svg
        viewBox={`0 0 ${WIDTH} ${height}`}
        className="h-full w-full"
        role="img"
        aria-label="Open, high, low, and close"
        onMouseLeave={() => setHover(null)}
      >
        {layout.ticks.map((tick) => (
          <g key={tick.label}>
            <line x1={PAD.left} x2={WIDTH - PAD.right} y1={tick.y} y2={tick.y} stroke="#243044" />
            <text x={PAD.left - 8} y={tick.y + 4} textAnchor="end" fill="#8EA0B8" fontSize="11">
              {tick.label}
            </text>
          </g>
        ))}
        {layout.dates.map((item) => (
          <text key={item.label + item.x} x={item.x} y={height - 8} textAnchor="middle" fill="#8EA0B8" fontSize="11">
            {item.label}
          </text>
        ))}
        {showMa20 ? <polyline points={layout.ma20} fill="none" stroke={upColor} strokeWidth="1.5" /> : null}
        {showMa50 ? <polyline points={layout.ma50} fill="none" stroke="#F5C16C" strokeWidth="1.5" /> : null}
        {layout.candles.map((candle, index) => (
          <g key={candle.date} onMouseEnter={() => setHover(index)}>
            <rect x={candle.hitX} y={PAD.top} width={candle.hitW} height={height - PAD.top - PAD.bottom} fill="transparent" />
            <line x1={candle.x} x2={candle.x} y1={candle.highY} y2={candle.lowY} stroke={candle.color} />
            <rect x={candle.bodyX} y={candle.bodyY} width={candle.bodyW} height={candle.bodyH} fill={candle.color} />
          </g>
        ))}
      </svg>
      {active ? (
        <div
          className="pointer-events-none absolute z-10 w-44 rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-card"
          style={{ left: `min(${active.left}%, calc(100% - 11rem))`, top: 8 }}
        >
          <p className="text-muted">{active.date}</p>
          <dl className="mt-1 space-y-0.5">
            <Row label="Open" value={formatPrice(active.open)} />
            <Row label="High" value={formatPrice(active.high)} />
            <Row label="Low" value={formatPrice(active.low)} />
            <Row label="Close" value={formatPrice(active.close)} />
          </dl>
        </div>
      ) : null}
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="num text-ink">{value}</dd>
    </div>
  );
}

function layoutCandles(points: StockChartPoint[], showMa20: boolean, showMa50: boolean, height: number) {
  const prices = points.flatMap((point) => {
    const values = [point.low, point.high];
    if (showMa20 && point.ma20 !== null) values.push(point.ma20);
    if (showMa50 && point.ma50 !== null) values.push(point.ma50);
    return values;
  });
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  const span = max - min || 1;
  const innerH = height - PAD.top - PAD.bottom;
  const innerW = WIDTH - PAD.left - PAD.right;
  const yOf = (price: number) => PAD.top + ((max - price) / span) * innerH;
  const slot = innerW / Math.max(points.length, 1);

  const candles = points.map((point, index) => {
    const x = PAD.left + slot * index + slot / 2;
    const bodyW = Math.max(2, Math.min(12, slot * 0.62));
    const top = yOf(Math.max(point.open, point.close));
    const bottom = yOf(Math.min(point.open, point.close));
    return {
      date: point.date,
      open: point.open,
      high: point.high,
      low: point.low,
      close: point.close,
      x,
      highY: yOf(point.high),
      lowY: yOf(point.low),
      bodyX: x - bodyW / 2,
      bodyY: top,
      bodyW,
      bodyH: Math.max(1, bottom - top),
      hitX: PAD.left + slot * index,
      hitW: slot,
      color: point.close >= point.open ? upColor : downColor,
      left: (x / WIDTH) * 100,
    };
  });

  const line = (key: "ma20" | "ma50") =>
    points
      .map((point, index) => {
        const value = point[key];
        if (value === null) return null;
        const x = PAD.left + slot * index + slot / 2;
        return `${x.toFixed(1)},${yOf(value).toFixed(1)}`;
      })
      .filter((item): item is string => item !== null)
      .join(" ");

  const ticks = [max, min + span / 2, min].map((price) => ({
    y: yOf(price),
    label: price >= 1000 ? formatCompact(price) : price.toFixed(price >= 100 ? 0 : 2),
  }));

  const dateCount = Math.min(4, points.length);
  const dates = Array.from({ length: dateCount }, (_, index) => {
    const pointIndex = Math.round((index * (points.length - 1)) / Math.max(dateCount - 1, 1));
    const point = points[pointIndex];
    return {
      x: PAD.left + slot * pointIndex + slot / 2,
      label: point ? formatAxisDate(point.date) : "",
    };
  });

  return { candles, ma20: line("ma20"), ma50: line("ma50"), ticks, dates };
}
