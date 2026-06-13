# STATUS: COMPLETE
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
