from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .core.config import settings
from .core.logging import setup_logging
import logging
import os
import json
import asyncio
from datetime import datetime, timezone, timedelta
from sqlalchemy import select, func as sa_func
import pydantic
import pydantic_settings

# 로깅 설정 초기화
setup_logging()

# Uvicorn 로거 사용 (uvicorn 출력에 함께 보이도록)
logger = logging.getLogger("uvicorn.error")

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="TOKIMON",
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
    return {"message": "TOKIMON이 정상적으로 실행 중입니다."}

# 앱 로드시 세팅할 내용
# 1) DB 설정 확인
@app.on_event("startup")
async def check_db_settings():
    # Pydantic 버전 및 설정 확인 로그
    msg_versions = (
        f"Pydantic version: {getattr(pydantic, '__version__', 'unknown')}, "
        f"pydantic-settings version: {getattr(pydantic_settings, '__version__', 'unknown')}"
    )
    msg_settings = "Injected settings (redacted): " + json.dumps(settings.redacted(), ensure_ascii=False)
    msg_db = (
        f"DB URL (masked): postgresql+asyncpg://{settings.POSTGRES_USER}:***@{settings.POSTGRES_SERVER}:{settings.POSTGRES_PORT}/{settings.POSTGRES_DB}"
    )
    # uvicorn 로거로 출력
    logger.info(msg_versions)
    logger.info(msg_settings)
    logger.info(msg_db)

# 2) DB 테이블 생성 (개발환경에서만)
@app.on_event("startup")
async def init_db_tables():
    if settings.DEBUG or settings.TESTING:
        # 개발환경에서는 마이그레이션을 자동 실행
        try:
            import subprocess
            import os
            # Docker 환경에서는 alembic 직접 실행
            result = subprocess.run(
                ["alembic", "upgrade", "head"],
                cwd=os.path.dirname(os.path.dirname(__file__)),
                capture_output=True,
                text=True
            )
            if result.returncode == 0:
                logging.getLogger(__name__).info("Database migration completed successfully")
            else:
                logging.getLogger(__name__).warning(f"Migration failed: {result.stderr}")
                # 마이그레이션 실패 시 폴백으로 create_tables 실행
                import app.models
                from app.db.database import create_tables
                await create_tables()
                logging.getLogger(__name__).info("Fallback: Created tables using SQLAlchemy metadata")
        except Exception as e:
            logging.getLogger(__name__).warning(f"Migration error: {e}")
            # 에러 시 폴백
            import app.models
            from app.db.database import create_tables
            await create_tables()
            logging.getLogger(__name__).info("Fallback: Created tables using SQLAlchemy metadata")

# 3) 모델 풀 초기화
@app.on_event("startup")
async def init_model_pool():
    """모델 풀 초기화 - Cute 모델만 미리 로드"""
    if settings.DEBUG or settings.TESTING:
        from app.services.model_pool import model_pool
        import asyncio
        
        # 백그라운드에서 병렬 모델 로드
        async def preload_models():
            try:
                # 1단계: 핵심 모델 우선 로드
                print("🚀 1단계: 핵심 모델 로드 시작...")
                await model_pool.get_model(1)  # cute 모델 (가장 인기)
                print("✅ Cute 모델 로드 완료")
                
                # 2단계: 나머지 모델들 병렬 로드 (더 빠름)
                print("🚀 2단계: 나머지 모델들 병렬 로드 시작...")
                
                # 병렬로 모델 로드 (ThreadPoolExecutor 활용)
                import concurrent.futures
                with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
                    # 2개씩 병렬 로드
                    future_default = executor.submit(lambda: asyncio.run(model_pool.get_model(0)))
                    future_cold = executor.submit(lambda: asyncio.run(model_pool.get_model(2)))
                    
                    # 완료 대기
                    concurrent.futures.wait([future_default, future_cold])
                    print("✅ Default, Cold 모델 로드 완료")
                
                # 3단계: 마지막 모델
                await model_pool.get_model(3)  # sosim 모델
                print("✅ Sosim 모델 로드 완료")
                
                print("🎉 모든 모델 로드 완료!")
                
            except Exception as e:
                print(f"❌ 모델 미리 로드 실패: {e}")
        
        # 비동기 백그라운드 태스크로 실행
        asyncio.create_task(preload_models())

