# AGENTS.md — Product Opportunity Intelligence Platform (POIP)
# Cursor AI Agent Master Specification

> **READ THIS FILE COMPLETELY BEFORE WRITING A SINGLE LINE OF CODE.**
> This is the single source of truth for all agents. Do not improvise. Do not add features not in this document. Do not skip sections.

---

## AGENT ASSIGNMENTS — WHO OWNS WHAT

| Agent | Name | Owns | Never Touches |
|-------|------|------|---------------|
| Agent 1 | Backend Core | `backend/` (all files) | `frontend/`, `supabase/` |
| Agent 2 | Frontend | `frontend/` (all files) | `backend/`, `supabase/` |
| Agent 3 | DB + Config | `supabase/`, `.env.example` files, `README.md` | `backend/modules/`, `backend/api/`, `frontend/app/` |

**CONFLICT RULE:** If your agent assignment does not include a file, do not open it, do not edit it, do not create it.

---

## PROJECT OVERVIEW

POIP is a 24/7 autonomous product research platform for Indian e-commerce sellers. It continuously scans Amazon India, Flipkart, Meesho, Google Trends, IndiaMART, and Reddit to identify physical products worth sourcing and reselling.

**How it works:**
1. Developer seeds the platform with product categories (e.g. "home decor", "kitchen tools")
2. AI API expands each category into 15 specific product search terms
3. Scrapers collect marketplace listings, prices, ratings, review counts, and bestseller ranks
4. Profitability engine calculates margin, ROI, and breakeven using India-specific marketplace fee tables
5. Supplier engine searches IndiaMART for sourcing options and MOQ
6. AI scores every product as an opportunity (demand + margin + supplier confidence - competition - risk)
7. AI generates a full sourcing recommendation for top-ranked products
8. Dashboard displays ranked opportunities, margin breakdowns, and supplier contacts

**Core design rules that must never be violated:**
- AI API does ALL opportunity scoring — never compute scores in Python
- AI API does ALL product normalization (deduplication of variant names)
- AI API does ALL category expansion from seed terms
- All scraping jobs run sequentially, never in parallel — Render free tier is 512 MB RAM
- Always use `time.sleep()` or `asyncio.sleep()` between all external calls
- Supabase is the only database — no SQLite, no in-memory state between requests
- UI must be mobile-responsive — all pages must work on 375px width screens
- UI must be clean and minimal — functionality over decoration

---

## SECTION 1 — REPOSITORY STRUCTURE

Create this exact folder and file structure. Every file listed must be created.

```
poip/
├── AGENTS.md                              ← this file (already exists)
├── README.md                              ← Agent 3 creates this
├── backend/
│   ├── main.py
│   ├── config.py
│   ├── db.py
│   ├── ai_client.py
│   ├── scheduler.py
│   ├── fee_tables.py                      ← marketplace fee constants
│   ├── requirements.txt
│   ├── .env.example
│   ├── modules/
│   │   ├── __init__.py
│   │   ├── m1_category.py                 ← category management helpers
│   │   ├── m2_discovery.py                ← product term expansion via AI
│   │   ├── m3_marketplace.py              ← Amazon/Flipkart/Meesho scraping
│   │   ├── m4_trends.py                   ← Google Trends scoring
│   │   ├── m5_reviews.py                  ← review mining + AI analysis
│   │   ├── m6_suppliers.py                ← IndiaMART supplier search
│   │   ├── m7_profitability.py            ← margin + ROI calculation via AI
│   │   ├── m8_community.py                ← Reddit + community scraping
│   │   ├── m9_scoring.py                  ← opportunity scoring via AI
│   │   ├── m10_analyst.py                 ← full sourcing recommendation via AI
│   │   └── m11_reports.py                 ← daily/weekly report generation
│   └── api/
│       ├── __init__.py
│       ├── categories.py
│       ├── products.py
│       ├── opportunities.py
│       ├── suppliers.py
│       ├── profitability.py
│       ├── community.py
│       ├── reports.py
│       └── scheduler_status.py
├── frontend/
│   ├── middleware.ts
│   ├── next.config.ts
│   ├── package.json
│   ├── tailwind.config.ts
│   ├── tsconfig.json
│   ├── .env.local.example
│   ├── app/
│   │   ├── (auth)/
│   │   │   └── login/
│   │   │       └── page.tsx
│   │   ├── (dashboard)/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx                   ← Home: top opportunities
│   │   │   ├── opportunities/
│   │   │   │   └── page.tsx
│   │   │   ├── products/
│   │   │   │   └── page.tsx
│   │   │   ├── trends/
│   │   │   │   └── page.tsx
│   │   │   ├── suppliers/
│   │   │   │   └── page.tsx
│   │   │   ├── margins/
│   │   │   │   └── page.tsx
│   │   │   ├── competition/
│   │   │   │   └── page.tsx
│   │   │   ├── community/
│   │   │   │   └── page.tsx
│   │   │   ├── categories/
│   │   │   │   └── page.tsx
│   │   │   ├── reports/
│   │   │   │   └── page.tsx
│   │   │   └── scheduler/
│   │   │       └── page.tsx
│   │   ├── globals.css
│   │   └── layout.tsx
│   ├── components/
│   │   ├── ui/                            ← shadcn components
│   │   ├── OpportunityCard.tsx
│   │   ├── ProductCard.tsx
│   │   ├── ScoreBadge.tsx
│   │   ├── MarginBadge.tsx
│   │   ├── TrendSparkline.tsx
│   │   ├── JobStatusChip.tsx
│   │   ├── MarginCalculator.tsx
│   │   ├── SupplierCard.tsx
│   │   ├── CategorySeeder.tsx
│   │   └── Sidebar.tsx
│   └── lib/
│       ├── supabase.ts
│       └── utils.ts
└── supabase/
    ├── schema.sql
    ├── rls_policies.sql
    └── seed_categories.sql
```

---

## SECTION 2 — SUPABASE DATABASE SCHEMA

**Agent 3 writes this into `supabase/schema.sql`.**
**Agent 1 uses these exact table names — do not rename anything.**

```sql
-- =============================================
-- POIP SCHEMA — Run in Supabase SQL Editor
-- =============================================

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
```

---

## SECTION 3 — ENVIRONMENT VARIABLES

### backend/.env.example

```env
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
ANTHROPIC_API_KEY=sk-ant-api03-...
REDDIT_CLIENT_ID=your_reddit_client_id
REDDIT_CLIENT_SECRET=your_reddit_client_secret
REDDIT_USER_AGENT=POIP/1.0 by yourusername
BACKEND_SECRET=change_this_to_a_random_string
ENV=production
```

### frontend/.env.local.example

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
NEXT_PUBLIC_BACKEND_URL=https://poip.onrender.com
```

---

## SECTION 4 — BACKEND: INFRASTRUCTURE FILES

### backend/requirements.txt

```
fastapi==0.115.0
uvicorn[standard]==0.30.6
python-dotenv==1.0.1
supabase==2.7.4
anthropic==0.34.2
apscheduler==3.10.4
pytrends==4.9.2
praw==7.7.1
httpx==0.27.2
beautifulsoup4==4.12.3
lxml==5.2.2
```

### backend/config.py

```python
# config.py
import os
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY")
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")
REDDIT_CLIENT_ID = os.getenv("REDDIT_CLIENT_ID")
REDDIT_CLIENT_SECRET = os.getenv("REDDIT_CLIENT_SECRET")
REDDIT_USER_AGENT = os.getenv("REDDIT_USER_AGENT", "POIP/1.0")
BACKEND_SECRET = os.getenv("BACKEND_SECRET", "changeme")
ENV = os.getenv("ENV", "development")

for var_name, var_val in [
    ("SUPABASE_URL", SUPABASE_URL),
    ("SUPABASE_SERVICE_KEY", SUPABASE_SERVICE_KEY),
    ("ANTHROPIC_API_KEY", ANTHROPIC_API_KEY),
]:
    if not var_val:
        raise EnvironmentError(f"Missing required env var: {var_name}")
```

### backend/fee_tables.py

```python
# fee_tables.py
# India marketplace fee constants — update these if fees change

MARKETPLACE_FEES = {
    "amazon": {
        # Amazon India referral fees by category (approximate %)
        "default_referral_pct": 0.15,        # 15% referral fee
        "fulfillment_per_unit": 35,           # FBA fulfillment ₹35 per unit (small item)
        "closing_fee": 12,                    # Fixed closing fee
        "gst_on_fee_pct": 0.18,              # 18% GST on fees
        "notes": "Amazon FBA fees vary by weight/size. These are estimates for small items under 500g."
    },
    "flipkart": {
        "default_commission_pct": 0.10,       # 10% commission
        "shipping_fee": 30,                   # ₹30 per shipment
        "collection_fee_pct": 0.02,           # 2% collection fee
        "fixed_fee": 10,                      # ₹10 fixed fee
        "gst_on_fee_pct": 0.18,
        "notes": "Flipkart fees vary by category. Home category approx 8-12%."
    },
    "meesho": {
        "commission_pct": 0.01,               # 1% commission (Meesho charges very low)
        "shipping_fee": 0,                    # Free shipping to customer
        "payment_gateway_pct": 0.02,          # 2% payment gateway
        "gst_on_fee_pct": 0.18,
        "notes": "Meesho is best for high volume, low margin products."
    }
}

def estimate_marketplace_fee(marketplace: str, selling_price: float) -> float:
    """Returns estimated total marketplace fee in ₹ for a given selling price."""
    fees = MARKETPLACE_FEES.get(marketplace, MARKETPLACE_FEES["amazon"])
    if marketplace == "amazon":
        referral = selling_price * fees["default_referral_pct"]
        total = referral + fees["fulfillment_per_unit"] + fees["closing_fee"]
        total = total * (1 + fees["gst_on_fee_pct"])
    elif marketplace == "flipkart":
        commission = selling_price * fees["default_commission_pct"]
        collection = selling_price * fees["collection_fee_pct"]
        total = commission + collection + fees["shipping_fee"] + fees["fixed_fee"]
        total = total * (1 + fees["gst_on_fee_pct"])
    elif marketplace == "meesho":
        commission = selling_price * fees["commission_pct"]
        gateway = selling_price * fees["payment_gateway_pct"]
        total = (commission + gateway) * (1 + fees["gst_on_fee_pct"])
    else:
        total = selling_price * 0.15
    return round(total, 2)
