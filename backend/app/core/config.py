from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parents[3]
load_dotenv(ROOT_DIR / ".env")


class Settings:
    app_name: str = os.getenv("APP_NAME", "crm-sfa")
    app_env: str = os.getenv("APP_ENV", "development")
    database_url: str = os.getenv(
        "DATABASE_URL",
        "postgresql+psycopg://crm_sfa:crm_sfa_dev@localhost:5432/crm_sfa",
    )
    redis_url: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    web_public_base_url: str = os.getenv("WEB_PUBLIC_BASE_URL", "http://127.0.0.1:3000")
    demo_tenant_name: str = "Smart Home CRM Demo Tenant"


settings = Settings()
