# TradeScope

Financial analytics for historical stock data. The interface is a React dashboard. The API serves delayed daily market prices, a synthetic sample dataset, or PostgreSQL.

With `DATABASE_URL` unset, the server downloads completed daily bars from Yahoo Finance for the companies in the project, caches them in `data/market-cache`, and serves them in memory. Prices are adjusted for splits and dividends. The latest bar is the last completed session: a session is added after 4:20 p.m. New York time, and the running server checks for a new session every 30 minutes. Weekends and market holidays leave the previous session in place. Market caps in the company list are reference figures, not live quotes. These prices are not investment advice.

Set `MARKET_DATA=sample` to serve the synthetic sample instead. That sample is generated in process: weekday OHLCV for 60+ companies, plus a daily metrics row for each price. If the market download fails, the API falls back to the sample. Counts shown in the app are the rows actually loaded.

A latency percentage is shown only after a PostgreSQL benchmark records median before-and-after milliseconds. Until then, the analytics page describes the indexes, parameterized windows, and pagination, and it leaves the percentage blank.

## Run

```bash
npm install
npm install --prefix client
npm install --prefix server
npm run dev
```

Open http://localhost:5173. The API listens on http://localhost:4000. The first start downloads the daily history, which can take about a minute. Later starts reuse the cache and fetch only the missing sessions.

Copy `.env.example` to `.env` if you want to change the port or force the synthetic sample. Leave `DATABASE_URL` unset to use the downloaded market prices.

## Production

One process serves the built website and the API. Leave `DATABASE_URL` unset to publish the delayed daily prices.

```bash
npm run build
npm start
```

`npm start` listens on `PORT` (default 4000). With `NODE_ENV=production`, `SERVE_CLIENT=1`, or the `start` script, it serves `client/dist` and falls back to `index.html` for routes such as `/stocks/AAPL`. Set `SERVE_CLIENT=0` to run the API alone. `npm run dev` does not serve the built site.

`Dockerfile` builds that process. `render.yaml` is a Render web service with a health check at `/api/health`. A public demo needs no database. The host has to be able to reach Yahoo Finance on startup, and the process has to stay up for the after-close refresh. Set `MARKET_DATA=sample` if the host should publish the synthetic sample instead.

## PostgreSQL

Create a database, set `DATABASE_URL`, then:

```bash
npm run db:init
```

`db:init` downloads the same delayed daily prices and loads them into PostgreSQL. Set `MARKET_DATA=sample` before seeding to load the synthetic sample. `db/schema.sql` builds `sectors`, `industries`, `companies`, `stock_prices`, and `daily_metrics`, including indexes on company/date and sector. `db/analytics.sql` holds the parameterized window, sector, ranking, and pagination queries. If PostgreSQL is unset or empty, the API falls back to the in-memory market prices, or to the sample if that download fails.

The in-memory server refreshes after the close. A PostgreSQL database keeps the rows from the last `db:init` until you seed it again.

## Checks

```bash
npm test
npm run build
```
