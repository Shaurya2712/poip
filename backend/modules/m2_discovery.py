# STATUS: COMPLETE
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
