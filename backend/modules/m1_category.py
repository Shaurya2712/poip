# STATUS: COMPLETE
# modules/m1_category.py
from db import get_db


async def get_active_categories() -> list[dict]:
    res = (
        get_db().table("categories")
        .select("*")
        .eq("enabled", True)
        .order("priority", desc=True)
        .execute()
    )
    return res.data


async def get_seed_terms(category_id: str) -> list[str]:
    res = (
        get_db().table("seed_terms")
        .select("term")
        .eq("category_id", category_id)
        .execute()
    )
    return [r["term"] for r in res.data]
