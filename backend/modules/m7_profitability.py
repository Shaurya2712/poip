# STATUS: COMPLETE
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
