# Geopolitic.in — Cloudflare Workers 5-Minute Cron Setup

This Cloudflare Worker replaces Vercel Hobby Cron Jobs and triggers `https://geopolitic.in/api/fetch-news` every 5 minutes (`*/5 * * * *`) using secure `CRON_SECRET` authentication.

## 1. Required Environment Variables

### In Vercel (Project → Settings → Environment Variables)
Set these in **Production** (and Preview if desired):
- `CRON_SECRET` — A strong random secret (for example, generated via `openssl rand -hex 32`)
- `NEXT_PUBLIC_SUPABASE_URL` — Your Supabase project URL
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Your Supabase anon key
- `SUPABASE_URL` — Your Supabase project URL
- `SUPABASE_SERVICE_KEY` — Your Supabase service role key (server-only)
- `GEMINI_API_KEY` — Your Gemini API key (server-only)

### In Cloudflare Worker (`geopolitic-news-cron`)
- `TARGET_URL` (Plaintext Variable, already set in `wrangler.toml`): `https://geopolitic.in/api/fetch-news`
- `CRON_SECRET` (Encrypted Secret): **Must match the exact `CRON_SECRET` set in Vercel**

## 2. Deploy via Wrangler CLI (Recommended)

```bash
cd cloudflare-worker
npx wrangler login
npx wrangler secret put CRON_SECRET
# Paste the exact CRON_SECRET configured in Vercel

npx wrangler deploy
```

## 3. Deploy via Cloudflare Dashboard (Alternative)

1. Log in to **Cloudflare Dashboard → Workers & Pages → Create → Create Worker**.
2. Name the worker `geopolitic-news-cron` and paste the contents of `cloudflare-worker/src/index.js`.
3. Open **Settings → Variables and Secrets**:
   - Add Variable `TARGET_URL` = `https://geopolitic.in/api/fetch-news`
   - Add Secret (Encrypted) `CRON_SECRET` = `<same secret as Vercel>`
4. Open **Settings → Trigger Events → Cron Triggers → Add Cron Trigger**:
   - Enter `*/5 * * * *` and save.

## 4. Verify Deployment

1. Check Worker health:
   ```bash
   curl https://geopolitic-news-cron.<your-subdomain>.workers.dev/health
   ```
   Expected: `{"service":"geopolitic-news-cron","schedule":"*/5 * * * *","configured":true}`

2. Test unauthorized call to Vercel (must reject with `401`):
   ```bash
   curl -i -X POST https://geopolitic.in/api/fetch-news
   ```

3. Test authenticated call to Vercel (must return `200` JSON summary):
   ```bash
   curl -i -X POST https://geopolitic.in/api/fetch-news \
     -H "Authorization: Bearer <YOUR_CRON_SECRET>" \
     -H "x-cron-trigger: cloudflare-cron"
   ```

4. Monitor scheduled runs in **Cloudflare Dashboard → Workers & Pages → geopolitic-news-cron → Logs / Real-time Logs**.
