# STATUS: COMPLETE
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
