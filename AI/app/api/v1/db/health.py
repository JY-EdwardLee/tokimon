from fastapi import APIRouter, HTTPException
from sqlalchemy import text
from app.db.base import engine

router = APIRouter()

# 헬스체크
@router.get("/health")
async def health_check():
    return {"status": "ok"}

@router.get("/ping")
async def ping():
    try:
        async with engine.connect() as conn:
            # SELECT 1
            ok = await conn.execute(text("SELECT 1"))
            one = ok.scalar()

            # DB 버전 확인 (선택)
            ver_row = await conn.execute(text("SELECT version()"))
            version = ver_row.scalar()

        return {"status": "ok", "select1": one, "version": version}
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"db_error: {type(e).__name__}: {e}")