# STATUS: COMPLETE
# scheduler.py
import threading
import asyncio
import logging
from datetime import datetime
from apscheduler.schedulers.background import BackgroundScheduler
from apscheduler.triggers.interval import IntervalTrigger
from apscheduler.triggers.cron import CronTrigger
from db import get_db

logger = logging.getLogger(__name__)
_job_lock = threading.Lock()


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
        return
    started = datetime.utcnow()
    log_job(job_name, "running", "started", started_at=started)
    try:
        asyncio.run(coro_factory())
        finished = datetime.utcnow()
        log_job(job_name, "success", "completed", started_at=started, finished_at=finished)
    except Exception as e:
        finished = datetime.utcnow()
        logger.error(f"Job {job_name} failed: {e}")
        log_job(job_name, "error", str(e), started_at=started, finished_at=finished)
    finally:
        _job_lock.release()


def start_scheduler():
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

    s = BackgroundScheduler(timezone="Asia/Kolkata")

    # Every 6h: expand product terms via AI
    s.add_job(
        lambda: run_job("product_discovery", m2_run),
        IntervalTrigger(hours=6), id="product_discovery",
        next_run_time=datetime.now()
    )
    # Every 5h: scrape marketplace listings
    s.add_job(
        lambda: run_job("marketplace_scrape", m3_run),
        IntervalTrigger(hours=5), id="marketplace_scrape"
    )
    # Every 6h: Google Trends scoring
    s.add_job(
        lambda: run_job("trend_analysis", m4_run),
        IntervalTrigger(hours=6), id="trend_analysis"
    )
    # Every 10h: mine reviews
    s.add_job(
        lambda: run_job("review_mining", m5_run),
        IntervalTrigger(hours=10), id="review_mining"
    )
    # Every 8h: IndiaMART supplier search
    s.add_job(
        lambda: run_job("supplier_search", m6_run),
        IntervalTrigger(hours=8), id="supplier_search"
    )
    # Every 12h: recalculate profitability
    s.add_job(
        lambda: run_job("profitability_calc", m7_run),
        IntervalTrigger(hours=12), id="profitability_calc"
    )
    # Every 10h: Reddit community research
    s.add_job(
        lambda: run_job("community_research", m8_run),
        IntervalTrigger(hours=10), id="community_research"
    )
    # Every 12h: rescore all opportunities
    s.add_job(
        lambda: run_job("opportunity_scoring", m9_run),
        IntervalTrigger(hours=12), id="opportunity_scoring"
    )
    # Daily 2am IST: generate sourcing recommendations for top 20
    s.add_job(
        lambda: run_job("sourcing_recommendations", m10_run),
        CronTrigger(hour=2, minute=0, timezone="Asia/Kolkata"), id="sourcing_recs"
    )
    # Daily 3am IST: daily report
    s.add_job(
        lambda: run_job("daily_report", generate_daily),
        CronTrigger(hour=3, minute=0, timezone="Asia/Kolkata"), id="daily_report"
    )

    s.start()
    logger.info("APScheduler started. All POIP jobs registered.")
