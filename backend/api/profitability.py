# STATUS: COMPLETE
# api/profitability.py
from fastapi import APIRouter
from pydantic import BaseModel
from db import get_db
from fee_tables import estimate_marketplace_fee

router = APIRouter()


class ManualCalc(BaseModel):
    product_name: str
    supplier_cost: float
    selling_price: float
    marketplace: str
    shipping_cost: float = 40
    packaging_cost: float = 20
    ads_cost: float = 25


@router.get("/")
def list_profitability(limit: int = 50):
    res = (
        get_db()
        .table("profitability")
        .select("*, products(canonical_name, categories(name))")
        .order("margin_pct", desc=True)
        .limit(limit)
        .execute()
    )
    return res.data


@router.post("/calculate")
def manual_calculate(body: ManualCalc):
    """Manual margin calculator for the dashboard."""
    marketplace_fee = estimate_marketplace_fee(body.marketplace, body.selling_price)
    total_cost = (
        body.supplier_cost + body.shipping_cost + body.packaging_cost
        + body.ads_cost + marketplace_fee
    )
    profit = body.selling_price - total_cost
    margin_pct = (profit / body.selling_price * 100) if body.selling_price > 0 else 0
    roi_pct = (profit / body.supplier_cost * 100) if body.supplier_cost > 0 else 0
    return {
        "product_name": body.product_name,
        "marketplace": body.marketplace,
        "supplier_cost": body.supplier_cost,
        "shipping_cost": body.shipping_cost,
        "packaging_cost": body.packaging_cost,
        "ads_cost": body.ads_cost,
        "marketplace_fee": round(marketplace_fee, 2),
        "total_cost": round(total_cost, 2),
        "selling_price": body.selling_price,
        "profit": round(profit, 2),
        "margin_pct": round(margin_pct, 1),
        "roi_pct": round(roi_pct, 1),
    }
