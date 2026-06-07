import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "AI Job Application Agent SaaS"
    SECRET_KEY: str = "your-super-secret-jwt-signing-key-here"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440  # 1 day

    # Database
    DATABASE_URL: str = "sqlite:///./job_agent.db"

    # LLM Settings
    GEMINI_API_KEY: str = ""
    OPENAI_API_KEY: str = ""
    USE_MOCK_AI: bool = True  # Fallback to smart rule-based mock matching if keys are missing

    # Daily Application Controller Limits
    MAX_APPLICATIONS_PER_DAY: int = 50
    MAX_SAME_COMPANY_PER_DAY: int = 3
    MAX_FAILURES_BEFORE_PAUSE: int = 10

    # Scrapers
    DISCOVERY_PAGES: list[str] = [
        "greenhouse", "lever", "workday", "ashby", "smartrecruiters", "linkedin"
    ]

    class Config:
        env_file = ".env"
        extra = "ignore"

settings = Settings()