# 4) 자동 데이터셋 내보내기 (백그라운드 태스크)
@app.on_event("startup")
async def start_auto_exporter():
    if getattr(settings, "EXPORT_AUTO_ENABLED", False):
        # fire-and-forget background task
        asyncio.create_task(_auto_export_loop())

# ------------------------
# 자동 데이터셋 내보내기 (백그라운드 태스크)
# ------------------------
async def _auto_export_loop():
    """규칙적으로 페어 데이터를 스캔후 임계값 초과시 내보내기 동작"""
    if not getattr(settings, "EXPORT_AUTO_ENABLED", False):
        return
    from app.db.base import async_session_factory
    from app.models.memory import UserMonsterPair, ChatMessage, ChatSession
    from app.services.dataset_exporter import export_pair_dataset

    min_interval = getattr(settings, "EXPORT_MIN_INTERVAL_MIN", 60)
    min_new = getattr(settings, "EXPORT_MIN_NEW_MESSAGES", 50)
    out_dir = getattr(settings, "EXPORT_OUT_DIR", "data/datasets")
    max_file_bytes = getattr(settings, "EXPORT_MAX_FILE_BYTES", None)
    poll_seconds = max(15, min_interval * 60 // 3)  # check multiple times within the interval

    while True:
        try:
            async with async_session_factory() as db:
                # 페어 데이터를 스캔
                pairs = (await db.execute(UserMonsterPair.__table__.select())).fetchall()
                for row in pairs:
                    pair_id = row[0]  # 첫번째 컬럼에 있는 pair_id 선언언

                    # manifest에서 baseline과 마지막 내보낸 시간을 확인
                    pair_dir = os.path.join(out_dir, "pairs", str(pair_id))
                    manifest_path = os.path.join(pair_dir, "manifest.json")
                    baseline = None
                    last_export_ts = None
                    if os.path.exists(manifest_path):
                        try:
                            with open(manifest_path, "r", encoding="utf-8") as f:
                                man = json.load(f)
                                baseline = man.get("last_message_id")
                                last_export = man.get("last_export")
                                if last_export:
                                    last_export_ts = datetime.strptime(last_export, "%Y%m%d_%H%M%S").replace(tzinfo=timezone.utc)
                        except Exception:
                            baseline = None
                            last_export_ts = None

                    # interval을 지키기 위해
                    if last_export_ts is not None:
                        now_utc = datetime.now(timezone.utc)
                        if now_utc - last_export_ts < timedelta(minutes=min_interval):
                            continue

                    # baseline 이후에 새로 생성된 메시지의 개수를 확인
                    q = (
                        select(sa_func.count())
                        .select_from(
                            ChatMessage.__table__.join(
                                ChatSession.__table__,
                                ChatMessage.session_id == ChatSession.id,
                            )
                        )
                        .where(ChatSession.pair_id == pair_id)
                    )
                    if baseline is not None:
                        q = q.where(ChatMessage.id > baseline)
                    new_count = (await db.execute(q)).scalar_one() or 0

                    if new_count >= min_new:
                        # 데이터셋 내보내기 시도도
                        try:
                            await export_pair_dataset(
                                db,
                                pair_id=str(pair_id),
                                out_base_dir=out_dir,
                                since_message_id=None,
                                include_system=True,
                                include_pair_summary=False,
                                hard_cap_messages=None,
                                max_file_bytes=max_file_bytes,
                            )
                        except Exception as e:
                            logging.getLogger(__name__).warning(f"auto export failed for pair {pair_id}: {e}")
        except Exception as outer:
            logging.getLogger(__name__).warning(f"auto export loop error: {outer}")

        await asyncio.sleep(poll_seconds)


# 라우터 등록
# prefix(API 기본경로) : /api/v1
from .api.v1.endpoints import chat
from .api.v1.db import health
from .api.v1 import debug
app.include_router(health.router, prefix="/api/v1", tags=["health"])
app.include_router(chat.router, prefix="/api/v1", tags=["chat"])
app.include_router(debug.router, prefix="/api/v1", tags=["debug"])