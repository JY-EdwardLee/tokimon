from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .core.config import settings
import logging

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

# 앱 로드시 세팅할 내용
# 1) DB 설정 확인
@app.on_event("startup")
async def check_db_settings():
    logging.getLogger(__name__).info(f"DB URL (masked): postgresql+asyncpg://{settings.POSTGRES_USER}:***@{settings.POSTGRES_SERVER}:{settings.POSTGRES_PORT}/{settings.POSTGRES_DB}")

# 2) DB 테이블 생성
@app.on_event("startup")
async def init_db_tables():
    if settings.DEBUG or settings.TESTING:
        import app.models
        from app.db.database import create_tables
        await create_tables()

# 3) LLM 로드
@app.on_event("startup")
async def init_llm():
    if settings.DEBUG or settings.TESTING:
        from app.services.model_loader import get_llm
        get_llm()

# 라우터 등록
# prefix(API 기본경로) : /api/v1
from .api.v1.endpoints import chat, example
from .api.v1.db import health
app.include_router(health.router, prefix="/api/v1", tags=["health"])
app.include_router(chat.router, prefix="/api/v1", tags=["chat"])
app.include_router(example.router, prefix="/api/v1", tags=["example"])
