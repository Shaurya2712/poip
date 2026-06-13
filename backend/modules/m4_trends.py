# STATUS: COMPLETE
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
