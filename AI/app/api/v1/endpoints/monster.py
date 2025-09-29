# app/api/v1/endpoints/monster.py
from fastapi import APIRouter, Depends, Query, Body
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel, Field
from ....services.session_service import SessionService
from ....services.memory_service import MemoryService
from ....services.conversation_service import ConversationService
from ....services.model_loader import chat_completion
from ....db.base import get_db
from typing import Literal, Optional


router = APIRouter()

# 의존성 주입을 위한 헬퍼 함수들
def get_session_service(db: AsyncSession = Depends(get_db)) -> SessionService:
    return SessionService(db)

def get_memory_service(db: AsyncSession = Depends(get_db)) -> MemoryService:
    return MemoryService(db)

def get_conversation_service(
    session_service: SessionService = Depends(get_session_service),
    memory_service: MemoryService = Depends(get_memory_service)
) -> ConversationService:
    return ConversationService(session_service, memory_service)

# 유저-몬스터 페어 수정
@router.put(
    "/monster/pairs/",
    summary="몬스터 페어 정보 수정",
    description=(
        "몬스터 페어 정보를 수정합니다."
    ),
    response_description="몬스터 페어의 메타데이터를 반환합니다.",
)
async def get_or_create_pair(
    external_monster_id: str = Query(..., description="몬스터 ID", example="2"),
    external_user_id: str = Query(..., description="몬스터 ID", example="2"),
    monster_name: str | None = Query(None, description="몬스터 표시 이름", example="아르고스"),
    speech_style: int | None = Query(None, description="몬스터의 발화 스타일 \n 0: 기본 \n 1: 귀엽 \n 2: 냉소 \n 3: 소심", example=1),
    session_service: SessionService = Depends(get_session_service)
):
    pair = await session_service.get_or_create_pair(external_user_id, external_monster_id)

    await session_service.update_pair(pair.id, monster_name, speech_style=speech_style)
       
    return {
        "user_id": external_user_id,
        "monster_id": external_monster_id,
        "monster_name": monster_name,
        "speech_style": speech_style
    }
