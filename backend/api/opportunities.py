# STATUS: COMPLETE
# api/opportunities.py
from fastapi import APIRouter, Query
from typing import Optional
from db import get_db

router = APIRouter()


@router.get("/")
def list_opportunities(
    category_id: Optional[str] = None,
    min_score: Optional[float] = None,
    min_margin: Optional[float] = None,
    limit: int = Query(default=50, le=200),
    offset: int = 0,
):
    q = (
        get_db()
        .table("opportunities")
        .select(
            "*, "
            "products(canonical_name, avg_price, avg_rating, seller_count, category_id, categories(name)), "
            "products.profitability(margin_pct, roi_pct, selling_price, marketplace), "
            "sourcing_recommendations(product_summary, launch_recommendation, suggested_price)"
        )
        .order("final_score", desc=True)
        .range(offset, offset + limit - 1)
    )
    if min_score:
        q = q.gte("final_score", min_score)
    res = q.execute()
    data = res.data
    if category_id:
        data = [o for o in data if (o.get("products") or {}).get("category_id") == category_id]
    if min_margin:
        data = [o for o in data if ((o.get("products") or {}).get("profitability") or {}).get("margin_pct", 0) >= min_margin]
    return data


@router.get("/{opp_id}")
def get_opportunity(opp_id: str):
    res = (
        get_db()
        .table("opportunities")
        .select("*, products(*), sourcing_recommendations(*)")
        .eq("id", opp_id)
        .single()
        .execute()
    )
    return res.data
