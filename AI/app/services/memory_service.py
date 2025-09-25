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
    
    # 클래스 레벨에서 동시성 제어를 위한 락 관리
    _update_locks = {}
    _lock_manager_lock = asyncio.Lock()
    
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

    @classmethod
    async def _get_update_lock(cls, key: str) -> asyncio.Lock:
        """특정 키에 대한 업데이트 락을 가져오거나 생성"""
        async with cls._lock_manager_lock:
            if key not in cls._update_locks:
                cls._update_locks[key] = asyncio.Lock()
            return cls._update_locks[key]

    async def background_update_tasks(self, pair_id: int, session_id: str, 
                                    recent_msgs: List[ChatMessage], type: Optional[str] = None) -> None:
        """백그라운드에서 실행되는 패턴/요약 업데이트 작업들"""
        # 새로운 DB 세션 생성 (기존 세션이 닫혔을 수 있음)
        from ..db.base import async_session_factory
        
        # 동시성 제어를 위한 락 획득
        session_lock = await self._get_update_lock(f"session_{session_id}")
        pair_lock = await self._get_update_lock(f"pair_{pair_id}")
        
        async with async_session_factory() as background_db:
            try:
                print(f"Background update started for pair_id={pair_id}, session_id={session_id}, type={type}")
                
                # 순차적으로 업데이트 (동시성 충돌 방지)
                results = []
                
                if not type:  # 유저와 대화할 때만 유저 패턴 업데이트
                    # 1. 사용자 패턴 업데이트 (pair_id 기반)
                    async with pair_lock:
                        try:
                            await build_user_pattern(background_db, pair_id, recent_msgs)
                            results.append("pattern_updated")
                        except Exception as e:
                            results.append(f"pattern_error: {e}")
                    
                    # 2. 세션 요약 업데이트
                    async with session_lock:
                        try:
                            await update_session_summary(background_db, session_id)
                            results.append("session_summary_updated")
                        except Exception as e:
                            results.append(f"session_summary_error: {e}")
                    
                    # 3. 페어 요약 업데이트
                    async with pair_lock:
                        try:
                            await update_pair_summary(background_db, pair_id)
                            results.append("pair_summary_updated")
                        except Exception as e:
                            results.append(f"pair_summary_error: {e}")
                            
                elif type in ["debate", "blind_date"]:  # 특수 타입일 때는 세션 요약만
                    async with session_lock:
                        try:
                            await update_session_summary(background_db, session_id)
                            results.append("session_summary_updated")
                        except Exception as e:
                            results.append(f"session_summary_error: {e}")
                
                print(f"Background update results: {results}")
                print("Background update completed successfully")
                    
            except Exception as e:
                print(f"Background update tasks failed: {e}")
                import traceback
                print(f"Traceback: {traceback.format_exc()}")
