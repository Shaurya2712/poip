# STATUS: COMPLETE
# api/products.py
from fastapi import APIRouter, Query
from typing import Optional
from db import get_db

router = APIRouter()


@router.get("/")
def list_products(
    category_id: Optional[str] = None,
    search: Optional[str] = None,
    min_reviews: Optional[int] = None,
    limit: int = Query(default=50, le=200),
    offset: int = 0,
):
    q = get_db().table("products").select("*, categories(name), profitability(margin_pct, selling_price, marketplace)")
    if category_id:
        q = q.eq("category_id", category_id)
    if search:
        q = q.ilike("canonical_name", f"%{search}%")
    if min_reviews:
        q = q.gte("total_reviews", min_reviews)
    res = q.order("total_reviews", desc=True).range(offset, offset + limit - 1).execute()
    return res.data


@router.get("/{product_id}")
def get_product(product_id: str):
    res = (
        get_db()
        .table("products")
        .select("*, categories(name), profitability(*), suppliers(*), review_insights(*), opportunities(*)")
        .eq("id", product_id)
        .single()
        .execute()
    )
    return res.data
