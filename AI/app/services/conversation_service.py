# app/services/conversation_service.py
import asyncio
import logging
from typing import Optional, List

from ..models import ChatMessage, ChatSession
from ..core.config import settings
from .model_loader import chat_completion
from .utils import (
    get_session_type_argument_topic_theme,
    insert_message,
    get_session,
    get_recent_messages,
    build_system_context,
    build_user_prompt,
    get_session_type_argument_topic_theme,
)
from .session_service import SessionService
from .memory_service import MemoryService

logger = logging.getLogger(__name__)


class ConversationService:
    """대화 처리 및 LLM 호출 전담 서비스"""
    
    def __init__(self, session_service: SessionService, memory_service: MemoryService):
        self.session_service = session_service
        self.memory_service = memory_service
        # 백그라운드 작업 참조 유지를 위한 집합
        self._background_tasks = set()

    async def add_message(self, session_id: str, role: str, content: str) -> ChatMessage:
        """사용자 메시지 처리 및 AI 응답 생성"""
        # 1) 세션 존재 확인 (FK 위반 방지)
        try:
            session = await get_session(self.session_service.db, session_id)
        except Exception as e:
            logger.error(f"알수 없는 세션 ID: {session_id}. Error: {str(e)}")
            raise
        
        # 2) 사용자 메시지 저장
        await insert_message(self.session_service.db, session_id, role="user", content=content)

        # 3) 컨텍스트 로딩
        session_summary = await self.memory_service.get_session_summary(session_id)
        pair_summary = await self.memory_service.get_pair_summary(session.pair_id)
        recent_msgs = await get_recent_messages(self.session_service.db, session_id, limit=settings.MEMORY_MAX_TURNS)
        type, argument, topic, monster_profile, theme = await get_session_type_argument_topic_theme(self.session_service.db, session_id)
        print(f"[DEBUG] type: {type}", flush=True)
        # 페어 정보 가져오기 (몬스터 개성 정보)
        pair_info = await self.session_service.get_pair_info(session.pair_id)
        print(f"[DEBUG] pair_info: {pair_info}", flush=True)
        # 4) 프롬프트 구성
        user_pattern = await self.memory_service.get_user_pattern(session.pair_id)
        print(f"[DEBUG] user_pattern: {user_pattern}", flush=True)
        
        system_ctx = build_system_context(pair_summary, session_summary, recent_msgs, user_pattern, pair_info, type)
        user_prompt = build_user_prompt(recent_msgs, content, speech_style=pair_info['speech_style'])
        
        print(f"[DEBUG] system_ctx length: {system_ctx}", flush=True)
        print(f"[DEBUG] user_prompt: {user_prompt}", flush=True)
        
        # 5) LLM 호출
        try:
            assistant_text = await chat_completion(system=system_ctx, user=user_prompt, speech_style=pair_info['speech_style'])
            print(f"[DEBUG] LLM response: {assistant_text[:200]}...", flush=True)
        except Exception as e:
            print(f"[ERROR] LLM 호출 실패: {e}", flush=True)
            assistant_text = f"죄송합니다. 현재 응답을 생성할 수 없습니다. (오류: {str(e)})"
        
        # 6) 어시스턴트 메시지 저장
        assistant_msg = await insert_message(self.session_service.db, session_id, role="assistant", content=assistant_text)

        # 7) 요약/패턴 업데이트를 백그라운드에서 비동기 처리
        if type == "FRIEND":
            return assistant_msg
        
        background_task = asyncio.create_task(
            self.memory_service.background_update_tasks(session.pair_id, session_id, recent_msgs, None)
        )
        
        # 백그라운드 작업 참조 유지
        self._background_tasks.add(background_task)
        
        # 태스크 완료 후 자동 정리를 위한 콜백 추가
        def task_done_callback(task):
            try:
                # 집합에서 제거
                self._background_tasks.discard(task)
                
                if task.exception():
                    print(f"[USER] Background task failed: {task.exception()}", flush=True)
                else:
                    print(f"[USER] Background update tasks completed successfully", flush=True)
            except Exception as e:
                print(f"[USER] Task callback error: {e}", flush=True)
        
        background_task.add_done_callback(task_done_callback)

        return assistant_msg

    async def add_monster_message(self, session_id: str, content: str, 
                                type: Optional[str] = None, argument: Optional[str] = None) -> ChatMessage:
        """몬스터 간의 대화를 생성하고 저장"""
        # 1) 세션 존재 확인 후 몬스터 메시지 저장
        session = await get_session(self.session_service.db, session_id)
        await insert_message(self.session_service.db, session_id, role="user", content=content)

        # 2) 컨텍스트 로딩
        session_summary = await self.memory_service.get_session_summary(session_id)
        pair_summary = await self.memory_service.get_pair_summary(session.pair_id)
        recent_msgs = await get_recent_messages(self.session_service.db, session_id, limit=settings.MEMORY_MAX_TURNS)
        
        type, argument, topic, monster_profile, theme = await get_session_type_argument_topic_theme(self.session_service.db, session_id)

        # 페어 정보 가져오기 (몬스터 개성 정보)
        pair_info = await self.session_service.get_pair_info(session.pair_id)
        
        # 3) 프롬프트 구성
        user_pattern = await self.memory_service.get_user_pattern(session.pair_id)
        system_ctx = build_system_context(pair_summary, session_summary, recent_msgs, user_pattern, 
                                        pair_info, type, argument, topic, monster_profile, theme)
        user_prompt = build_user_prompt(recent_msgs, content, pair_info['speech_style'])
        print(f"[DEBUG] system_ctx length: {system_ctx}", flush=True)
        print(f"[DEBUG] user_prompt: {user_prompt}", flush=True)
        # 4) LLM 호출
        assistant_text = await chat_completion(system=system_ctx, user=user_prompt, speech_style=pair_info['speech_style'], type=type)
        
        # 5) 몬스터 메시지 저장
        assistant_msg = await insert_message(self.session_service.db, session_id, role="assistant", content=assistant_text)

        # 6) 요약/패턴 업데이트를 백그라운드에서 비동기 처리
        background_task = asyncio.create_task(
            self.memory_service.background_update_tasks(session.pair_id, session_id, recent_msgs, type)
        )
        
        # 백그라운드 작업 참조 유지
        self._background_tasks.add(background_task)
        
        # 태스크 완료 후 자동 정리를 위한 콜백 추가
        def task_done_callback(task):
            try:
                # 집합에서 제거
                self._background_tasks.discard(task)
                
                if task.exception():
                    print(f"[MONSTER] Background task failed: {task.exception()}", flush=True)
                else:
                    print(f"[MONSTER] Background update tasks completed successfully", flush=True)
            except Exception as e:
                print(f"[MONSTER] Task callback error: {e}", flush=True)
        
        background_task.add_done_callback(task_done_callback)

        return assistant_msg
