# db/base.py
# 런타임 데이터베이스 연결 관리 (공통 DB연결, ORM 베이스)

from sqlalchemy.ext.asyncio import create_async_engine, AsyncSession
from sqlalchemy.orm import declarative_base, sessionmaker
from sqlalchemy.pool import NullPool
from ..core.config import settings

# SQLAlchemy 데이터베이스 URL
SQLALCHEMY_DATABASE_URL = settings.DATABASE_URL

# async engine 생성
engine = create_async_engine(
    SQLALCHEMY_DATABASE_URL,
    echo=settings.DEBUG,
    future=True,
    pool_pre_ping=True,
    poolclass=NullPool if settings.TESTING else None,
    connect_args={"server_settings": {"application_name": "talkymon"}},
)

# async session factory 생성
async_session_factory = sessionmaker(
    engine, 
    class_=AsyncSession, 
    expire_on_commit=False,
    autoflush=False
)

# 기본 모델
Base = declarative_base()

# 의존성 주입을 위한 함수
"""
읽기/쓰기 의존성 분리를 통해 commit 상황을 명확하게 관리
"""
# 1) read-only (기본)
async def get_db() -> AsyncSession:
    async with async_session_factory() as session:
        yield session  # 커밋/롤백 없음

# 2) write tx (쓰기 엔드포인트에서만 사용)
async def get_tx() -> AsyncSession:
    async with async_session_factory() as session:
        try:
            yield session
            # 변경이 있었던 경우에만 커밋 (간단 체크)
            if session.new or session.dirty or session.deleted:
                await session.commit()
        except:
            await session.rollback()
            raise
