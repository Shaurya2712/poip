# STATUS: COMPLETE
# api/categories.py
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import Optional
from db import get_db

router = APIRouter()


class CategoryCreate(BaseModel):
    name: str
    priority: Optional[int] = 5


class CategoryUpdate(BaseModel):
    enabled: Optional[bool] = None
    priority: Optional[int] = None


class SeedTermsPayload(BaseModel):
    terms: list[str]


@router.get("/")
def list_categories():
    res = get_db().table("categories").select("*, seed_terms(count)").order("priority", desc=True).execute()
    return res.data


@router.post("/")
def create_category(body: CategoryCreate):
    res = get_db().table("categories").insert({"name": body.name, "priority": body.priority}).execute()
    return res.data[0]


@router.patch("/{cat_id}")
def update_category(cat_id: str, body: CategoryUpdate):
    updates = {k: v for k, v in body.dict().items() if v is not None}
    res = get_db().table("categories").update(updates).eq("id", cat_id).execute()
    return res.data[0]


@router.post("/{cat_id}/seeds")
def add_seed_terms(cat_id: str, body: SeedTermsPayload):
    terms = [t.strip().lower() for t in body.terms if t.strip()][:500]
    if not terms:
        raise HTTPException(status_code=400, detail="No valid terms provided")
    rows = [{"term": t, "category_id": cat_id} for t in terms]
    inserted = 0
    for i in range(0, len(rows), 100):
        get_db().table("seed_terms").upsert(rows[i:i+100], on_conflict="term,category_id").execute()
        inserted += len(rows[i:i+100])
    return {"inserted": inserted}
