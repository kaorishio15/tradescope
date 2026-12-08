-- @@query moving-average
-- @@title Moving Average Analysis
-- @@summary 20-day, 50-day, and 200-day simple moving averages of adjusted close. Each average stays null until the window is full, including sessions before the selected range.
-- @@technique Window functions

WITH calc AS (
  SELECT
    p.trading_date,
    p.adjusted_close AS close,
    CASE
      WHEN COUNT(*) OVER w20 = 20 THEN AVG(p.adjusted_close) OVER w20
    END AS ma_20,
    CASE
      WHEN COUNT(*) OVER w50 = 50 THEN AVG(p.adjusted_close) OVER w50
    END AS ma_50,
    CASE
      WHEN COUNT(*) OVER w200 = 200 THEN AVG(p.adjusted_close) OVER w200
    END AS ma_200
  FROM stock_prices AS p
  JOIN companies AS c ON c.company_id = p.company_id
  WHERE c.ticker = $1
  WINDOW
    w20 AS (ORDER BY p.trading_date ROWS BETWEEN 19 PRECEDING AND CURRENT ROW),
    w50 AS (ORDER BY p.trading_date ROWS BETWEEN 49 PRECEDING AND CURRENT ROW),
    w200 AS (ORDER BY p.trading_date ROWS BETWEEN 199 PRECEDING AND CURRENT ROW)
)
SELECT trading_date, close, ma_20, ma_50, ma_200
FROM calc
WHERE trading_date BETWEEN $2::date AND $3::date
ORDER BY trading_date DESC
LIMIT 12;

-- @@query volatility
-- @@title Volatility Analysis
-- @@summary Rolling annualized volatility from the sample standard deviation of daily adjusted-close returns, scaled by the square root of 252.
-- @@technique Window functions

WITH returns AS (
  SELECT
    p.trading_date,
    p.adjusted_close / LAG(p.adjusted_close) OVER (ORDER BY p.trading_date) - 1 AS daily_return
  FROM stock_prices AS p
  JOIN companies AS c ON c.company_id = p.company_id
  WHERE c.ticker = $1
),
rolled AS (
  SELECT
    trading_date,
    daily_return,
    CASE
      WHEN COUNT(daily_return) OVER w = 20
      THEN STDDEV_SAMP(daily_return) OVER w * SQRT(252)
    END AS rolling_vol_20
  FROM returns
  WINDOW w AS (ORDER BY trading_date ROWS BETWEEN 19 PRECEDING AND CURRENT ROW)
)
SELECT trading_date, daily_return, rolling_vol_20
FROM rolled
WHERE trading_date BETWEEN $2::date AND $3::date
ORDER BY trading_date DESC
LIMIT 12;

-- @@query volume-anomalies
-- @@title Trading Volume Anomalies
-- @@summary Flags a session when volume exceeds the prior 20-session average, excluding the current day, multiplied by a threshold.
-- @@technique Window functions

WITH baselines AS (
  SELECT
    p.trading_date,
    p.volume,
    CASE
      WHEN COUNT(p.volume) OVER w = 20 THEN AVG(p.volume) OVER w
    END AS avg_volume_20
  FROM stock_prices AS p
  JOIN companies AS c ON c.company_id = p.company_id
  WHERE c.ticker = $1
  WINDOW w AS (ORDER BY p.trading_date ROWS BETWEEN 20 PRECEDING AND 1 PRECEDING)
)
SELECT
  trading_date,
  volume,
  avg_volume_20,
  avg_volume_20 IS NOT NULL AND volume > avg_volume_20 * $4 AS anomaly
FROM baselines
WHERE trading_date BETWEEN $2::date AND $3::date
ORDER BY trading_date DESC
LIMIT 12;

-- @@query sector-performance
-- @@title Sector Performance
-- @@summary Compounds the equal-weight daily return of each sector and annualizes the volatility of that same daily series.
-- @@technique CTEs and aggregates

