# STATUS: COMPLETE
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
