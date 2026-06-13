# STATUS: COMPLETE
# config.py
import os
from dotenv import load_dotenv

load_dotenv()

SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_KEY")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY")
GEMMA_MODEL_BULK = os.getenv("GEMMA_MODEL_BULK", "gemma-4-26b-a4b-it")
GEMMA_MODEL_ANALYZE = os.getenv("GEMMA_MODEL_ANALYZE", "gemma-4-31b-it")
GEMMA_CONTEXT_TOKENS = int(os.getenv("GEMMA_CONTEXT_TOKENS", "262144"))
GEMMA_MAX_OUTPUT_TOKENS = int(os.getenv("GEMMA_MAX_OUTPUT_TOKENS", "16384"))
REDDIT_CLIENT_ID = os.getenv("REDDIT_CLIENT_ID")
REDDIT_CLIENT_SECRET = os.getenv("REDDIT_CLIENT_SECRET")
REDDIT_USER_AGENT = os.getenv("REDDIT_USER_AGENT", "POIP/1.0")
BACKEND_SECRET = os.getenv("BACKEND_SECRET", "changeme")
ENV = os.getenv("ENV", "development")


def reddit_configured() -> bool:
    """True when real Reddit API credentials are present (optional integration)."""
    client_id = (REDDIT_CLIENT_ID or "").strip()
    client_secret = (REDDIT_CLIENT_SECRET or "").strip()
    if not client_id or not client_secret:
        return False
    placeholders = {"your_reddit_client_id", "your_reddit_client_secret"}
    if client_id.lower() in placeholders or client_secret.lower() in placeholders:
        return False
    return True


for var_name, var_val in [
    ("SUPABASE_URL", SUPABASE_URL),
    ("SUPABASE_SERVICE_KEY", SUPABASE_SERVICE_KEY),
    ("GEMINI_API_KEY", GEMINI_API_KEY),
]:
    if not var_val:
        raise EnvironmentError(f"Missing required env var: {var_name}")
