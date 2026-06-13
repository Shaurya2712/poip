# STATUS: COMPLETE
# scheduler.py
import threading
import asyncio
import logging
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from apscheduler.triggers.cron import CronTrigger
from db import get_db

logger = logging.getLogger(__name__)
_job_lock = threading.Lock()
_scheduler: BackgroundScheduler | None = None
IST = ZoneInfo("Asia/Kolkata")

# Manual trigger registry — populated in start_scheduler()
JOB_REGISTRY: dict[str, callable] = {}

JOB_LABELS: dict[str, str] = {
    "product_discovery": "Product Discovery",
    "marketplace_scrape": "Marketplace Scrape",
    "trend_analysis": "Trend Analysis",
    "review_mining": "Review Mining",
    "supplier_search": "Supplier Search",
    "profitability_calc": "Profitability Calc",
    "community_research": "Community Research",
    "opportunity_scoring": "Opportunity Scoring",
    "sourcing_recommendations": "Sourcing Recommendations",
    "daily_report": "Daily Report",
}


def log_job(job_name, status, message="", started_at=None, finished_at=None):
    try:
        row = {"job_name": job_name, "status": status, "message": str(message)[:500]}
        if started_at:
            row["started_at"] = started_at.isoformat()
        if finished_at:
            row["finished_at"] = finished_at.isoformat()
        get_db().table("job_log").insert(row).execute()
    except Exception as e:
        logger.error(f"Failed to log job: {e}")


def run_job(job_name: str, coro_factory):
    """Acquires global lock — only one job runs at a time. No parallel scraping."""
    if not _job_lock.acquire(blocking=False):
        logger.info(f"Skipping {job_name} — another job is running")
        return False
    started = datetime.utcnow()
    log_job(job_name, "running", "started", started_at=started)
    try:
        asyncio.run(coro_factory())
        finished = datetime.utcnow()
        log_job(job_name, "success", "completed", started_at=started, finished_at=finished)
        return True
    except Exception as e:
        finished = datetime.utcnow()
        logger.error(f"Job {job_name} failed: {e}")
        log_job(job_name, "error", str(e), started_at=started, finished_at=finished)
        return False
    finally:
        _job_lock.release()


def list_jobs() -> list[dict]:
    return [
        {"id": job_id, "label": JOB_LABELS.get(job_id, job_id)}
        for job_id in JOB_REGISTRY
    ]


def trigger_job(job_name: str) -> dict:
    """Queue a job to run in a background thread (for manual / API triggers)."""
    if job_name not in JOB_REGISTRY:
        return {"ok": False, "error": f"Unknown job: {job_name}"}
    if _job_lock.locked():
        return {"ok": False, "error": "Another job is already running"}

    threading.Thread(
        target=lambda: run_job(job_name, JOB_REGISTRY[job_name]),
        daemon=True,
    ).start()
    return {"ok": True, "job_name": job_name, "message": f"Job '{job_name}' started"}


def _run_startup_discovery():
    """Run product discovery after boot so redeploys produce job_log entries immediately."""
    import time
    time.sleep(5)
    if "product_discovery" in JOB_REGISTRY:
        logger.info("Running startup product_discovery job")
        run_job("product_discovery", JOB_REGISTRY["product_discovery"])


def start_scheduler():
    global _scheduler
    from modules.m2_discovery import run as m2_run
    from modules.m3_marketplace import run as m3_run
    from modules.m4_trends import run as m4_run
    from modules.m5_reviews import run as m5_run
    from modules.m6_suppliers import run as m6_run
    from modules.m7_profitability import run as m7_run
    from modules.m8_community import run as m8_run
    from modules.m9_scoring import run as m9_run
    from modules.m10_analyst import run as m10_run
    from modules.m11_reports import generate_daily

    JOB_REGISTRY.clear()
    JOB_REGISTRY.update({
        "product_discovery": m2_run,
        "marketplace_scrape": m3_run,
        "trend_analysis": m4_run,
        "review_mining": m5_run,
        "supplier_search": m6_run,
        "profitability_calc": m7_run,
        "community_research": m8_run,
        "opportunity_scoring": m9_run,
        "sourcing_recommendations": m10_run,
        "daily_report": generate_daily,
    })

    now = datetime.now(IST)
    job_defaults = {
        # Render free tier sleeps — allow missed jobs to run after wake/redeploy
        "misfire_grace_time": 86400,
        "coalesce": True,
        "max_instances": 1,
    }

    s = BackgroundScheduler(timezone=IST, job_defaults=job_defaults)

    s.add_job(
        lambda: run_job("product_discovery", m2_run),
        IntervalTrigger(hours=6),
        id="product_discovery",
        next_run_time=now,
    )
    s.add_job(
        lambda: run_job("marketplace_scrape", m3_run),
        IntervalTrigger(hours=5),
        id="marketplace_scrape",
        next_run_time=now + timedelta(minutes=2),
    )
    s.add_job(
        lambda: run_job("trend_analysis", m4_run),
        IntervalTrigger(hours=6),
        id="trend_analysis",
        next_run_time=now + timedelta(minutes=4),
    )
    s.add_job(
        lambda: run_job("review_mining", m5_run),
        IntervalTrigger(hours=10),
        id="review_mining",
        next_run_time=now + timedelta(minutes=6),
    )
    s.add_job(
        lambda: run_job("supplier_search", m6_run),
        IntervalTrigger(hours=8),
        id="supplier_search",
        next_run_time=now + timedelta(minutes=8),
    )
    s.add_job(
        lambda: run_job("profitability_calc", m7_run),
        IntervalTrigger(hours=12),
        id="profitability_calc",
        next_run_time=now + timedelta(minutes=10),
    )
    s.add_job(
        lambda: run_job("community_research", m8_run),
        IntervalTrigger(hours=10),
        id="community_research",
        next_run_time=now + timedelta(minutes=12),
    )
    s.add_job(
        lambda: run_job("opportunity_scoring", m9_run),
        IntervalTrigger(hours=12),
        id="opportunity_scoring",
        next_run_time=now + timedelta(minutes=14),
    )
    s.add_job(
        lambda: run_job("sourcing_recommendations", m10_run),
        CronTrigger(hour=2, minute=0, timezone=IST),
        id="sourcing_recs",
    )
    s.add_job(
        lambda: run_job("daily_report", generate_daily),
        CronTrigger(hour=3, minute=0, timezone=IST),
        id="daily_report",
    )

    _scheduler = s
    s.start()
    logger.info("APScheduler started. All POIP jobs registered.")

    threading.Thread(target=_run_startup_discovery, daemon=True).start()
