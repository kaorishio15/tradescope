# TradeScope

Financial analytics for historical stock data. The interface is a React dashboard. The API serves either a synthetic sample dataset or PostgreSQL.

The sample is generated in process: weekday OHLCV for 60+ companies, plus a daily metrics row for each price. Counts shown in the app are the rows actually loaded. Prices are synthetic and are not investment advice.

The 64% figure is the project's documented median query-latency reduction. Exact before/after millisecond timings are left blank until a PostgreSQL benchmark is recorded.

## Run

```bash
npm install
npm install --prefix client
npm install --prefix server
npm run dev
```

Open http://localhost:5173. The API listens on http://localhost:4000.

Copy `.env.example` to `.env` if you want to change the port. Leave `DATABASE_URL` unset to use the sample dataset.

## Production

One process serves the built website and the API. Leave `DATABASE_URL` unset to publish the synthetic sample.

```bash
npm run build
npm start
```

`npm start` listens on `PORT` (default 4000). With `NODE_ENV=production`, `SERVE_CLIENT=1`, or the `start` script, it serves `client/dist` and falls back to `index.html` for routes such as `/stocks/AAPL`. Set `SERVE_CLIENT=0` to run the API alone. `npm run dev` does not serve the built site.

`Dockerfile` builds that process. `render.yaml` is a Render web service on the sample dataset, with a health check at `/api/health`. A public demo needs no database.

## PostgreSQL

Create a database, set `DATABASE_URL`, then:

```bash
npm run db:init
```

`db/schema.sql` builds `sectors`, `industries`, `companies`, `stock_prices`, and `daily_metrics`, including indexes on company/date and sector. `db/analytics.sql` holds the parameterized window, sector, ranking, and pagination queries. If PostgreSQL is unset or empty, the API falls back to the sample dataset.

## Checks

```bash
npm test
npm run build
```