```

### backend/db.py

```python
# db.py
from supabase import create_client, Client
from config import SUPABASE_URL, SUPABASE_SERVICE_KEY

_client: Client = None

def get_db() -> Client:
    global _client
    if _client is None:
        _client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
    return _client
```

### backend/ai_client.py

```python
# ai_client.py
import anthropic
import json
import asyncio
from config import ANTHROPIC_API_KEY

client = anthropic.Anthropic(api_key=ANTHROPIC_API_KEY)


async def ai_bulk(prompt: str) -> dict:
    """Fast bulk tasks: product expansion, scoring, normalization. Uses Haiku."""
    loop = asyncio.get_event_loop()
    response = await loop.run_in_executor(
        None,
        lambda: client.messages.create(
            model="claude-haiku-4-5-20251001",
            max_tokens=1000,
            system=(
                "You are a JSON-only responder. "
                "Always return valid JSON. "
                "Never include markdown code fences, preamble, or explanation. "
                "Your entire response must be parseable by json.loads()."
            ),
            messages=[{"role": "user", "content": prompt}]
        )
    )
    raw = response.content[0].text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    return json.loads(raw.strip())


async def ai_analyze(prompt: str) -> dict:
    """Detailed analysis: recommendations, review mining, profitability. Uses Sonnet."""
    loop = asyncio.get_event_loop()
    response = await loop.run_in_executor(
        None,
        lambda: client.messages.create(
            model="claude-sonnet-4-6",
            max_tokens=2000,
            system=(
                "You are a JSON-only responder. "
                "Always return valid JSON. "
                "Never include markdown code fences, preamble, or explanation. "
                "Your entire response must be parseable by json.loads()."
            ),
            messages=[{"role": "user", "content": prompt}]
        )
    )
    raw = response.content[0].text.strip()
    if raw.startswith("```"):
        raw = raw.split("```")[1]
        if raw.startswith("json"):
            raw = raw[4:]
    return json.loads(raw.strip())
```

### backend/main.py

```python
# main.py
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
from scheduler import start_scheduler
from api import (
    categories, products, opportunities, suppliers,
    profitability, community, reports, scheduler_status
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    start_scheduler()
    yield


app = FastAPI(title="POIP — Product Opportunity Intelligence Platform", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok"}


app.include_router(categories.router, prefix="/api/categories", tags=["categories"])
app.include_router(products.router, prefix="/api/products", tags=["products"])
app.include_router(opportunities.router, prefix="/api/opportunities", tags=["opportunities"])
app.include_router(suppliers.router, prefix="/api/suppliers", tags=["suppliers"])
app.include_router(profitability.router, prefix="/api/profitability", tags=["profitability"])
app.include_router(community.router, prefix="/api/community", tags=["community"])
app.include_router(reports.router, prefix="/api/reports", tags=["reports"])
app.include_router(scheduler_status.router, prefix="/api/scheduler", tags=["scheduler"])
```

### backend/scheduler.py

```python
# scheduler.py
import threading
import asyncio
import logging
from datetime import datetime
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from apscheduler.triggers.cron import CronTrigger
from db import get_db

logger = logging.getLogger(__name__)
_job_lock = threading.Lock()


def log_job(job_name, status, message="", started_at=None, finished_at=None):
    try:
        row = {"job_name": job_name, "status": status, "message": str(message)[:500]}
        if started_at:
            row["started_at"] = started_at.isoformat()
        if finished_at:
            row["finished_at"] = finished_at.isoformat()
        get_db().table("job_log").insert(row).execute()
    except Exception as e:
        logger.error(f"Failed to log job: {e}")


def run_job(job_name: str, coro_factory):
    """Acquires global lock — only one job runs at a time. No parallel scraping."""
    if not _job_lock.acquire(blocking=False):
        logger.info(f"Skipping {job_name} — another job is running")
        return
    started = datetime.utcnow()
    log_job(job_name, "running", "started", started_at=started)
    try:
        asyncio.run(coro_factory())
        finished = datetime.utcnow()
        log_job(job_name, "success", "completed", started_at=started, finished_at=finished)
    except Exception as e:
        finished = datetime.utcnow()
        logger.error(f"Job {job_name} failed: {e}")
        log_job(job_name, "error", str(e), started_at=started, finished_at=finished)
    finally:
        _job_lock.release()


def start_scheduler():
    from modules.m2_discovery import run as m2_run
    from modules.m3_marketplace import run as m3_run
    from modules.m4_trends import run as m4_run
    from modules.m5_reviews import run as m5_run
    from modules.m6_suppliers import run as m6_run
    from modules.m7_profitability import run as m7_run
    from modules.m8_community import run as m8_run
    from modules.m9_scoring import run as m9_run
    from modules.m10_analyst import run as m10_run
    from modules.m11_reports import generate_daily

    s = BackgroundScheduler(timezone="Asia/Kolkata")

    # Every 6h: expand product terms via AI
    s.add_job(
        lambda: run_job("product_discovery", m2_run),
        IntervalTrigger(hours=6), id="product_discovery",
        next_run_time=datetime.now()
    )
    # Every 5h: scrape marketplace listings
    s.add_job(
        lambda: run_job("marketplace_scrape", m3_run),
        IntervalTrigger(hours=5), id="marketplace_scrape"
    )
    # Every 6h: Google Trends scoring
    s.add_job(
        lambda: run_job("trend_analysis", m4_run),
        IntervalTrigger(hours=6), id="trend_analysis"
    )
    # Every 10h: mine reviews
    s.add_job(
        lambda: run_job("review_mining", m5_run),
        IntervalTrigger(hours=10), id="review_mining"
    )
    # Every 8h: IndiaMART supplier search
    s.add_job(
        lambda: run_job("supplier_search", m6_run),
        IntervalTrigger(hours=8), id="supplier_search"
    )
    # Every 12h: recalculate profitability
    s.add_job(
        lambda: run_job("profitability_calc", m7_run),
        IntervalTrigger(hours=12), id="profitability_calc"
    )
    # Every 10h: Reddit community research
    s.add_job(
        lambda: run_job("community_research", m8_run),
        IntervalTrigger(hours=10), id="community_research"
    )
    # Every 12h: rescore all opportunities
    s.add_job(
        lambda: run_job("opportunity_scoring", m9_run),
        IntervalTrigger(hours=12), id="opportunity_scoring"
    )
    # Daily 2am IST: generate sourcing recommendations for top 20
    s.add_job(
        lambda: run_job("sourcing_recommendations", m10_run),
        CronTrigger(hour=2, minute=0, timezone="Asia/Kolkata"), id="sourcing_recs"
    )
    # Daily 3am IST: daily report
    s.add_job(
        lambda: run_job("daily_report", generate_daily),
        CronTrigger(hour=3, minute=0, timezone="Asia/Kolkata"), id="daily_report"
    )

    s.start()
    logger.info("APScheduler started. All POIP jobs registered.")
```

---

## SECTION 5 — BACKEND: MODULE FILES

### backend/modules/m1_category.py

```python
# modules/m1_category.py
from db import get_db


async def get_active_categories() -> list[dict]:
    res = (
        get_db().table("categories")
        .select("*")
        .eq("enabled", True)
        .order("priority", desc=True)
        .execute()
    )
    return res.data


async def get_seed_terms(category_id: str) -> list[str]:
    res = (
        get_db().table("seed_terms")
        .select("term")
        .eq("category_id", category_id)
        .execute()
    )
    return [r["term"] for r in res.data]
```

### backend/modules/m2_discovery.py

```python
# modules/m2_discovery.py
# PURPOSE: Expand each seed term into 15 specific product search terms via AI.
# RUNS: Every 6 hours.
# OUTPUT: Writes to product_terms table.

import asyncio
from db import get_db
from ai_client import ai_bulk
from modules.m1_category import get_active_categories, get_seed_terms

EXPAND_PROMPT = """
You are a product research expert for Indian e-commerce (Amazon India, Flipkart, Meesho).

Given the seed product term "{term}" in the "{category}" category, generate exactly 15
specific product search queries that Indian online shoppers would type to find products to buy.

Rules:
- Each term should be a specific product, not a broad category
- Focus on physical products that can be sourced from IndiaMART and sold on Amazon/Flipkart
- Include price-range context where useful (e.g. "under 500", "premium", "budget")
- Include material/feature variants (e.g. "stainless steel", "wooden", "foldable")
- Suitable for resellers and private label sellers in India
- Do NOT include brand names (no Nike, no Apple, etc.)

Return ONLY this JSON, nothing else:
{{"terms": ["term1", "term2", "term3", "term4", "term5", "term6", "term7", "term8", "term9", "term10", "term11", "term12", "term13", "term14", "term15"]}}
"""


async def run():
    db = get_db()
    categories = await get_active_categories()

    for cat in categories:
        seeds = await get_seed_terms(cat["id"])

        for seed in seeds:
            await asyncio.sleep(2)
            try:
                result = await ai_bulk(
                    EXPAND_PROMPT.format(term=seed, category=cat["name"])
                )
                new_terms = result.get("terms", [])
                all_terms = list(set([seed.lower().strip()] + [t.lower().strip() for t in new_terms]))

                for term in all_terms:
                    if not term:
                        continue
                    db.table("product_terms").upsert(
                        {
                            "term": term,
                            "category_id": cat["id"],
                            "source": "seed" if term == seed.lower().strip() else "ai_expand",
                            "parent_term": seed.lower().strip(),
                        },
                        on_conflict="term,category_id",
                    ).execute()

            except Exception as e:
                print(f"[m2] Error expanding '{seed}': {e}")
                continue

    print("[m2] Product discovery complete.")
```

### backend/modules/m3_marketplace.py

```python
# modules/m3_marketplace.py
# PURPOSE: Scrape Amazon India for each product term. Flipkart/Meesho via httpx.
# RUNS: Every 5 hours.
# OUTPUT: Writes to marketplace_listings. Creates/updates products table.
# NOTE: Amazon scraping uses httpx with rotating headers. Rate limit strictly.

import asyncio
import httpx
import re
from bs4 import BeautifulSoup
from db import get_db
from ai_client import ai_bulk

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/120.0.0.0 Safari/537.36"
    ),
    "Accept-Language": "en-IN,en;q=0.9",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
}

