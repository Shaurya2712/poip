# STATUS: COMPLETE
# api/scheduler_status.py
from fastapi import APIRouter, HTTPException, Header
from typing import Optional
from db import get_db
from config import BACKEND_SECRET
from scheduler import list_jobs, trigger_job

router = APIRouter()


@router.get("/status")
def get_status():
    res = get_db().table("job_log").select("*").order("started_at", desc=True).limit(20).execute()
    return res.data


@router.get("/jobs")
def get_jobs():
    return {"jobs": list_jobs()}


@router.post("/run/{job_name}")
def run_job_now(job_name: str, x_backend_secret: Optional[str] = Header(None)):
    """Manually trigger a scheduler job. Requires X-Backend-Secret header."""
    if not x_backend_secret or x_backend_secret != BACKEND_SECRET:
        raise HTTPException(status_code=401, detail="Unauthorized")
    result = trigger_job(job_name)
    if not result.get("ok"):
        status = 409 if "running" in result.get("error", "") else 400
        raise HTTPException(status_code=status, detail=result.get("error", "Failed"))
    return result
