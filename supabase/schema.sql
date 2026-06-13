-- POIP Schema v1.0 — Run this first in Supabase SQL Editor

-- Product categories (e.g. Home Decor, Kitchen Tools)
CREATE TABLE IF NOT EXISTS categories (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  name        TEXT NOT NULL UNIQUE,
  priority    INT DEFAULT 5,
  enabled     BOOLEAN DEFAULT TRUE,
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- Seed product terms entered by developer
CREATE TABLE IF NOT EXISTS seed_terms (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  term        TEXT NOT NULL,
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  created_at  TIMESTAMPTZ DEFAULT now(),
  UNIQUE(term, category_id)
);

-- All discovered product search terms (seeds + AI-expanded)
CREATE TABLE IF NOT EXISTS product_terms (
  id               UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  term             TEXT NOT NULL,
  category_id      UUID REFERENCES categories(id) ON DELETE CASCADE,
  source           TEXT,          -- 'seed' | 'ai_expand'
  parent_term      TEXT,
  demand_score     NUMERIC,
  growth_score     NUMERIC,
  stability_score  NUMERIC,
  trend_score      NUMERIC,
  last_scored_at   TIMESTAMPTZ,
  created_at       TIMESTAMPTZ DEFAULT now(),
  UNIQUE(term, category_id)
);

-- Normalized master product records
CREATE TABLE IF NOT EXISTS products (
  id                  UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  canonical_name      TEXT NOT NULL,
  category_id         UUID REFERENCES categories(id) ON DELETE CASCADE,
  product_term_id     UUID REFERENCES product_terms(id) ON DELETE SET NULL,
  avg_price           NUMERIC,
  min_price           NUMERIC,
  max_price           NUMERIC,
  avg_rating          NUMERIC,
  total_reviews       INT,
  seller_count        INT,
  best_seller_rank    INT,
  primary_marketplace TEXT,       -- 'amazon' | 'flipkart' | 'meesho'
  last_updated        TIMESTAMPTZ DEFAULT now(),
  created_at          TIMESTAMPTZ DEFAULT now()
);

-- Raw marketplace listings per product term
CREATE TABLE IF NOT EXISTS marketplace_listings (
  id               UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  product_term_id  UUID REFERENCES product_terms(id) ON DELETE CASCADE,
  product_id       UUID REFERENCES products(id) ON DELETE SET NULL,
  marketplace      TEXT NOT NULL, -- 'amazon' | 'flipkart' | 'meesho'
  listing_title    TEXT,
  price            NUMERIC,
  rating           NUMERIC,
  review_count     INT,
  seller_count     INT,
  bsr              INT,           -- Best Seller Rank
  listing_url      TEXT,
  scraped_at       TIMESTAMPTZ DEFAULT now()
);

-- Review insights mined from marketplace listings
CREATE TABLE IF NOT EXISTS review_insights (
  id            UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id    UUID REFERENCES products(id) ON DELETE CASCADE,
  marketplace   TEXT,
  type          TEXT,             -- 'complaint' | 'feature_request' | 'improvement'
  text          TEXT,
  frequency     INT DEFAULT 1,
  created_at    TIMESTAMPTZ DEFAULT now()
);

-- Suppliers found on IndiaMART
CREATE TABLE IF NOT EXISTS suppliers (
  id                  UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id          UUID REFERENCES products(id) ON DELETE CASCADE,
  supplier_name       TEXT,
  location            TEXT,
  product_cost        NUMERIC,
  moq                 INT,
  rating              NUMERIC,
  contact             TEXT,
  indiamart_url       TEXT,
  supplier_confidence NUMERIC,
  fetched_at          TIMESTAMPTZ DEFAULT now()
);

-- Profitability calculations per product per marketplace
CREATE TABLE IF NOT EXISTS profitability (
  id                  UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id          UUID REFERENCES products(id) ON DELETE CASCADE UNIQUE,
  marketplace         TEXT,
  supplier_cost       NUMERIC,
  shipping_cost       NUMERIC,
  marketplace_fee     NUMERIC,
  packaging_cost      NUMERIC,
  ads_cost            NUMERIC,
  total_cost          NUMERIC,
  selling_price       NUMERIC,
  profit              NUMERIC,
  margin_pct          NUMERIC,
  roi_pct             NUMERIC,
  breakeven_qty       INT,
  profitability_score NUMERIC,
  ai_reasoning        TEXT,
  calculated_at       TIMESTAMPTZ DEFAULT now()
);

-- Community posts (Reddit) per category
CREATE TABLE IF NOT EXISTS community_posts (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  source      TEXT,
  subreddit   TEXT,
  title       TEXT,
  content     TEXT,
  upvotes     INT,
  url         TEXT UNIQUE,
  fetched_at  TIMESTAMPTZ DEFAULT now()
);

-- AI-generated insights from community posts
CREATE TABLE IF NOT EXISTS community_insights (
  id          UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  category_id UUID REFERENCES categories(id) ON DELETE CASCADE,
  type        TEXT,              -- 'product_gap' | 'complaint' | 'trend' | 'buying_signal'
  text        TEXT,
  confidence  NUMERIC,
  created_at  TIMESTAMPTZ DEFAULT now()
);

-- Scored opportunities (one per product)
CREATE TABLE IF NOT EXISTS opportunities (
  id                    UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  product_id            UUID REFERENCES products(id) ON DELETE CASCADE UNIQUE,
  demand_score          NUMERIC,
  growth_score          NUMERIC,
  competition_score     NUMERIC,
  profitability_score   NUMERIC,
  supplier_score        NUMERIC,
  community_score       NUMERIC,
  risk_score            NUMERIC,
  final_score           NUMERIC,
  ai_reasoning          TEXT,
  scored_at             TIMESTAMPTZ DEFAULT now()
);

-- AI-generated sourcing recommendations for top opportunities
CREATE TABLE IF NOT EXISTS sourcing_recommendations (
  id                     UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  opportunity_id         UUID REFERENCES opportunities(id) ON DELETE CASCADE UNIQUE,
  product_summary        TEXT,
  target_customer        TEXT,
  suggested_price        NUMERIC,
  estimated_margin_pct   NUMERIC,
  recommended_marketplace TEXT,
  suggested_suppliers    JSONB,
  risk_assessment        TEXT,
  launch_recommendation  TEXT,
  branding_tip           TEXT,
  full_recommendation    TEXT,
  generated_at           TIMESTAMPTZ DEFAULT now()
);

-- Scheduler job log
CREATE TABLE IF NOT EXISTS job_log (
  id           UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  job_name     TEXT,
  status       TEXT,             -- 'running' | 'success' | 'error'
  message      TEXT,
  started_at   TIMESTAMPTZ DEFAULT now(),
  finished_at  TIMESTAMPTZ
);