NORMALIZE_PROMPT = """
You are normalizing product names for a database.

Given these raw product listing titles from Indian marketplaces:
{titles}

Create ONE canonical product name that represents this product group.
Rules:
- Remove brand names, model numbers, and seller-specific text
- Keep the key product features (material, size, function)
- Keep it under 6 words
- Use title case

Return ONLY this JSON:
{{"canonical_name": "Product Name Here", "category_guess": "e.g. Kitchen Tools"}}
"""


async def scrape_amazon(term: str, client: httpx.AsyncClient) -> list[dict]:
    """Scrape Amazon India search results for a product term."""
    await asyncio.sleep(4)  # Mandatory rate limit
    url = f"https://www.amazon.in/s?k={term.replace(' ', '+')}&ref=nb_sb_noss"
    try:
        resp = await client.get(url, headers=HEADERS, timeout=15, follow_redirects=True)
        if resp.status_code != 200:
            return []
        soup = BeautifulSoup(resp.text, "lxml")
        results = []
        for item in soup.select('[data-component-type="s-search-result"]')[:8]:
            title_el = item.select_one("h2 a span")
            price_el = item.select_one(".a-price-whole")
            rating_el = item.select_one(".a-icon-alt")
            review_el = item.select_one(".a-size-base.s-underline-text")
            link_el = item.select_one("h2 a")
            if not title_el:
                continue
            price_text = price_el.text.replace(",", "").strip() if price_el else "0"
            try:
                price = float(re.sub(r"[^\d.]", "", price_text))
            except Exception:
                price = 0
            rating_text = rating_el.text if rating_el else "0"
            try:
                rating = float(rating_text.split(" ")[0])
            except Exception:
                rating = 0
            review_text = review_el.text.replace(",", "").strip() if review_el else "0"
            try:
                reviews = int(re.sub(r"[^\d]", "", review_text))
            except Exception:
                reviews = 0
            results.append({
                "listing_title": title_el.text.strip()[:300],
                "price": price,
                "rating": rating,
                "review_count": reviews,
                "marketplace": "amazon",
                "listing_url": "https://www.amazon.in" + (link_el["href"] if link_el else ""),
            })
        return results
    except Exception as e:
        print(f"[m3] Amazon scrape error for '{term}': {e}")
        return []


async def run():
    db = get_db()

    # Get product terms, prioritise those with trend scores
    res = (
        db.table("product_terms")
        .select("id, term, category_id")
        .order("trend_score", desc=True, nullsfirst=False)
        .limit(60)
        .execute()
    )

    if not res.data:
        print("[m3] No product terms to scrape.")
        return

    async with httpx.AsyncClient() as client:
        for pt in res.data:
            listings = await scrape_amazon(pt["term"], client)
            if not listings:
                continue

            # Normalize product name via AI
            titles = [l["listing_title"] for l in listings[:5]]
            try:
                normalized = await ai_bulk(
                    NORMALIZE_PROMPT.format(titles="\n".join(titles))
                )
                canonical = normalized.get("canonical_name", pt["term"].title())
            except Exception:
                canonical = pt["term"].title()

            # Upsert master product record
            avg_price = sum(l["price"] for l in listings if l["price"] > 0) / max(
                len([l for l in listings if l["price"] > 0]), 1
            )
            avg_rating = sum(l["rating"] for l in listings if l["rating"] > 0) / max(
                len([l for l in listings if l["rating"] > 0]), 1
            )
            total_reviews = sum(l["review_count"] for l in listings)

            prod_res = db.table("products").upsert(
                {
                    "canonical_name": canonical,
                    "category_id": pt["category_id"],
                    "product_term_id": pt["id"],
                    "avg_price": round(avg_price, 2),
                    "min_price": min((l["price"] for l in listings if l["price"] > 0), default=0),
                    "max_price": max((l["price"] for l in listings if l["price"] > 0), default=0),
                    "avg_rating": round(avg_rating, 2),
                    "total_reviews": total_reviews,
                    "seller_count": len(listings),
                    "primary_marketplace": "amazon",
                    "last_updated": "now()",
                },
                on_conflict="canonical_name,category_id" if False else "product_term_id",
            ).execute()

            product_id = prod_res.data[0]["id"] if prod_res.data else None
            if not product_id:
                continue

            # Store raw listings
            for listing in listings:
                db.table("marketplace_listings").insert(
                    {**listing, "product_term_id": pt["id"], "product_id": product_id}
                ).execute()

            print(f"[m3] Scraped '{pt['term']}' → '{canonical}' | {len(listings)} listings | avg ₹{avg_price:.0f}")

    print("[m3] Marketplace scraping complete.")
```

### backend/modules/m4_trends.py

```python
# modules/m4_trends.py
# PURPOSE: Score each product term using Google Trends data via AI.
# RUNS: Every 6 hours.
# OUTPUT: Updates demand_score, growth_score, stability_score, trend_score on product_terms.

import asyncio
import time
from pytrends.request import TrendReq
from db import get_db
from ai_client import ai_bulk

SCORE_PROMPT = """
You are analysing Google Trends data for an Indian e-commerce product researcher.

Product term: "{term}"
Country: India
Weekly interest data for last 12 months (0-100, 100=peak):
{data}

Compute these scores (all integers 0-100):

- demand_score: Average interest level. High = consistently searched a lot.
- growth_score: Momentum. High = interest rising fast recently. Low = declining.
- stability_score: Consistency. High = steady all year. Low = highly volatile.
- trend_score: Overall weighted score. Formula: (demand*0.4 + growth*0.4 + stability*0.2). Round to integer.

Return ONLY this JSON:
{{"demand_score": 0, "growth_score": 0, "stability_score": 0, "trend_score": 0}}
"""


async def run():
    db = get_db()

    res = (
        db.table("product_terms")
        .select("id, term")
        .or_("last_scored_at.is.null,last_scored_at.lt.now()-interval '24 hours'")
        .limit(80)
        .execute()
    )

    if not res.data:
        print("[m4] No terms need trend scoring.")
        return

    pytrends = TrendReq(hl="en-IN", tz=330, timeout=(10, 25))

    for pt in res.data:
        time.sleep(12)  # pytrends rate limit — mandatory
        try:
            pytrends.build_payload([pt["term"]], timeframe="today 12-m", geo="IN")
            df = pytrends.interest_over_time()

            if df.empty or pt["term"] not in df.columns:
                print(f"[m4] No trends for: {pt['term']}")
                continue

            data_points = df[pt["term"]].tolist()
            scores = await ai_bulk(
                SCORE_PROMPT.format(term=pt["term"], data=data_points)
            )

            db.table("product_terms").update(
                {
                    "demand_score": scores.get("demand_score"),
                    "growth_score": scores.get("growth_score"),
                    "stability_score": scores.get("stability_score"),
                    "trend_score": scores.get("trend_score"),
                    "last_scored_at": "now()",
                }
            ).eq("id", pt["id"]).execute()

            print(f"[m4] {pt['term']} → trend_score={scores.get('trend_score')}")

        except Exception as e:
            print(f"[m4] Error for '{pt['term']}': {e}")
            continue

    print("[m4] Trend analysis complete.")
```

### backend/modules/m5_reviews.py

```python
# modules/m5_reviews.py
# PURPOSE: Mine review insights from marketplace listings via AI (no scraping of reviews directly).
# Uses the listing titles + ratings pattern to infer common issues.
# RUNS: Every 10 hours.
# OUTPUT: Writes to review_insights table.

import asyncio
from db import get_db
from ai_client import ai_analyze

REVIEW_PROMPT = """
You are a product quality analyst for Indian e-commerce.

Product: "{product_name}"
Category: "{category}"

Here are the marketplace listing titles and ratings for this product
(these reflect how sellers are positioning the product and what features they emphasise):
{listing_data}

Average rating across listings: {avg_rating}/5
Total reviews: {total_reviews}

Based on this data and your knowledge of this product category in the Indian market:

1. What are the most COMMON COMPLAINTS Indian buyers have about this type of product?
2. What FEATURES do buyers most commonly REQUEST or wish were better?
3. What IMPROVEMENTS would make this product significantly better?

Return ONLY this JSON:
{{
  "complaints": [
    {{"text": "specific complaint", "frequency": 7}},
    ...
  ],
  "feature_requests": [
    {{"text": "requested feature or improvement", "frequency": 5}},
    ...
  ],
  "improvements": [
    {{"text": "product improvement opportunity", "frequency": 4}},
    ...
  ]
}}
Max 8 complaints, 8 feature requests, 5 improvements. Frequency is 1-10.
"""


