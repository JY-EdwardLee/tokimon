# app/services/memory_service.py
import asyncio
from typing import List, Optional
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import ChatMessage, StSummarySessionCurrent, StSummaryPairCurrent
from .utils import (
    update_session_summary,
    update_pair_summary,
    build_user_pattern,
    get_latest_user_pattern,
    get_session_summary,
    get_pair_summary,
)


class MemoryService:
    """메모리, 요약, 패턴 학습 전담 서비스"""
    
    def __init__(self, db: AsyncSession):
        self.db = db

    async def get_session_summary(self, session_id: str) -> Optional[StSummarySessionCurrent]:
        """세션 요약 조회"""
        return await get_session_summary(self.db, session_id)

    async def get_pair_summary(self, pair_id: int) -> Optional[StSummaryPairCurrent]:
        """페어 요약 조회"""
        return await get_pair_summary(self.db, pair_id)

    async def get_user_pattern(self, pair_id: int):
        """사용자 패턴 조회"""
        return await get_latest_user_pattern(self.db, pair_id)

    async def update_session_summary(self, session_id: str) -> None:
        """세션 요약 업데이트"""
        await update_session_summary(self.db, session_id)
    
    async def update_pair_summary(self, pair_id: int) -> None:
        """페어 요약 업데이트"""
        await update_pair_summary(self.db, pair_id)
    
    async def build_user_pattern(self, pair_id: int, recent_msgs: List[ChatMessage]) -> None:
        """사용자 패턴 학습"""
        await build_user_pattern(self.db, pair_id, recent_msgs)

    async def background_update_tasks(self, pair_id: int, session_id: str, 
                                    recent_msgs: List[ChatMessage], type: Optional[str] = None) -> None:
        """백그라운드에서 실행되는 패턴/요약 업데이트 작업들"""
        # 새로운 DB 세션 생성 (기존 세션이 닫혔을 수 있음)
        from ..db.base import async_session_factory
        
        async with async_session_factory() as background_db:
            try:
                print(f"Background update started for pair_id={pair_id}, session_id={session_id}, type={type}")
                
                # 패턴 업데이트, 세션 요약, 페어 요약을 병렬로 실행
                if not type:  # 유저와 대화할 때만 유저 패턴 업데이트
                    results = await asyncio.gather(
                        build_user_pattern(background_db, pair_id, recent_msgs),
                        update_session_summary(background_db, session_id),
                        update_pair_summary(background_db, pair_id),
                        return_exceptions=True
                    )
                    print(f"Background update results: {results}")
                elif type == "debate":  # 토론일 때는 해당 세션의 요약만 업데이트
                    results = await asyncio.gather(
                        update_session_summary(background_db, session_id),
                        return_exceptions=True
                    )
                    print(f"Background update results (debate): {results}")
                elif type == "blind_date":  # 소개팅일 때는 유저 패턴 업데이트하지 않음
                    results = await asyncio.gather(
                        update_session_summary(background_db, session_id),
                        return_exceptions=True
                    )
                    print(f"Background update results (blind_date): {results}")
                    
                print("Background update completed successfully")
                    
            except Exception as e:
                print(f"Background update tasks failed: {e}")
                import traceback
                print(f"Traceback: {traceback.format_exc()}")
