from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .core.config import settings
from .core import logging

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="talkymon",
    version="0.1.0"
)

# CORS 설정
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # 실제 운영 환경에서는 구체적인 도메인을 지정하세요
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.get("/")
async def root():
    return {"message": "talkymon이 정상적으로 실행 중입니다."}

@app.on_event("startup")
async def check_db_settings():
    logging.getLogger(__name__).info(f"DB URL (masked): postgresql+asyncpg://{settings.POSTGRES_USER}:***@{settings.POSTGRES_SERVER}:{settings.POSTGRES_PORT}/{settings.POSTGRES_DB}")

# 라우터 등록
# prefix(API 기본경로) : /api/v1
from .api.v1.endpoints import routes
app.include_router(routes.router, prefix="/api/v1", tags=["routes"])