async def run():
    db = get_db()

    # Get products without review insights
    all_products = db.table("products").select("id, canonical_name, avg_rating, total_reviews, category_id").limit(40).execute().data
    mined_ids = set(
        r["product_id"] for r in db.table("review_insights").select("product_id").execute().data
    )
    to_mine = [p for p in all_products if p["id"] not in mined_ids][:20]

    if not to_mine:
        print("[m5] All products already mined.")
        return

    for product in to_mine:
        await asyncio.sleep(3)
        try:
            listings = (
                db.table("marketplace_listings")
                .select("listing_title, price, rating, review_count")
                .eq("product_id", product["id"])
                .limit(10)
                .execute()
                .data
            )
            category = (
                db.table("categories")
                .select("name")
                .eq("id", product["category_id"])
                .single()
                .execute()
                .data
            )
            listing_data = "\n".join([
                f"- [{l['rating']}★ {l['review_count']} reviews ₹{l['price']}] {l['listing_title']}"
                for l in listings
            ])

            insights = await ai_analyze(
                REVIEW_PROMPT.format(
                    product_name=product["canonical_name"],
                    category=category.get("name", "General"),
                    listing_data=listing_data or "No listings yet",
                    avg_rating=product.get("avg_rating", 0) or 0,
                    total_reviews=product.get("total_reviews", 0) or 0,
                )
            )

            for item in insights.get("complaints", []):
                db.table("review_insights").insert({
                    "product_id": product["id"],
                    "marketplace": "amazon",
                    "type": "complaint",
                    "text": item["text"],
                    "frequency": item.get("frequency", 1),
                }).execute()

            for item in insights.get("feature_requests", []):
                db.table("review_insights").insert({
                    "product_id": product["id"],
                    "marketplace": "amazon",
                    "type": "feature_request",
                    "text": item["text"],
                    "frequency": item.get("frequency", 1),
                }).execute()

            for item in insights.get("improvements", []):
                db.table("review_insights").insert({
                    "product_id": product["id"],
                    "marketplace": "amazon",
                    "type": "improvement",
                    "text": item["text"],
                    "frequency": item.get("frequency", 1),
                }).execute()

            print(f"[m5] Mined insights for: {product['canonical_name']}")

        except Exception as e:
            print(f"[m5] Error: {e}")
            continue

    print("[m5] Review mining complete.")
```

### backend/modules/m6_suppliers.py

```python
# modules/m6_suppliers.py
# PURPOSE: Search IndiaMART for suppliers of each product via httpx + AI analysis.
# RUNS: Every 8 hours.
# OUTPUT: Writes to suppliers table with supplier_confidence score.
# NOTE: IndiaMART scraping uses their search endpoint. Respect rate limits.

import asyncio
import httpx
import re
from bs4 import BeautifulSoup
from db import get_db
from ai_client import ai_bulk

HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
    "Accept-Language": "en-IN,en;q=0.9",
}

SUPPLIER_SCORE_PROMPT = """
You are evaluating suppliers for an Indian e-commerce reseller.

Product: "{product_name}"
Suppliers found on IndiaMART:
{supplier_data}

For each supplier, estimate:
- supplier_confidence (0-100): How reliable is this supplier likely to be?
  Consider: has rating info, has location info, has contact info, reasonable pricing, reasonable MOQ.

Also compute an overall sourcing_feasibility score (0-100) for this product:
- High = multiple good suppliers, reasonable MOQ (<100 units), healthy cost for resale margin

Return ONLY this JSON:
{{
  "sourcing_feasibility": 75,
  "suppliers": [
    {{
      "name": "supplier name",
      "location": "city, state",
      "estimated_cost": 150,
      "moq": 50,
      "confidence": 80
    }}
  ]
}}
"""


async def search_indiamart(product_name: str, client: httpx.AsyncClient) -> list[dict]:
    """Search IndiaMART for a product and return raw supplier data."""
    await asyncio.sleep(3)
    url = f"https://dir.indiamart.com/search.mp?ss={product_name.replace(' ', '+')}"
    try:
        resp = await client.get(url, headers=HEADERS, timeout=15, follow_redirects=True)
        if resp.status_code != 200:
            return []
        soup = BeautifulSoup(resp.text, "lxml")
        suppliers = []
        # IndiaMART product cards
        for card in soup.select(".lprice, .prd-name, .company-name")[:10]:
            text = card.get_text(strip=True)
            if text:
                suppliers.append({"raw_text": text[:200]})
        return suppliers
    except Exception as e:
        print(f"[m6] IndiaMART error for '{product_name}': {e}")
        return []


async def run():
    db = get_db()

    # Get products without suppliers
    all_products = db.table("products").select("id, canonical_name, avg_price").limit(40).execute().data
    sourced_ids = set(
        r["product_id"] for r in db.table("suppliers").select("product_id").execute().data
    )
    to_source = [p for p in all_products if p["id"] not in sourced_ids][:20]

    if not to_source:
        print("[m6] All products already have suppliers.")
        return

    async with httpx.AsyncClient() as client:
        for product in to_source:
            await asyncio.sleep(2)
            try:
                raw_suppliers = await search_indiamart(product["canonical_name"], client)

                # Use AI to parse and score suppliers
                supplier_data = "\n".join([s.get("raw_text", "") for s in raw_suppliers]) or "No suppliers found"

                result = await ai_bulk(
                    SUPPLIER_SCORE_PROMPT.format(
                        product_name=product["canonical_name"],
                        supplier_data=supplier_data,
                    )
                )

                for sup in result.get("suppliers", [])[:5]:
                    db.table("suppliers").insert({
                        "product_id": product["id"],
                        "supplier_name": sup.get("name", "Unknown Supplier"),
                        "location": sup.get("location", "India"),
                        "product_cost": sup.get("estimated_cost"),
                        "moq": sup.get("moq"),
                        "supplier_confidence": sup.get("confidence"),
                    }).execute()

                print(f"[m6] {product['canonical_name']} → {len(result.get('suppliers', []))} suppliers")

            except Exception as e:
                print(f"[m6] Error for '{product['canonical_name']}': {e}")
                continue

    print("[m6] Supplier search complete.")
```

### backend/modules/m7_profitability.py

```python
# modules/m7_profitability.py
# PURPOSE: Calculate profitability for each product using supplier costs + fee tables.
# AI determines the recommended marketplace and estimates the selling price.
# RUNS: Every 12 hours.
# OUTPUT: Upserts to profitability table.

import asyncio
from db import get_db
from ai_client import ai_bulk
from fee_tables import estimate_marketplace_fee

PROFIT_PROMPT = """
You are a profitability analyst for an Indian e-commerce reseller (Amazon/Flipkart/Meesho).

Product: "{product_name}"
Category: "{category}"

Market data:
- Average marketplace selling price: ₹{avg_price}
- Min price on marketplace: ₹{min_price}
- Max price on marketplace: ₹{max_price}
- Best supplier cost (estimated): ₹{supplier_cost}
- Minimum order quantity: {moq} units

Recommend the BEST marketplace and estimate profitability:
- Pick: amazon, flipkart, or meesho — whichever gives best margin for this product type
- Estimate a competitive selling price
- Estimate packaging cost (₹15-50 depending on product)
- Estimate advertising spend per unit (0-50₹ depending on competition)
- Estimate shipping to customer (₹30-80 depending on weight/size)

The marketplace fee will be computed separately. Focus on:
1. Which marketplace is best for this product type?
2. What is the right selling price to be competitive but profitable?

Return ONLY this JSON:
{{
  "recommended_marketplace": "amazon",
  "suggested_selling_price": 499,
  "packaging_cost": 25,
  "ads_cost_per_unit": 30,
  "shipping_cost": 40,
  "reasoning": "One sentence why this marketplace and price."
}}
"""


async def run():
    db = get_db()

    # Get products with suppliers but without profitability records
    all_products = db.table("products").select(
        "id, canonical_name, avg_price, min_price, max_price, category_id"
    ).limit(80).execute().data

    costed_ids = set(
        r["product_id"] for r in db.table("profitability").select("product_id").execute().data
    )
    to_calc = [p for p in all_products if p["id"] not in costed_ids][:40]

    if not to_calc:
        print("[m7] All products already have profitability data.")
        return

    for product in to_calc:
        await asyncio.sleep(2)
        try:
            # Get best supplier
            suppliers = (
                db.table("suppliers")
                .select("product_cost, moq, supplier_confidence")
                .eq("product_id", product["id"])
                .order("supplier_confidence", desc=True)
                .limit(1)
                .execute()
                .data
            )
            category = (
                db.table("categories")
                .select("name")
                .eq("id", product["category_id"])
                .single()
                .execute()
                .data
            )

            supplier_cost = suppliers[0]["product_cost"] if suppliers and suppliers[0]["product_cost"] else (
                (product["avg_price"] or 300) * 0.35  # Fallback: estimate 35% of market price
            )
            moq = suppliers[0]["moq"] if suppliers else 50

            result = await ai_bulk(
                PROFIT_PROMPT.format(
                    product_name=product["canonical_name"],
                    category=category.get("name", "General"),
                    avg_price=product.get("avg_price") or 0,
                    min_price=product.get("min_price") or 0,
                    max_price=product.get("max_price") or 0,
                    supplier_cost=round(supplier_cost, 2),
                    moq=moq,
                )
            )

            marketplace = result.get("recommended_marketplace", "amazon")
            selling_price = float(result.get("suggested_selling_price", product["avg_price"] or 399))
            packaging = float(result.get("packaging_cost", 20))
            ads = float(result.get("ads_cost_per_unit", 25))
            shipping = float(result.get("shipping_cost", 40))
            marketplace_fee = estimate_marketplace_fee(marketplace, selling_price)

            total_cost = supplier_cost + packaging + ads + shipping + marketplace_fee
            profit = selling_price - total_cost
            margin_pct = (profit / selling_price * 100) if selling_price > 0 else 0
            roi_pct = (profit / supplier_cost * 100) if supplier_cost > 0 else 0
            breakeven_qty = max(1, int(moq * (total_cost / selling_price))) if selling_price > 0 else moq

            profitability_score = min(100, max(0, int(margin_pct * 1.5)))

            db.table("profitability").upsert(
                {
                    "product_id": product["id"],
                    "marketplace": marketplace,
                    "supplier_cost": round(supplier_cost, 2),
                    "shipping_cost": shipping,
                    "marketplace_fee": marketplace_fee,
                    "packaging_cost": packaging,
                    "ads_cost": ads,
                    "total_cost": round(total_cost, 2),
                    "selling_price": selling_price,
                    "profit": round(profit, 2),
                    "margin_pct": round(margin_pct, 1),
                    "roi_pct": round(roi_pct, 1),
                    "breakeven_qty": breakeven_qty,
                    "profitability_score": profitability_score,
                    "ai_reasoning": result.get("reasoning", ""),
                },
                on_conflict="product_id",
            ).execute()

            print(f"[m7] {product['canonical_name']} → ₹{profit:.0f} profit | {margin_pct:.0f}% margin | {marketplace}")

        except Exception as e:
            print(f"[m7] Error: {e}")
            continue

    print("[m7] Profitability calculation complete.")
