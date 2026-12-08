import assert from "node:assert/strict";
import test from "node:test";
import { fillPriorAverage, fillRollingVolatility, fillSma, maxDrawdown, sampleStdev, totalReturn } from "./math";

test("simple moving average stays empty until the window is full", () => {
  const src = Float64Array.from([1, 2, 3, 4, 5]);
  const dest = new Float64Array(src.length);
  fillSma(src, dest, 3);
  assert.equal(Number.isNaN(dest[1]), true);
  assert.equal(dest[2], 2);
  assert.equal(dest[4], 4);
});

test("prior volume average excludes the current session", () => {
  const src = Float64Array.from([10, 20, 30, 40, 500]);
  const dest = new Float64Array(src.length);
  fillPriorAverage(src, dest, 3);
  assert.equal(Number.isNaN(dest[2]), true);
  assert.equal(dest[3], 20);
  assert.equal(dest[4], 30);
});

test("rolling volatility matches a hand-computed sample deviation", () => {
  const returns = Float64Array.from([Number.NaN, 0.01, -0.02, 0.03, 0.0]);
  const dest = new Float64Array(returns.length);
  fillRollingVolatility(returns, dest, 3);
  const expected = (sampleStdev(returns, 1, 3) ?? 0) * Math.sqrt(252);
  assert.equal(Number.isNaN(dest[2]), true);
  assert.ok(dest[3] !== undefined && Math.abs(dest[3] - expected) < 1e-12);
});

test("drawdown and total return use close levels", () => {
  const closes = Float64Array.from([100, 120, 90, 110]);
  assert.ok(Math.abs((totalReturn(closes, 0, 3) ?? 0) - 0.1) < 1e-12);
  assert.ok(Math.abs((maxDrawdown(closes, 0, 3) ?? 0) - (90 / 120 - 1)) < 1e-12);
});
