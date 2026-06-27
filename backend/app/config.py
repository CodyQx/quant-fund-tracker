from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str = "sqlite:///./quant.db"
    host: str = "127.0.0.1"
    port: int = 8000

    # AI / LLM settings
    ai_api_url: str = ""
    ai_api_key: str = ""
    ai_model: str = "Qwen3-235B-A22B-Instruct-2507"

    # Email / SMTP settings
    smtp_host: str = "smtp.126.com"
    smtp_port: int = 465
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = ""
    notification_email: str = ""

    class Config:
        env_file = ".env"


settings = Settings()