```

### backend/modules/m8_community.py

```python
# modules/m8_community.py
# PURPOSE: Scrape Reddit for product discussions and buying signals per category.
# RUNS: Every 10 hours.
# OUTPUT: Writes to community_posts and community_insights tables.

import asyncio
import praw
from db import get_db
from ai_client import ai_analyze
from modules.m1_category import get_active_categories
from config import REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET, REDDIT_USER_AGENT

CATEGORY_SUBREDDITS = {
    "Home Decor":       ["malelivingspace", "femalelivingspace", "IndiaHome", "india"],
    "Kitchen Tools":    ["Cooking", "india", "IndiaCooking"],
    "Personal Care":    ["SkincareAddiction", "india", "IndiaBeauty"],
    "Fitness":          ["fitness", "india", "IndianFitness"],
    "Office Supplies":  ["productivity", "battlestations", "india"],
    "Electronics":      ["gadgets", "india", "IndianGaming"],
    "Fashion":          ["india", "malefashionadvice", "femalefashionadvice"],
    "Baby Products":    ["IndiaMoms", "india", "Parenting"],
    "Pet Supplies":     ["india", "dogs", "cats"],
    "Sports":           ["india", "sports", "cricket"],
    "Travel":           ["india", "backpacking", "travel"],
    "Automotive":       ["india", "cars", "CarTalkIndia"],
    "Books":            ["india", "books", "IndiaBooks"],
    "Toys":             ["india", "boardgames", "Parenting"],
    "Gardening":        ["india", "IndoorGarden", "gardening"],
}

INSIGHT_PROMPT = """
You are a product opportunity researcher analysing Reddit posts for an Indian e-commerce seller.

Category: "{category}"

Reddit posts from Indian buyers and sellers:
{posts_text}

Identify:
1. PRODUCT GAPS — products people are looking for but can't find easily
2. COMPLAINTS — problems with products currently available
3. TRENDS — new products or product types gaining popularity
4. BUYING SIGNALS — posts showing clear intent to purchase

Return ONLY this JSON:
{{
  "product_gaps": [{{"text": "...", "confidence": 0.9}}],
  "complaints": [{{"text": "...", "confidence": 0.8}}],
  "trends": [{{"text": "...", "confidence": 0.7}}],
  "buying_signals": [{{"text": "...", "confidence": 0.8}}]
}}
Max 6 items per category. Confidence 0.0-1.0. Only items with confidence > 0.5.
"""


async def run():
    reddit = praw.Reddit(
        client_id=REDDIT_CLIENT_ID,
        client_secret=REDDIT_CLIENT_SECRET,
        user_agent=REDDIT_USER_AGENT,
    )
    db = get_db()
    categories = await get_active_categories()

    for cat in categories:
        subreddits = CATEGORY_SUBREDDITS.get(cat["name"], ["india", "onlineshopping"])
        all_posts = []

        for sub in subreddits:
            await asyncio.sleep(2)
            try:
                for post in reddit.subreddit(sub).search(
                    cat["name"] + " product", limit=12, sort="top", time_filter="month"
                ):
                    all_posts.append({
                        "title": post.title,
                        "text": post.selftext[:300],
                        "upvotes": post.score,
                        "url": post.url,
                        "subreddit": sub,
                    })
                    try:
                        db.table("community_posts").upsert(
                            {
                                "category_id": cat["id"],
                                "source": "reddit",
                                "subreddit": sub,
                                "title": post.title[:500],
                                "content": post.selftext[:500],
                                "upvotes": post.score,
                                "url": post.url,
                            },
                            on_conflict="url",
                        ).execute()
                    except Exception:
                        pass
            except Exception as e:
                print(f"[m8] Reddit error r/{sub}: {e}")

        if not all_posts:
            continue

        all_posts.sort(key=lambda x: x["upvotes"], reverse=True)
        posts_text = "\n".join([
            f"[{p['upvotes']}↑ r/{p['subreddit']}] {p['title']}: {p['text']}"
            for p in all_posts[:25]
        ])

        try:
            insights = await ai_analyze(
                INSIGHT_PROMPT.format(category=cat["name"], posts_text=posts_text)
            )
            for category_key, itype in [
                ("product_gaps", "product_gap"),
                ("complaints", "complaint"),
                ("trends", "trend"),
                ("buying_signals", "buying_signal"),
            ]:
                for item in insights.get(category_key, []):
                    db.table("community_insights").insert({
                        "category_id": cat["id"],
                        "type": itype,
                        "text": item["text"],
                        "confidence": item.get("confidence", 0.5),
                    }).execute()

            print(f"[m8] {cat['name']}: insights stored from {len(all_posts)} posts")

        except Exception as e:
            print(f"[m8] AI error for {cat['name']}: {e}")

    print("[m8] Community research complete.")
```

### backend/modules/m9_scoring.py

```python
# modules/m9_scoring.py
# PURPOSE: Score each product as an opportunity using AI with all collected signals.
# RUNS: Every 12 hours.
# OUTPUT: Upserts to opportunities table.

import asyncio
from db import get_db
from ai_client import ai_bulk

SCORE_PROMPT = """
You are scoring a product opportunity for an Indian e-commerce reseller on Amazon/Flipkart/Meesho.

PRODUCT: "{product_name}"
CATEGORY: "{category}"

COLLECTED SIGNALS:
- Google Trends demand score (0-100): {demand}
- Google Trends growth score (0-100): {growth}
- Marketplace average rating: {avg_rating}/5
- Number of marketplace competitors: {seller_count}
- Total marketplace reviews: {total_reviews}
- Profit margin: {margin_pct}%
- ROI: {roi_pct}%
- Number of suppliers found: {supplier_count}
- Avg supplier confidence score (0-100): {avg_supplier_conf}
- Review complaints count: {complaint_count}
- Community product gap signals: {gap_count}

Score this opportunity across these dimensions (all 0-100):
- demand_score: How strong is buyer demand?
- growth_score: Is demand growing?
- competition_score: How competitive is the market? HIGH = very competitive (BAD for seller). LOW = low competition (GOOD).
- profitability_score: How profitable is this? Based on margin and ROI.
- supplier_score: How easy is sourcing? Multiple reliable suppliers = high score.
- community_score: Are there unmet needs and buying signals from community?
- risk_score: Overall risk (0=very safe, 100=very risky). Consider: competition, supplier reliability, demand volatility.

Compute final_score using:
  final_score = demand_score + growth_score + profitability_score + supplier_score + community_score
                - competition_score - risk_score

Return ONLY this JSON:
{{
  "demand_score": 0,
  "growth_score": 0,
  "competition_score": 0,
  "profitability_score": 0,
  "supplier_score": 0,
  "community_score": 0,
  "risk_score": 0,
  "final_score": 0,
  "ai_reasoning": "One sentence summary of why this is or is not a good opportunity."
}}
"""


async def run():
    db = get_db()

    products = (
        db.table("products")
        .select("id, canonical_name, avg_rating, seller_count, total_reviews, category_id")
        .limit(200)
        .execute()
        .data
    )

    for product in products:
        await asyncio.sleep(1)
        try:
            trends = (
                db.table("product_terms")
                .select("demand_score, growth_score")
                .eq("id", db.table("products").select("product_term_id").eq("id", product["id"]).single().execute().data.get("product_term_id", ""))
                .single()
                .execute()
                .data
            ) if True else {}

            profit = (
                db.table("profitability")
                .select("margin_pct, roi_pct, profitability_score")
                .eq("product_id", product["id"])
                .single()
                .execute()
                .data
            )

            suppliers = (
                db.table("suppliers")
                .select("supplier_confidence")
                .eq("product_id", product["id"])
                .execute()
                .data
            )

            complaints = db.table("review_insights").select("id", count="exact").eq("product_id", product["id"]).eq("type", "complaint").execute()
            gaps = db.table("community_insights").select("id", count="exact").eq("category_id", product["category_id"]).eq("type", "product_gap").execute()

            category = (
                db.table("categories")
                .select("name")
                .eq("id", product["category_id"])
                .single()
                .execute()
                .data
            )

            avg_sup_conf = (
                sum(s["supplier_confidence"] or 0 for s in suppliers) / len(suppliers)
                if suppliers else 0
            )

            score = await ai_bulk(
                SCORE_PROMPT.format(
                    product_name=product["canonical_name"],
                    category=category.get("name", "General"),
                    demand=(trends or {}).get("demand_score", 0) or 0,
                    growth=(trends or {}).get("growth_score", 0) or 0,
                    avg_rating=product.get("avg_rating", 0) or 0,
                    seller_count=product.get("seller_count", 0) or 0,
                    total_reviews=product.get("total_reviews", 0) or 0,
                    margin_pct=(profit or {}).get("margin_pct", 0) or 0,
                    roi_pct=(profit or {}).get("roi_pct", 0) or 0,
                    supplier_count=len(suppliers),
                    avg_supplier_conf=round(avg_sup_conf, 1),
                    complaint_count=getattr(complaints, "count", 0) or 0,
                    gap_count=getattr(gaps, "count", 0) or 0,
                )
            )

            db.table("opportunities").upsert(
                {"product_id": product["id"], **score},
                on_conflict="product_id",
            ).execute()

            print(f"[m9] '{product['canonical_name']}' → score={score.get('final_score')}")

        except Exception as e:
            print(f"[m9] Error: {e}")
            continue

    print("[m9] Opportunity scoring complete.")
```

### backend/modules/m10_analyst.py

```python
# modules/m10_analyst.py
# PURPOSE: Generate full sourcing recommendations for top-ranked opportunities.
# RUNS: Daily at 2am IST.
# OUTPUT: Inserts into sourcing_recommendations table.

import asyncio
from db import get_db
from ai_client import ai_analyze

