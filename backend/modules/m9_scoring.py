# STATUS: COMPLETE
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
