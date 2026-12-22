import assert from "node:assert/strict";
import test from "node:test";
import { buildMarketDataset } from "./marketDataset";
import { lastCompletedSessionDate, sessionDateFromUnix } from "./sessions";
import { barsFromChart } from "./yahoo";
import { COMPANIES } from "./companies";

test("a session stays unfinished until 4:20pm New York", () => {
  const during = new Date("2026-12-22T15:30:00Z");
  const after = new Date("2026-12-22T21:30:00Z");
  assert.equal(lastCompletedSessionDate(during), "2026-12-21");
  assert.equal(lastCompletedSessionDate(after), "2026-12-22");
  assert.equal(lastCompletedSessionDate(new Date("2026-12-20T18:00:00Z")), "2026-12-18");
});

test("yahoo bars use the New York session date and adjusted prices", () => {
  const bars = barsFromChart({
    chart: {
      result: [
        {
          timestamp: [Date.parse("2026-12-21T14:30:00Z") / 1000],
          indicators: {
            quote: [{ open: [100], high: [110], low: [90], close: [100], volume: [1000] }],
            adjclose: [{ adjclose: [50] }],
          },
        },
      ],
    },
  });
  assert.equal(sessionDateFromUnix(Date.parse("2026-12-21T14:30:00Z") / 1000), "2026-12-21");
  assert.equal(bars[0]?.close, 50);
  assert.equal(bars[0]?.open, 50);
  assert.equal(bars[0]?.high, 55);
  assert.equal(bars[0]?.low, 45);
});

test("market dataset drops an unfinished session and keeps a later listing", () => {
  const barsByTicker = new Map(
    COMPANIES.map((company) => {
      const start = company.ticker === "META" ? "2012-05-18" : "2007-01-03";
      const bars = [
        { date: start, open: 10, high: 11, low: 9, close: 10, volume: 1000 },
        { date: "2026-12-21", open: 20, high: 21, low: 19, close: 20, volume: 2000 },
        { date: "2026-12-22", open: 22, high: 23, low: 21, close: 22, volume: 3000 },
      ];
      return [company.ticker, bars] as const;
    }),
  );
  const dataset = buildMarketDataset(barsByTicker, "2026-12-21");
  assert.equal(dataset.kind, "market");
  assert.equal(dataset.calendar.length, 3);
  const meta = dataset.companies.find((company) => company.ticker === "META");
  assert.ok(meta);
  assert.equal(Number.isNaN(dataset.series[meta.index]?.close[0]), true);
  assert.equal(dataset.series[meta.index]?.close.at(-1), 20);
});