RECOMMENDATION_PROMPT = """
You are a senior e-commerce product strategist for India.
Generate a complete sourcing and launch recommendation for this product opportunity.

PRODUCT: "{product_name}"
CATEGORY: "{category}"
OPPORTUNITY SCORE: {score}/500

PROFITABILITY:
- Suggested selling price: ₹{selling_price}
- Estimated margin: {margin_pct}%
- Estimated ROI: {roi_pct}%
- Recommended marketplace: {marketplace}
- Total cost per unit: ₹{total_cost}

TOP SUPPLIERS (from IndiaMART search):
{suppliers_text}

USER COMPLAINTS ABOUT EXISTING PRODUCTS:
{complaints_text}

FEATURE REQUESTS FROM BUYERS:
{features_text}

COMMUNITY PRODUCT GAPS:
{gaps_text}

Generate a complete sourcing recommendation that helps an Indian reseller decide
whether to source and sell this product, and exactly how to do it.

Return ONLY this JSON:
{{
  "product_summary": "2-sentence summary of the product and opportunity",
  "target_customer": "Specific description of the ideal buyer",
  "suggested_price": 499,
  "estimated_margin_pct": 38,
  "recommended_marketplace": "amazon",
  "suggested_suppliers": [
    {{"name": "...", "location": "...", "estimated_cost": 150, "moq": 50}}
  ],
  "risk_assessment": "Key risks and how to mitigate them",
  "launch_recommendation": "Step-by-step how to launch this product",
  "branding_tip": "How to differentiate with packaging/branding",
  "full_recommendation": "Detailed 200-word sourcing and launch plan"
}}
"""


async def run():
    db = get_db()

    all_opps = (
        db.table("opportunities")
        .select("id, final_score, product_id")
        .order("final_score", desc=True)
        .limit(50)
        .execute()
        .data
    )

    existing_ids = set(
        r["opportunity_id"]
        for r in db.table("sourcing_recommendations").select("opportunity_id").execute().data
    )
    to_process = [o for o in all_opps if o["id"] not in existing_ids][:20]

    if not to_process:
        print("[m10] All top opportunities already have recommendations.")
        return

    for opp in to_process:
        await asyncio.sleep(3)
        try:
            product = (
                db.table("products")
                .select("canonical_name, category_id")
                .eq("id", opp["product_id"])
                .single()
                .execute()
                .data
            )
            category = (
                db.table("categories")
                .select("name")
                .eq("id", product["category_id"])
                .single()
                .execute()
                .data
            )
            profit = (
                db.table("profitability")
                .select("*")
                .eq("product_id", opp["product_id"])
                .single()
                .execute()
                .data
            ) or {}
            suppliers = (
                db.table("suppliers")
                .select("supplier_name, location, product_cost, moq")
                .eq("product_id", opp["product_id"])
                .order("supplier_confidence", desc=True)
                .limit(3)
                .execute()
                .data
            )
            insights = (
                db.table("review_insights")
                .select("type, text")
                .eq("product_id", opp["product_id"])
                .order("frequency", desc=True)
                .limit(20)
                .execute()
                .data
            )
            gaps = (
                db.table("community_insights")
                .select("text")
                .eq("category_id", product["category_id"])
                .eq("type", "product_gap")
                .limit(8)
                .execute()
                .data
            )

            complaints = [i["text"] for i in insights if i["type"] == "complaint"][:8]
            features = [i["text"] for i in insights if i["type"] == "feature_request"][:8]
            suppliers_text = "\n".join([
                f"- {s['supplier_name']} ({s['location']}) — ₹{s['product_cost']} | MOQ: {s['moq']}"
                for s in suppliers
            ]) or "No suppliers found yet — search IndiaMART manually"

            rec = await ai_analyze(
                RECOMMENDATION_PROMPT.format(
                    product_name=product["canonical_name"],
                    category=category.get("name", "General"),
                    score=opp.get("final_score", 0),
                    selling_price=profit.get("selling_price", 0),
                    margin_pct=profit.get("margin_pct", 0),
                    roi_pct=profit.get("roi_pct", 0),
                    marketplace=profit.get("marketplace", "amazon"),
                    total_cost=profit.get("total_cost", 0),
                    suppliers_text=suppliers_text,
                    complaints_text="\n".join(f"- {c}" for c in complaints) or "None yet",
                    features_text="\n".join(f"- {f}" for f in features) or "None yet",
                    gaps_text="\n".join(f"- {g['text']}" for g in gaps) or "None yet",
                )
            )

            db.table("sourcing_recommendations").insert(
                {"opportunity_id": opp["id"], **rec}
            ).execute()

            print(f"[m10] Recommendation generated for: {product['canonical_name']}")

        except Exception as e:
            print(f"[m10] Error: {e}")
            continue

    print("[m10] Sourcing recommendations complete.")
```

### backend/modules/m11_reports.py

```python
# modules/m11_reports.py
import json
from datetime import datetime, timedelta
from db import get_db


async def generate_daily():
    db = get_db()
    today = datetime.utcnow().date().isoformat()
    yesterday = (datetime.utcnow().date() - timedelta(days=1)).isoformat()

    top_opps = (
        db.table("opportunities")
        .select("final_score, product_id, products(canonical_name, avg_price, categories(name))")
        .order("final_score", desc=True)
        .limit(15)
        .execute()
        .data
    )

    new_products = (
        db.table("products")
        .select("canonical_name, avg_price, categories(name)")
        .gte("created_at", yesterday)
        .limit(30)
        .execute()
        .data
    )

    new_recs = (
        db.table("sourcing_recommendations")
        .select("product_summary, recommended_marketplace, estimated_margin_pct")
        .gte("generated_at", yesterday)
        .execute()
        .data
    )

    top_margins = (
        db.table("profitability")
        .select("margin_pct, roi_pct, marketplace, products(canonical_name)")
        .order("margin_pct", desc=True)
        .limit(10)
        .execute()
        .data
    )

    report = {
        "date": today,
        "type": "daily",
        "generated_at": datetime.utcnow().isoformat(),
        "summary": {
            "top_opportunity": top_opps[0] if top_opps else None,
            "new_products_count": len(new_products),
            "new_recommendations_count": len(new_recs),
        },
        "top_opportunities": top_opps,
        "new_products": new_products,
        "new_recommendations": new_recs,
        "top_margin_products": top_margins,
    }

    try:
        db.storage.from_("reports").upload(
            f"daily/{today}.json",
            json.dumps(report, indent=2, default=str).encode(),
            {"content-type": "application/json", "upsert": "true"},
        )
        print(f"[m11] Daily report stored: daily/{today}.json")
    except Exception as e:
        print(f"[m11] Storage error: {e}")
```

---

## SECTION 6 — BACKEND: API ROUTE FILES

### backend/api/categories.py

```python
# api/categories.py
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from db import get_db

router = APIRouter()


class CategoryCreate(BaseModel):
    name: str
    priority: Optional[int] = 5


class CategoryUpdate(BaseModel):
    enabled: Optional[bool] = None
    priority: Optional[int] = None


class SeedTermsPayload(BaseModel):
    terms: list[str]


@router.get("/")
def list_categories():
    res = get_db().table("categories").select("*, seed_terms(count)").order("priority", desc=True).execute()
    return res.data


@router.post("/")
def create_category(body: CategoryCreate):
    res = get_db().table("categories").insert({"name": body.name, "priority": body.priority}).execute()
    return res.data[0]


@router.patch("/{cat_id}")
def update_category(cat_id: str, body: CategoryUpdate):
    updates = {k: v for k, v in body.dict().items() if v is not None}
    res = get_db().table("categories").update(updates).eq("id", cat_id).execute()
    return res.data[0]


@router.post("/{cat_id}/seeds")
def add_seed_terms(cat_id: str, body: SeedTermsPayload):
    terms = [t.strip().lower() for t in body.terms if t.strip()][:500]
    if not terms:
        raise HTTPException(status_code=400, detail="No valid terms provided")
    rows = [{"term": t, "category_id": cat_id} for t in terms]
    inserted = 0
    for i in range(0, len(rows), 100):
        get_db().table("seed_terms").upsert(rows[i:i+100], on_conflict="term,category_id").execute()
        inserted += len(rows[i:i+100])
    return {"inserted": inserted}
```

### backend/api/products.py

```python
# api/products.py
from fastapi import APIRouter, Query
from typing import Optional
from db import get_db

router = APIRouter()


@router.get("/")
def list_products(
    category_id: Optional[str] = None,
    search: Optional[str] = None,
    min_reviews: Optional[int] = None,
    limit: int = Query(default=50, le=200),
    offset: int = 0,
):
    q = get_db().table("products").select("*, categories(name), profitability(margin_pct, selling_price, marketplace)")
    if category_id:
        q = q.eq("category_id", category_id)
    if search:
        q = q.ilike("canonical_name", f"%{search}%")
    if min_reviews:
        q = q.gte("total_reviews", min_reviews)
    res = q.order("total_reviews", desc=True).range(offset, offset + limit - 1).execute()
    return res.data


@router.get("/{product_id}")
def get_product(product_id: str):
    res = (
        get_db()
        .table("products")
        .select("*, categories(name), profitability(*), suppliers(*), review_insights(*), opportunities(*)")
        .eq("id", product_id)
        .single()
        .execute()
    )
    return res.data
```

### backend/api/opportunities.py

```python
# api/opportunities.py
from fastapi import APIRouter, Query
from typing import Optional
from db import get_db

router = APIRouter()


@router.get("/")
def list_opportunities(
    category_id: Optional[str] = None,
    min_score: Optional[float] = None,
    min_margin: Optional[float] = None,
    limit: int = Query(default=50, le=200),
    offset: int = 0,
):
    q = (
        get_db()
        .table("opportunities")
        .select(
            "*, "
            "products(canonical_name, avg_price, avg_rating, seller_count, category_id, categories(name)), "
            "products.profitability(margin_pct, roi_pct, selling_price, marketplace), "
            "sourcing_recommendations(product_summary, launch_recommendation, suggested_price)"
        )
        .order("final_score", desc=True)
        .range(offset, offset + limit - 1)
    )
    if min_score:
        q = q.gte("final_score", min_score)
    res = q.execute()
    data = res.data
    if category_id:
        data = [o for o in data if (o.get("products") or {}).get("category_id") == category_id]
    if min_margin:
        data = [o for o in data if ((o.get("products") or {}).get("profitability") or {}).get("margin_pct", 0) >= min_margin]
    return data


