# proxy-analytics demo shop

A small shop built with Vite and React, made to show
[proxy-analytics](https://www.npmjs.com/package/proxy-analytics) at work. Its
API sends full product records (SEO data, warehouse codes, supplier details,
translations, every review), like many real APIs do, and the pages read a
fraction of them. The SDK records which fields are actually read and sends the
counts (never values) to the proxy-analytics dashboard. There, you can turn off
fields nothing reads, and the edge proxy in front of the API stops sending them.
The shop keeps working, and the footer shows how much API data each visit
moved.

The SDK setup is one file, [`src/analytics.ts`](src/analytics.ts), imported
before anything else in [`src/main.tsx`](src/main.tsx). The rest is an
ordinary React app with plain `fetch`.

## Run it

```sh
cp .env.example .env.local
pnpm install
pnpm dev
```

| Variable | |
| --- | --- |
| `VITE_API_URL` | the shop's API (behind the edge proxy in production) |
| `VITE_PA_KEY` | the dashboard key usage is sent with (`pa_pub_…`, public by design: it can only send counts) |
| `VITE_DASHBOARD_URL` | the dashboard, default `https://proxyanalytics.dev` |

Without `VITE_PA_KEY` the SDK still tracks, and logs to the console instead of
sending.

## Deploy (Vercel)

Import the repository; Vercel detects Vite. Set the three variables above for
Production, and deploy. The build is `pnpm build` and the output is `dist`.
