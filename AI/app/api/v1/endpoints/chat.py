# app/api/v1/endpoints/chat.py
from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from ....services.chat_service import ChatService
from ....services.model_loader import chat_completion
from ....db.base import get_db


router = APIRouter()

# 채팅
@router.post("/sessions/")
async def create_chat_session(
    user_id: str,
    monster_id: str,
    db: AsyncSession = Depends(get_db)
):
    service = ChatService(db)
    session = await service.create_session(user_id, monster_id)
    return {"session_id": session.id}

@router.post("/messages/")
async def send_message(
    session_id: str,
    content: str,
    role: str = "user",
    db: AsyncSession = Depends(get_db)
):
    service = ChatService(db)
    message = await service.add_message(session_id, role, content)
    response = chat_completion("", content)
    return {"message_id": message.id, "response": response}

@router.post("/test-chat/")
async def test_chat(
    content: str,
    db: AsyncSession = Depends(get_db)
):
    response = chat_completion("", content)
    return {"message": response}