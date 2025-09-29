# db/database.py
# 데이터베이스 관리 (데이터베이스 생성, 삭제, 테이블 생성) *1회성

import asyncio
from sqlalchemy.ext.asyncio import create_async_engine
from sqlalchemy.sql import text
from ..core.config import settings

async def create_database():
    """데이터베이스 생성(데이터베이스가 없을 경우)"""
    # 데이터베이스 연결
    temp_engine = create_async_engine(
        f"postgresql+asyncpg://{settings.POSTGRES_USER}:{settings.POSTGRES_PASSWORD}@{settings.POSTGRES_SERVER}:{settings.POSTGRES_PORT}/postgres",
        isolation_level="AUTOCOMMIT"
    )
    
    async with temp_engine.connect() as conn:
        # 데이터베이스 존재 확인
        result = await conn.execute(
            text("SELECT 1 FROM pg_database WHERE datname = :dbname"),
            {"dbname": settings.POSTGRES_DB}
        )
        db_exists = result.scalar()
        
        if not db_exists:
            # 데이터베이스 생성
            await conn.execute(
                text(f"CREATE DATABASE {settings.POSTGRES_DB}")
            )
            print(f"Created database: {settings.POSTGRES_DB}")
    
    await temp_engine.dispose()

async def drop_database():
    """데이터베이스 삭제(테스트용)"""
    # 데이터베이스 연결
    temp_engine = create_async_engine(
        f"postgresql+asyncpg://{settings.POSTGRES_USER}:{settings.POSTGRES_PASSWORD}@{settings.POSTGRES_SERVER}:{settings.POSTGRES_PORT}/postgres",
        isolation_level="AUTOCOMMIT"
    )
    
    async with temp_engine.connect() as conn:
        # 데이터베이스 연결 끊기
        await conn.execute(
            text("""
            SELECT pg_terminate_backend(pg_stat_activity.pid)
            FROM pg_stat_activity
            WHERE pg_stat_activity.datname = :dbname
            AND pid <> pg_backend_pid();
            """),
            {"dbname": settings.POSTGRES_DB}
        )
        
        # 데이터베이스 삭제
        await conn.execute(
            text(f"DROP DATABASE IF EXISTS {settings.POSTGRES_DB}")
        )
        print(f"Dropped database: {settings.POSTGRES_DB}")
    
    await temp_engine.dispose()

async def create_tables():
    """데이터베이스 테이블 생성"""
    # 모든 모델을 명시적으로 임포트하여 메타데이터에 등록
    from app.models.user import UserMirror, MonsterMirror
    from app.models.memory import (
        UserMonsterPair, ChatSession, ChatMessage, 
        StSummarySessionCurrent, StSummarySessionHistory, StSummaryPairCurrent,
        UserPattern
    )
    from .base import Base, engine
    
    async with engine.begin() as conn:
        # 1. 먼저 필요한 시퀀스들을 생성
        print("Creating required sequences...", flush=True)
        await conn.execute(text("CREATE SEQUENCE IF NOT EXISTS chat_session_id_seq"))
        
        # 2. 테이블 생성
        print("Creating database tables...", flush=True)
        await conn.run_sync(Base.metadata.create_all)
        
        # 3. 시퀀스 소유권 설정 (테이블이 생성된 후)
        try:
            await conn.execute(text("ALTER SEQUENCE chat_session_id_seq OWNED BY chat_session.id"))
        except Exception as e:
            print(f"Warning: Could not set sequence ownership: {e}", flush=True)
    
    print("Created database tables successfully", flush=True)

async def reset_database():
    """데이터베이스 초기화(데이터베이스 삭제 후 재생성)"""
    await drop_database()
    await create_database()
    await create_tables()

if __name__ == "__main__":
    # Example usage
    import asyncio
    
    async def main():
        # 주석을 해제하여 실행할 함수를 선택
        # await create_database()
        # await drop_database()
        # await create_tables()
        # await reset_database()
        pass
    
    asyncio.run(main())