WITH sliced AS (
  SELECT
    s.slug,
    s.sector_name,
    c.company_id,
    p.trading_date,
    p.adjusted_close / LAG(p.adjusted_close) OVER (
      PARTITION BY c.company_id
      ORDER BY p.trading_date
    ) - 1 AS daily_return
  FROM stock_prices AS p
  JOIN companies AS c ON c.company_id = p.company_id
  JOIN sectors AS s ON s.sector_id = c.sector_id
  WHERE p.trading_date BETWEEN $1::date AND $2::date
),
daily AS (
  SELECT
    slug,
    sector_name,
    trading_date,
    AVG(daily_return) AS ew_return
  FROM sliced
  WHERE daily_return IS NOT NULL
  GROUP BY slug, sector_name, trading_date
)
SELECT
  slug,
  sector_name,
  EXP(SUM(LN(1 + ew_return))) - 1 AS average_return,
  STDDEV_SAMP(ew_return) * SQRT(252) AS volatility
FROM daily
GROUP BY slug, sector_name
ORDER BY average_return DESC;

-- @@query rankings
-- @@title Top Performing Stocks
-- @@summary Ranks companies on total return, annualized volatility, average volume, or maximum drawdown over the selected sessions.
-- @@technique Window functions and aggregates

WITH sliced AS (
  SELECT
    c.company_id,
    c.ticker,
    c.company_name,
    s.sector_name,
    p.trading_date,
    p.adjusted_close,
    p.volume,
    p.adjusted_close / LAG(p.adjusted_close) OVER (
      PARTITION BY c.company_id
      ORDER BY p.trading_date
    ) - 1 AS daily_return
  FROM stock_prices AS p
  JOIN companies AS c ON c.company_id = p.company_id
  JOIN sectors AS s ON s.sector_id = c.sector_id
  WHERE p.trading_date BETWEEN $1::date AND $2::date
    AND ($3::text IS NULL OR s.slug = $3)
),
stats AS (
  SELECT
    company_id,
    ticker,
    company_name,
    sector_name,
    (ARRAY_AGG(adjusted_close ORDER BY trading_date ASC))[1] AS first_close,
    (ARRAY_AGG(adjusted_close ORDER BY trading_date DESC))[1] AS last_close,
    STDDEV_SAMP(daily_return) * SQRT(252) AS volatility,
    AVG(volume) AS average_volume
  FROM sliced
  GROUP BY company_id, ticker, company_name, sector_name
),
peaks AS (
  SELECT
    company_id,
    adjusted_close / NULLIF(
      MAX(adjusted_close) OVER (
        PARTITION BY company_id
        ORDER BY trading_date
        ROWS UNBOUNDED PRECEDING
      ),
      0
    ) - 1 AS drawdown
  FROM sliced
),
drawdowns AS (
  SELECT company_id, MIN(drawdown) AS max_drawdown
  FROM peaks
  GROUP BY company_id
)
SELECT
  stats.ticker,
  stats.company_name,
  stats.sector_name,
  stats.last_close / NULLIF(stats.first_close, 0) - 1 AS period_return,
  stats.volatility,
  stats.average_volume,
  drawdowns.max_drawdown,
  stats.last_close
FROM stats
JOIN drawdowns ON drawdowns.company_id = stats.company_id
ORDER BY period_return DESC
LIMIT $4;

-- @@query price-page
-- @@title Paginated Price Read
-- @@summary Returns one page of OHLCV rows. Sort columns and direction come from an allow-list, never from raw user text.
-- @@technique Parameterized pagination

SELECT
  p.trading_date,
  c.ticker,
  c.company_name,
  s.sector_name,
  p.open,
  p.high,
  p.low,
  p.close,
  p.volume
FROM stock_prices AS p
JOIN companies AS c ON c.company_id = p.company_id
JOIN sectors AS s ON s.sector_id = c.sector_id
WHERE ($1::date IS NULL OR p.trading_date >= $1)
  AND ($2::date IS NULL OR p.trading_date <= $2)
  AND ($3::text IS NULL OR c.ticker = $3)
  AND ($4::text IS NULL OR s.slug = $4)
  AND (
    $5::text IS NULL
    OR c.ticker ILIKE $5 ESCAPE '\'
    OR c.company_name ILIKE $5 ESCAPE '\'
  )
ORDER BY p.trading_date DESC, c.ticker ASC
LIMIT $6 OFFSET $7;
