import logging
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.database import init_db
from app.routers import portfolio, holdings, funds, predictions, ai, trading, scheduler as sched_router

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(name)s] %(levelname)s: %(message)s",
)

logger = logging.getLogger("main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Initialize database tables
    init_db()

    # Start background scheduler for auto data refresh and predictions
    from app.services.scheduler import start_scheduler, shutdown_scheduler
    start_scheduler()
    logger.info("Background scheduler started")

    yield

    # Gracefully stop scheduler
    shutdown_scheduler()
    logger.info("Background scheduler stopped")


app = FastAPI(
    title="量化基金助手",
    description="个人基金持仓可视化与预测系统",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(portfolio.router)
app.include_router(holdings.router)
app.include_router(funds.router)
app.include_router(predictions.router)
app.include_router(ai.router)
app.include_router(trading.router)
app.include_router(sched_router.router)


@app.get("/api/health")
def health_check():
    from app.services.scheduler import scheduler as sched
    return {
        "status": "ok",
        "message": "量化基金助手运行中",
        "scheduler_running": sched.running,
    }
