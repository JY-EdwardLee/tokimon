# app/api/v1/endpoints/chat.py
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from ....services.chat_service import ChatService
from ....services.model_loader import chat_completion
from ....db.base import get_db


router = APIRouter()

# 유저-몬스터 페어 조회/생성
@router.post("/pairs/", summary="유저-몬스터 페어 조회/생성")
async def get_or_create_pair(
    user_id: str,
    monster_id: str,
    monster_name: str = None,
    user_nickname: str = None,
    monster_traits: str = None,
    db: AsyncSession = Depends(get_db)
):
    service = ChatService(db)
    pair = await service.get_or_create_pair(user_id, monster_id, monster_name, user_nickname, monster_traits)
    return {
        "pair_id": pair.id,
        "user_id": pair.external_user_id,
        "monster_id": pair.external_monster_id,
        "monster_name": pair.monster_name,
        "user_nickname": pair.user_nickname,
        "monster_traits": pair.monster_traits
    }

# 세션 생성하기
@router.post("/sessions/", summary="세션 생성하기")
async def create_chat_session(
    user_id: str,
    monster_id: str,
    session_id: str = None,
    monster_name: str = None,
    user_nickname: str = None,
    monster_traits: str = None,
    type: str = "default",
    argument: str | None = None,
    topic: str | None = None,
    db: AsyncSession = Depends(get_db)
):
    service = ChatService(db) # ChatService 인스턴스 생성 + db 연결
    session = await service.create_session(
        user_id,
        monster_id,
        session_id,
        monster_name,
        user_nickname,
        monster_traits,
        type=type,
        argument=argument,
        topic=topic,
    ) # 세션 생성
    return {"session_id": session.id, "type": type, "argument": argument}

# 메시지 보내기
@router.post("/messages/", summary="메시지 보내기")
async def send_message(
    session_id: str,
    content: str,
    role: str = "user",
    db: AsyncSession = Depends(get_db)
):
    
    service = ChatService(db)
    response = await service.add_message(session_id, role, content)
    return {"message_id": response.id, "response": response.content}

# 토론 주장을 전송
@router.post("/arguments/", summary="토론 주장을 전송")
async def send_argument(
    session_id: str,
    argument: str,
    db: AsyncSession = Depends(get_db)
):
    service = ChatService(db)
    response = await service.add_monster_message(session_id, argument)
    return {"message_id": response.id, "argument": response.content}

# 테스트용
@router.post("/test-chat/", summary="테스트용")
async def test_chat(
    content: str,
):
    response = chat_completion("테스트 입니다. '마이크쳌~' 이라고 말해주세요.", content)
    return {"message": response}