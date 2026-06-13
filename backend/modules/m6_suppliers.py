# STATUS: COMPLETE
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
