# STATUS: COMPLETE
# modules/m8_community.py
# PURPOSE: Scrape Reddit for product discussions and buying signals per category.
# RUNS: Every 10 hours.
# OUTPUT: Writes to community_posts and community_insights tables.

import asyncio
import praw
from db import get_db
from ai_client import ai_analyze
from modules.m1_category import get_active_categories
from config import REDDIT_CLIENT_ID, REDDIT_CLIENT_SECRET, REDDIT_USER_AGENT, reddit_configured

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
    if not reddit_configured():
        print("[m8] Reddit credentials not configured — skipping community research.")
        return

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
