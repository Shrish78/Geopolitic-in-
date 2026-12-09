-- GEOPOLITIC.IN — Automated News Ingestion & Country Intelligence Migration
-- Run this once in your Supabase SQL Editor against your existing `articles` table.
-- Safely extends `articles` without creating duplicate tables or losing existing data.

ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS canonical_url text,
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS primary_country text,
  ADD COLUMN IF NOT EXISTS countries text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS region text,
  ADD COLUMN IF NOT EXISTS priority text NOT NULL DEFAULT 'standard',
  ADD COLUMN IF NOT EXISTS ingestion_source text;

-- Backfill canonical_url and published_at for any pre-existing articles
UPDATE public.articles
SET canonical_url = source_url
WHERE canonical_url IS NULL AND source_url IS NOT NULL;

UPDATE public.articles
SET published_at = created_at
WHERE published_at IS NULL AND created_at IS NOT NULL;

-- Remove duplicate canonical_url rows (keeping the earliest inserted row) before adding unique index
WITH ranked AS (
  SELECT
    ctid,
    ROW_NUMBER() OVER (PARTITION BY canonical_url ORDER BY created_at ASC NULLS LAST, id ASC) AS rn
  FROM public.articles
  WHERE canonical_url IS NOT NULL
)
DELETE FROM public.articles a
USING ranked r
WHERE a.ctid = r.ctid AND r.rn > 1;

-- Unique constraint/index on canonical_url to enforce database-level duplicate prevention
CREATE UNIQUE INDEX IF NOT EXISTS articles_canonical_url_unique_idx
  ON public.articles (canonical_url)
  WHERE canonical_url IS NOT NULL;

-- Fast lookup indexes for latest-first sorting and multi-country filtering
CREATE INDEX IF NOT EXISTS articles_published_at_desc_idx
  ON public.articles (published_at DESC NULLS LAST, created_at DESC);

CREATE INDEX IF NOT EXISTS articles_primary_country_idx
  ON public.articles (primary_country);

CREATE INDEX IF NOT EXISTS articles_countries_gin_idx
  ON public.articles USING GIN (countries);

-- ============================================================================
-- OPTIONAL: Exact 3-minute Supabase-native scheduler via pg_cron + pg_net
-- Use this if hosting on serverless platforms (e.g., Vercel Hobby) that do not
-- support 3-minute cron intervals natively.
-- Enable `pg_cron` and `pg_net` extensions in Supabase Dashboard > Database > Extensions first.
-- Replace YOUR_APP_URL and YOUR_CRON_SECRET before running.
-- ============================================================================
-- SELECT cron.schedule(
--   'geopolitic-news-every-3-min',
--   '*/3 * * * *',
--   $$
--   SELECT net.http_post(
--     url := 'https://YOUR_APP_URL/api/fetch-news',
--     headers := jsonb_build_object(
--       'Content-Type', 'application/json',
--       'Authorization', 'Bearer YOUR_CRON_SECRET'
--     ),
--     body := '{}'::jsonb
--   );
--   $$
-- );
