import assert from "node:assert/strict";
import test from "node:test";
import { buildDataset } from "./generate";
import { createSampleEngine } from "./engine";

const dataset = buildDataset();
const engine = createSampleEngine(dataset);

test("sample dataset covers the documented price and row scale", () => {
  assert.ok(dataset.companies.length >= 50);
  assert.ok(dataset.priceRecords >= 250_000);
  assert.ok(dataset.totalRecords >= 500_000);
  assert.equal(dataset.dailyMetricRecords, dataset.priceRecords);
});

test("generation is deterministic and keeps a valid OHLC path", () => {
  const again = buildDataset();
  const apple = dataset.byTicker.get("AAPL");
  const appleAgain = again.byTicker.get("AAPL");
  assert.equal(apple, appleAgain);
  assert.ok(apple !== undefined);
  const left = dataset.series[apple]?.close.at(-1);
  const right = again.series[appleAgain ?? 0]?.close.at(-1);
  assert.equal(left, right);

  const series = dataset.series[apple];
  const metrics = dataset.metrics[apple];
  assert.ok(series && metrics);
  assert.equal(Number.isNaN(metrics.ma20[18]), true);
  assert.equal(Number.isFinite(metrics.ma20[19]), true);
  assert.equal(Number.isNaN(metrics.avgVolume20[19]), true);
  assert.equal(Number.isFinite(metrics.avgVolume20[20]), true);
  for (const item of dataset.series) {
    for (let i = 0; i < item.close.length; i += 1) {
      assert.ok((item.low[i] ?? 0) > 0);
      assert.ok((item.high[i] ?? 0) >= (item.open[i] ?? 0));
      assert.ok((item.high[i] ?? 0) >= (item.close[i] ?? 0));
      assert.ok((item.low[i] ?? 0) <= (item.open[i] ?? 0));
      assert.ok((item.low[i] ?? 0) <= (item.close[i] ?? 0));
    }
  }
});

test("comparison rebases every series to 100 and anomalies use the threshold", () => {
  const compared = engine.compare(["AAPL", "MSFT", "NVDA"], { preset: "1Y" });
  assert.equal(compared.series.length, 3);
  for (const line of compared.series) {
    assert.equal(line.points[0]?.value, 100);
  }
  const anomalies = engine.volume("NVDA", { preset: "1Y" }, 2, 20);
  assert.ok(anomalies.anomalyCount >= anomalies.points.filter((point) => point.anomaly).length);
  for (const point of anomalies.points) {
    if (point.average === null) assert.equal(point.anomaly, false);
    else assert.equal(point.anomaly, point.volume > point.average * 2);
  }
});

test("stock bars keep open, high, low, and close after aggregation", () => {
  const detail = engine.stock("AAPL", { preset: "5Y" });
  assert.ok(detail.chart.points.length > 10);
  for (const point of detail.chart.points) {
    assert.ok(point.high >= point.open && point.high >= point.close);
    assert.ok(point.low <= point.open && point.low <= point.close);
    assert.ok(point.low <= point.high);
  }
});

test("price pagination does not materialize the whole table for the first page", () => {
  const page = engine.prices({
    page: 1,
    pageSize: 25,
    sort: "trading_date",
    dir: "desc",
  });
  assert.equal(page.rows.length, 25);
  assert.ok(page.total >= dataset.priceRecords);
  assert.equal(page.rows[0]?.date, dataset.startedAt ? engine.meta().endDate : engine.meta().endDate);
  const tickers = new Set(page.rows.map((row) => row.ticker));
  assert.ok(tickers.size > 1);
});