@router.get("/{opp_id}")
def get_opportunity(opp_id: str):
    res = (
        get_db()
        .table("opportunities")
        .select("*, products(*), sourcing_recommendations(*)")
        .eq("id", opp_id)
        .single()
        .execute()
    )
    return res.data
```

### backend/api/suppliers.py

```python
# api/suppliers.py
from fastapi import APIRouter
from typing import Optional
from db import get_db

router = APIRouter()


@router.get("/")
def list_suppliers(product_id: Optional[str] = None, limit: int = 50):
    q = get_db().table("suppliers").select("*, products(canonical_name)")
    if product_id:
        q = q.eq("product_id", product_id)
    res = q.order("supplier_confidence", desc=True).limit(limit).execute()
    return res.data
```

### backend/api/profitability.py

```python
# api/profitability.py
from fastapi import APIRouter
from pydantic import BaseModel
from db import get_db
from fee_tables import estimate_marketplace_fee

router = APIRouter()


class ManualCalc(BaseModel):
    product_name: str
    supplier_cost: float
    selling_price: float
    marketplace: str
    shipping_cost: float = 40
    packaging_cost: float = 20
    ads_cost: float = 25


@router.get("/")
def list_profitability(limit: int = 50):
    res = (
        get_db()
        .table("profitability")
        .select("*, products(canonical_name, categories(name))")
        .order("margin_pct", desc=True)
        .limit(limit)
        .execute()
    )
    return res.data


@router.post("/calculate")
def manual_calculate(body: ManualCalc):
    """Manual margin calculator for the dashboard."""
    marketplace_fee = estimate_marketplace_fee(body.marketplace, body.selling_price)
    total_cost = (
        body.supplier_cost + body.shipping_cost + body.packaging_cost
        + body.ads_cost + marketplace_fee
    )
    profit = body.selling_price - total_cost
    margin_pct = (profit / body.selling_price * 100) if body.selling_price > 0 else 0
    roi_pct = (profit / body.supplier_cost * 100) if body.supplier_cost > 0 else 0
    return {
        "product_name": body.product_name,
        "marketplace": body.marketplace,
        "supplier_cost": body.supplier_cost,
        "shipping_cost": body.shipping_cost,
        "packaging_cost": body.packaging_cost,
        "ads_cost": body.ads_cost,
        "marketplace_fee": round(marketplace_fee, 2),
        "total_cost": round(total_cost, 2),
        "selling_price": body.selling_price,
        "profit": round(profit, 2),
        "margin_pct": round(margin_pct, 1),
        "roi_pct": round(roi_pct, 1),
    }
```

### backend/api/community.py

```python
# api/community.py
from fastapi import APIRouter, Query
from typing import Optional
from db import get_db

router = APIRouter()


@router.get("/insights")
def get_insights(category_id: Optional[str] = None, type: Optional[str] = None, limit: int = Query(default=50)):
    q = get_db().table("community_insights").select("*, categories(name)")
    if category_id:
        q = q.eq("category_id", category_id)
    if type:
        q = q.eq("type", type)
    res = q.order("confidence", desc=True).limit(limit).execute()
    return res.data


@router.get("/posts")
def get_posts(category_id: Optional[str] = None, limit: int = 50):
    q = get_db().table("community_posts").select("*")
    if category_id:
        q = q.eq("category_id", category_id)
    res = q.order("upvotes", desc=True).limit(limit).execute()
    return res.data
```

### backend/api/reports.py

```python
# api/reports.py
from fastapi import APIRouter
from db import get_db
from datetime import datetime

router = APIRouter()


@router.get("/daily")
def get_daily_report():
    today = datetime.utcnow().date().isoformat()
    try:
        import json
        data = get_db().storage.from_("reports").download(f"daily/{today}.json")
        return json.loads(data)
    except Exception:
        return _live_report()


def _live_report():
    db = get_db()
    top_opps = (
        db.table("opportunities")
        .select("final_score, products(canonical_name, categories(name))")
        .order("final_score", desc=True)
        .limit(10)
        .execute()
        .data
    )
    return {"type": "live", "generated_at": datetime.utcnow().isoformat(), "top_opportunities": top_opps}
```

### backend/api/scheduler_status.py

```python
# api/scheduler_status.py
from fastapi import APIRouter
from db import get_db

router = APIRouter()


@router.get("/status")
def get_status():
    res = get_db().table("job_log").select("*").order("started_at", desc=True).limit(20).execute()
    return res.data
```

---

## SECTION 7 — FRONTEND SETUP

**Agent 2: Run these commands inside `frontend/` before writing any page files:**

```bash
npx create-next-app@14 . --typescript --tailwind --app --no-src-dir --eslint
npx shadcn-ui@latest init
npx shadcn-ui@latest add button card badge table tabs dialog select input label sheet progress
```

### MOBILE-RESPONSIVE DESIGN RULES — MANDATORY FOR ALL PAGES

Every page and component must follow these rules:

1. **Sidebar collapses on mobile** — on screens < 768px, sidebar becomes a bottom tab bar or hamburger drawer. Never a persistent sidebar on mobile.
2. **Tables become cards on mobile** — any table with > 3 columns must switch to a card layout on screens < 640px using `flex-col` inside a `sm:table-row` pattern.
3. **No horizontal scrolling** — every page must fit within 375px width without horizontal scroll.
4. **Touch targets** — all buttons and links must be at least 44px tall on mobile.
5. **Typography** — use `text-sm` on mobile, `text-base` on desktop. Never use `text-xs` for content.
6. **Padding** — `p-4` on mobile, `p-6 md:p-8` on desktop.
7. **Grid columns** — stat cards: `grid-cols-2 md:grid-cols-4`. Product cards: `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`.

### UI DESIGN RULES — MANDATORY

1. **Color palette**: White background, slate-900 sidebar, blue-600 primary actions, green for positive margins, red for negative, amber for medium.
2. **No decorative elements** — no gradients, no shadows except `shadow-sm`, no animations except loading spinners.
3. **Data density** — show as much data as possible per screen. Avoid large hero sections or empty space.
4. **Loading states** — every data-fetching component must show a skeleton loader, not a spinner-only state.
5. **Empty states** — every list/table must show an empty state with a clear action (e.g. "No categories yet — add your first category").

### frontend/lib/supabase.ts

```typescript
import { createClientComponentClient } from '@supabase/auth-helpers-nextjs'
export const createClient = () => createClientComponentClient()
```

### frontend/lib/utils.ts

```typescript
import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function getScoreColor(score: number) {
  if (score >= 250) return 'text-green-700 bg-green-50 border-green-200'
  if (score >= 150) return 'text-amber-700 bg-amber-50 border-amber-200'
  return 'text-red-700 bg-red-50 border-red-200'
}

export function getMarginColor(margin: number) {
  if (margin >= 35) return 'text-green-700'
  if (margin >= 20) return 'text-amber-700'
  return 'text-red-600'
}

export function formatCurrency(amount: number) {
  return `₹${amount.toLocaleString('en-IN')}`
}

export function formatPct(value: number) {
  return `${value.toFixed(1)}%`
}
```

### frontend/middleware.ts

```typescript
import { createMiddlewareClient } from '@supabase/auth-helpers-nextjs'
import { NextResponse } from 'next/server'
import type { NextRequest } from 'next/server'

export async function middleware(req: NextRequest) {
  const res = NextResponse.next()
  const supabase = createMiddlewareClient({ req, res })
  const { data: { session } } = await supabase.auth.getSession()
  const isAuthPage = req.nextUrl.pathname.startsWith('/login')
  if (!session && !isAuthPage) return NextResponse.redirect(new URL('/login', req.url))
  if (session && isAuthPage) return NextResponse.redirect(new URL('/', req.url))
  return res
}

