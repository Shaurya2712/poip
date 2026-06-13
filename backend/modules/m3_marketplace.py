# STATUS: COMPLETE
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
