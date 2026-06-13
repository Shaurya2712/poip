# STATUS: COMPLETE
# api/suppliers.py
from fastapi import APIRouter
from typing import Optional
from db import get_db

router = APIRouter()


@router.get("/")
def list_suppliers(product_id: Optional[str] = None, limit: int = 50):
    q = get_db().table("suppliers").select("*, products(canonical_name)")
    if product_id:
        q = q.eq("product_id", product_id)
    res = q.order("supplier_confidence", desc=True).limit(limit).execute()
    return res.data
