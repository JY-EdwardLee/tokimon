# app/services/chat_service.py
from sqlalchemy.ext.asyncio import AsyncSession
from ..models import ChatSession, ChatMessage

class ChatService:
    def __init__(self, db: AsyncSession):
        self.db = db

    async def create_session(self, user_id: str, monster_id: str) -> ChatSession:
        """새 채팅 세션 생성"""
        session = ChatSession(
            user_id=user_id,
            monster_id=monster_id
        )
        self.db.add(session)
        await self.db.commit()
        return session

    async def add_message(self, session_id: str, role: str, content: str) -> ChatMessage:
        """새 메시지 추가"""
        message = ChatMessage(
            session_id=session_id,
            role=role,
            content=content
        )
        self.db.add(message)
        await self.db.commit()
        return message