export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.png$).*)'] }
```

---

## SECTION 8 — FRONTEND PAGES

**Build every page below. No placeholder stubs. All data from Supabase. All pages mobile-responsive.**

### app/(auth)/login/page.tsx

Centered login card. Fields: email, password. Button: "Sign In". Error display. Redirects to `/` on success. No registration form — single user only.

### app/(dashboard)/layout.tsx

**Desktop:** Fixed 240px sidebar (slate-900), main content `ml-60`.
**Mobile (< 768px):** Sidebar hidden. Bottom tab bar with 5 key icons: Home, Opportunities, Products, Suppliers, More. "More" opens a slide-up sheet with remaining links.
Use `usePathname()` to highlight active route. Sign-out button at bottom of sidebar / in "More" sheet.

### app/(dashboard)/page.tsx — Home

- Row of 4 stat cards: Total Products | Top Score | Avg Margin | Active Categories. `grid-cols-2 md:grid-cols-4`
- "Top 10 Opportunities" — `OpportunityCard` component in `grid-cols-1 sm:grid-cols-2 lg:grid-cols-3`
- "Best Margins Today" — horizontal scrollable row of `MarginBadge` chips
- "Scheduler Status" — last 3 job runs as `JobStatusChip` row
- All data from Supabase direct queries

### app/(dashboard)/opportunities/page.tsx

- Filter bar: Category dropdown | Min Score input | Min Margin input | Search
- **Desktop:** sortable table — Rank, Product, Category, Score, Margin, ROI, Marketplace, Action
- **Mobile:** card list — each card shows product name, score badge, margin, marketplace chip, "View" button
- Click/tap opens a full-screen sheet (on mobile) or dialog (on desktop) with complete sourcing recommendation
- Sourcing recommendation shows: product summary, target customer, suggested price, suppliers table, risk, launch steps, branding tip

### app/(dashboard)/products/page.tsx

- Search bar + category filter
- **Desktop:** table — Product, Category, Avg Price, Rating, Reviews, Sellers, Last Updated
- **Mobile:** card list
- Click opens product detail sheet: all marketplace data, profitability breakdown, review insights tabs

### app/(dashboard)/trends/page.tsx

- Grid of product term cards showing trend_score, demand_score, growth_score
- Each card has a `TrendSparkline` (12-week data if available)
- Filter by category
- Color-coded: green (trend_score ≥70), amber (40-69), red (<40)

### app/(dashboard)/suppliers/page.tsx

- Filter by category or product
- `SupplierCard` grid: supplier name, location, cost, MOQ, confidence badge
- "Copy Contact" button on each card

### app/(dashboard)/margins/page.tsx

- Top section: Interactive `MarginCalculator` component (manual calculation tool)
- Below: Table of all products sorted by margin_pct — Product, Marketplace, Cost, Price, Fee, Profit, Margin%, ROI%
- Margin column color-coded with `getMarginColor()`
- Export button (downloads as CSV using browser)

### app/(dashboard)/competition/page.tsx

- Table: Product | Seller Count | Avg Rating | Avg Reviews | Competition Score | Saturation
- Competition score color-coded: green = low competition (good), red = high competition (hard)
- Filter: show only "low competition" toggle

### app/(dashboard)/community/page.tsx

- Four tabs: Product Gaps | Complaints | Trends | Buying Signals
- Each tab: card list with text, confidence badge (%), category badge
- Filter by category dropdown

### app/(dashboard)/categories/page.tsx

- List of category cards: name, priority, enabled toggle, seed term count
- "Add Category" button → dialog
- Each card has "Add Seed Terms" button → dialog with textarea (max 500 lines, one per line)
- Live term counter as user types
- Submit calls `POST /api/categories/:id/seeds`

### app/(dashboard)/reports/page.tsx

- Toggle: Daily / Weekly view
- Report summary card: date, counts
- Top opportunities list
- New products discovered
- Top margin products table

### app/(dashboard)/scheduler/page.tsx

- Live table of last 20 job runs via Supabase realtime subscription on `job_log`
- Columns: Job, Status chip, Started, Duration, Message
- Auto-updates without refresh

---

## SECTION 9 — FRONTEND COMPONENTS

### components/Sidebar.tsx
Desktop sidebar + mobile bottom tab bar. See layout spec in Section 8.

### components/OpportunityCard.tsx
Props: `opportunity` (with nested product, profitability, sourcing_recommendation)
Shows: product name, category badge, final score (large, color-coded), margin%, marketplace chip, one-line summary. "View" button triggers parent `onSelect`.

### components/ProductCard.tsx
Props: `product` (with profitability)
Shows: canonical name, category, avg price, rating stars (1-5), review count, margin badge. Compact card suitable for grid layout.

### components/ScoreBadge.tsx
Props: `score` (number), `label?` (string)
Color-coded pill: ≥250 green "Strong", ≥150 amber "Good", <150 red "Weak". Shows numeric score.

### components/MarginBadge.tsx
Props: `margin` (number), `size?` ('sm'|'md')
Color-coded: ≥35% green "High", ≥20% amber "OK", <20% red "Low". Shows `${margin}%`.

### components/TrendSparkline.tsx
Props: `data` (number[])
Small Recharts LineChart. No axes. 120×40px. Green if growing, red if declining.

### components/JobStatusChip.tsx
Props: `status` ('running'|'success'|'error'), `jobName` (string), `duration?` (string)
Coloured chip with icon. running=blue+spinner, success=green+check, error=red+X.

### components/MarginCalculator.tsx
Interactive calculator for manual profitability analysis.
Fields: Product Name, Supplier Cost (₹), Selling Price (₹), Marketplace (dropdown: Amazon/Flipkart/Meesho), Shipping Cost (₹), Packaging Cost (₹), Ads Cost (₹).
On "Calculate" button: calls `POST /api/profitability/calculate`.
Results displayed instantly: Marketplace Fee, Total Cost, Profit, Margin%, ROI%.
Results color-coded by `getMarginColor()`.

### components/SupplierCard.tsx
Props: `supplier`
Shows: name, location pin icon + city, ₹cost, MOQ badge, confidence score bar. Compact card.

### components/CategorySeeder.tsx
Props: `categoryId`, `onSuccess`
Textarea for seed terms (one per line, max 500). Live count. Submit button. Success toast.

---

## SECTION 10 — SUPABASE CONFIG FILES

**Agent 3 creates these.**

### supabase/rls_policies.sql

```sql
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE seed_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE marketplace_listings ENABLE ROW LEVEL SECURITY;
ALTER TABLE review_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE profitability ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE community_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE sourcing_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE job_log ENABLE ROW LEVEL SECURITY;

-- Allow all ops for authenticated users only
DO $$
DECLARE
  tbl TEXT;
  tables TEXT[] := ARRAY['categories','seed_terms','product_terms','products',
    'marketplace_listings','review_insights','suppliers','profitability',
    'community_posts','community_insights','opportunities',
    'sourcing_recommendations','job_log'];
BEGIN
  FOREACH tbl IN ARRAY tables LOOP
    EXECUTE format(
      'CREATE POLICY "Auth users full access" ON %I FOR ALL USING (auth.role() = ''authenticated'')',
      tbl
    );
  END LOOP;
END $$;
```

### supabase/seed_categories.sql

```sql
INSERT INTO categories (name, priority, enabled) VALUES
  ('Home Decor', 10, true),
  ('Kitchen Tools', 10, true),
  ('Personal Care', 9, true),
  ('Fitness Equipment', 9, true),
  ('Office Supplies', 9, true),
  ('Electronics Accessories', 8, true),
  ('Fashion Accessories', 8, true),
  ('Baby Products', 8, true),
  ('Pet Supplies', 7, true),
  ('Sports & Outdoors', 7, true),
  ('Travel Accessories', 7, true),
  ('Automotive Accessories', 6, true),
  ('Books & Stationery', 6, true),
  ('Toys & Games', 6, true),
  ('Gardening', 5, true)
ON CONFLICT (name) DO NOTHING;
```

### README.md

Agent 3 writes README with these 7 sections:
1. What this is — POIP description
2. Prerequisites — Node 18+, Python 3.11+, Supabase, Anthropic key, Reddit API
3. Database setup — run schema.sql → rls_policies.sql → seed_categories.sql, create `reports` storage bucket, create one auth user
4. Backend setup — cd backend, pip install, copy .env.example → .env, fill values, uvicorn main:app --reload
5. Frontend setup — cd frontend, npm install, copy .env.local.example → .env.local, fill values, npm run dev
6. Deployment — Render (build/start commands, env vars, cron-job.org health ping), Vercel (root dir, env vars)
7. First run — add categories, add seed terms, verify /health, check /scheduler, wait for first job cycle

---

## SECTION 11 — AGENT COMPLETION CHECKLIST

### Agent 1 — Backend
- [ ] All files in `backend/` created with complete, runnable code — no placeholders
- [ ] `fee_tables.py` has accurate India marketplace fee estimates
- [ ] Every `async def run()` in all 11 modules is fully implemented
- [ ] `m3_marketplace.py` scrapes real Amazon India data with BeautifulSoup
- [ ] `m7_profitability.py` uses `fee_tables.py` for fee calculations
- [ ] Every external call has `try/except` and a `sleep()` before it
- [ ] No `asyncio.gather()` anywhere — all sequential
- [ ] `__init__.py` files exist in `modules/` and `api/`

### Agent 2 — Frontend
- [ ] All 11 dashboard pages complete with real Supabase data
- [ ] Every page is tested at 375px width — no horizontal overflow
- [ ] Sidebar collapses to bottom tab bar on mobile
- [ ] All tables have card-list fallback on mobile
- [ ] `MarginCalculator` sends to `POST /api/profitability/calculate` and displays results
- [ ] Scheduler page has Supabase realtime subscription on `job_log`
- [ ] `formatCurrency()` used for all ₹ values — never raw numbers
- [ ] All empty states show a helpful message + action

### Agent 3 — DB + Config
- [ ] `supabase/schema.sql` has all 13 tables with correct foreign keys and UNIQUE constraints
- [ ] `supabase/rls_policies.sql` covers all 13 tables
- [ ] `supabase/seed_categories.sql` inserts all 15 default categories
- [ ] Both `.env.example` files are complete and accurate
- [ ] `README.md` has all 7 sections with exact terminal commands

---

## SECTION 12 — CRITICAL RULES FOR ALL AGENTS

1. **Never write mock data.** Every page queries Supabase. Empty states with helpful messages are fine.

2. **Never use `asyncio.gather()`.** Memory limit on Render free tier is 512 MB. All scraping is sequential.

3. **Always wrap external calls in try/except.** pytrends, httpx, praw, and Anthropic all fail intermittently.

4. **Mandatory sleep intervals:**
   - Amazon scraping (httpx): `await asyncio.sleep(4)` — do not reduce
   - IndiaMART scraping (httpx): `await asyncio.sleep(3)`
   - pytrends: `time.sleep(12)` — mandatory, never reduce
   - Reddit (praw): `await asyncio.sleep(2)`
   - Anthropic API: `await asyncio.sleep(1)`

5. **All currency is ₹ (Indian Rupees).** Use `formatCurrency()` in frontend. Never show raw floats.

6. **Table names are sacred:** `categories`, `seed_terms`, `product_terms`, `products`, `marketplace_listings`, `review_insights`, `suppliers`, `profitability`, `community_posts`, `community_insights`, `opportunities`, `sourcing_recommendations`, `job_log`.

7. **Backend uses Supabase service key. Frontend uses anon key.** Never swap.

8. **Mobile first.** Write mobile CSS first (`p-4`, `text-sm`, `grid-cols-1`), then add `md:` and `lg:` breakpoints.

9. **Do not add features not listed in this document.** Scope creep breaks the build timeline. Add a `// NOTE:` comment if something seems missing and move on.
