-- TradeScope analytical schema.
-- Applying this file drops and recreates the market tables below.

DROP TABLE IF EXISTS daily_metrics CASCADE;
DROP TABLE IF EXISTS stock_prices CASCADE;
DROP TABLE IF EXISTS companies CASCADE;
DROP TABLE IF EXISTS industries CASCADE;
DROP TABLE IF EXISTS sectors CASCADE;

CREATE TABLE sectors (
  sector_id SMALLINT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  sector_name TEXT NOT NULL UNIQUE
);

CREATE TABLE industries (
  industry_id SMALLINT PRIMARY KEY,
  sector_id SMALLINT NOT NULL REFERENCES sectors (sector_id),
  industry_name TEXT NOT NULL,
  UNIQUE (sector_id, industry_name)
);

CREATE TABLE companies (
  company_id INTEGER PRIMARY KEY,
  ticker TEXT NOT NULL UNIQUE,
  company_name TEXT NOT NULL,
  sector_id SMALLINT NOT NULL REFERENCES sectors (sector_id),
  industry_id SMALLINT NOT NULL REFERENCES industries (industry_id),
  market_cap NUMERIC(20, 2) NOT NULL CHECK (market_cap >= 0)
);

CREATE TABLE stock_prices (
  price_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  company_id INTEGER NOT NULL REFERENCES companies (company_id) ON DELETE CASCADE,
  trading_date DATE NOT NULL,
  open NUMERIC(16, 4) NOT NULL CHECK (open > 0),
  high NUMERIC(16, 4) NOT NULL CHECK (high > 0),
  low NUMERIC(16, 4) NOT NULL CHECK (low > 0),
  close NUMERIC(16, 4) NOT NULL CHECK (close > 0),
  adjusted_close NUMERIC(16, 4) NOT NULL CHECK (adjusted_close > 0),
  volume BIGINT NOT NULL CHECK (volume >= 0),
  UNIQUE (company_id, trading_date),
  CONSTRAINT prices_ohlc_chk CHECK (
    high >= low
    AND high >= open
    AND high >= close
    AND low <= open
    AND low <= close
  )
);

CREATE TABLE daily_metrics (
  company_id INTEGER NOT NULL REFERENCES companies (company_id) ON DELETE CASCADE,
  trading_date DATE NOT NULL,
  daily_return DOUBLE PRECISION,
  ma_20 DOUBLE PRECISION,
  ma_50 DOUBLE PRECISION,
  ma_200 DOUBLE PRECISION,
  rolling_vol_20 DOUBLE PRECISION,
  avg_volume_20 DOUBLE PRECISION,
  PRIMARY KEY (company_id, trading_date)
);

CREATE INDEX idx_prices_company_date ON stock_prices (company_id, trading_date DESC);
CREATE INDEX idx_prices_date_company ON stock_prices (trading_date, company_id);
CREATE INDEX idx_metrics_company_date ON daily_metrics (company_id, trading_date DESC);
CREATE INDEX idx_companies_sector ON companies (sector_id);
CREATE INDEX idx_companies_name ON companies (company_name);

COMMENT ON TABLE companies IS 'Public-company reference data: ticker, name, sector, industry, and sample market cap.';
COMMENT ON TABLE stock_prices IS 'Daily OHLCV bars. In the synthetic sample, adjusted_close equals close because the series is generated already split-adjusted.';
COMMENT ON TABLE daily_metrics IS 'Materialized rolling analytics aligned to stock_prices. Definitions match db/analytics.sql.';
COMMENT ON COLUMN daily_metrics.avg_volume_20 IS 'Mean volume of the prior 20 sessions, excluding the current session.';
COMMENT ON COLUMN daily_metrics.rolling_vol_20 IS 'Annualized sample standard deviation of the 20 daily returns ending on this session.';
