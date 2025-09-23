# app/services/chat_service.py
import uuid
import asyncio
import logging
from typing import Optional, List
from sqlalchemy import select, func as sa_func
from sqlalchemy.ext.asyncio import AsyncSession

logger = logging.getLogger(__name__)
from ..models import (
    UserMirror,
    MonsterMirror,
    ChatSession,
    ChatMessage,
    UserMonsterPair,
    StSummarySessionCurrent,
    StSummarySessionHistory,
    StSummaryPairCurrent,
)
from ..core.config import settings
from .model_loader import chat_completion
from .utils import (
    insert_message,
    get_session,
    get_recent_messages,
    get_session_summary,
    get_pair_summary,
    get_latest_user_pattern,
    build_system_context,
    build_user_prompt,
    update_session_summary,
    build_user_pattern,
    get_session_type_argument_topic,
    update_pair_summary,
)

class ChatService:
    def __init__(self, db: AsyncSession):
        self.db = db

    # 유저/몬스터 미러 엔티티 확보
    async def _ensure_user_monster_mirrors(self, user_id: str, monster_id: str, user_nickname: str = None, monster_name: str = None) -> None:
        """external_user와 external_monster가 존재하는지 확인 후 없으면 생성"""
        # external_user 확인 및 생성
        user_result = await self.db.execute(
            select(UserMirror).where(UserMirror.external_user_id == user_id)
        )
        if user_result.scalar_one_or_none() is None:
            user = UserMirror(external_user_id=user_id)
            self.db.add(user)
            await self.db.commit()
            await self.db.refresh(user)
            
        # external_monster 확인 및 생성
        monster_result = await self.db.execute(
            select(MonsterMirror).where(MonsterMirror.external_monster_id == monster_id)
        )
        if monster_result.scalar_one_or_none() is None:
            monster = MonsterMirror(external_monster_id=monster_id, display_name=monster_name)
            self.db.add(monster)
            await self.db.commit()
            await self.db.refresh(monster)

    # 유저-몬스터 페어 조회 또는 생성
    async def get_or_create_pair(self, user_id: str, monster_id: str, 
                                monster_name: str = None, user_nickname: str = None, 
                                monster_traits: str = None, speech_style: int = None) -> UserMonsterPair:
        """유저-몬스터 페어를 조회하거나 없으면 생성"""
        logger.info(f"get_or_create_pair called with: user_id={user_id}, monster_id={monster_id}, monster_name={monster_name}, user_nickname={user_nickname}, monster_traits={monster_traits}")
        
        # 미러 엔티티 확보
        await self._ensure_user_monster_mirrors(user_id, monster_id, user_nickname, monster_name)
        
        # 페어 조회
        result = await self.db.execute(
            select(UserMonsterPair).where(
                (UserMonsterPair.external_user_id == user_id)
                & (UserMonsterPair.external_monster_id == monster_id)
            )
        )
        pair = result.scalar_one_or_none()
        
        # 페어가 없으면 생성
        if pair is None:
            pair = UserMonsterPair(
                external_user_id=user_id, 
                external_monster_id=monster_id,
                monster_name=monster_name,
                user_nickname=user_nickname,
                monster_traits=monster_traits,
                speech_style=speech_style
            )
            self.db.add(pair)
            await self.db.commit()
            await self.db.refresh(pair)
            
        return pair

    # 세션 생성
    async def create_session(self, user_id: str, monster_id: str, 
                           monster_name: str = None, user_nickname: str = None, monster_traits: str = None,
                           type: Optional[str] = None, argument: Optional[str] = None, topic: Optional[str] = None, 
                           theme: Optional[str] = None, monster_profile = None) -> ChatSession:
        """새 채팅 세션 생성"""
        # 1) 유저-몬스터 페어 확보
        pair = await self.get_or_create_pair(user_id, monster_id, monster_name, user_nickname, monster_traits)

        # 2) 세션 생성
        session = ChatSession(
            external_user_id=user_id,
            pair_id=pair.id,
            type=type,
            argument=argument,
            topic=topic,
            theme=theme,
            monster_profile=monster_profile.dict() if monster_profile else None,
        )
        
        # monster_profile 데이터가 있으면 로그로 출력 (나중에 활용 가능)
        if monster_profile:
            logger.info(f"Monster profile received: hobby={getattr(monster_profile, 'hobby', None)}, "
                       f"values={getattr(monster_profile, 'values', None)}, "
                       f"job={getattr(monster_profile, 'job', None)}, "
                       f"age={getattr(monster_profile, 'age', None)}, "
                       f"gender={getattr(monster_profile, 'gender', None)}")
        self.db.add(session)
        await self.db.commit()
        await self.db.refresh(session)
        return session

    # 메시지 추가 (사용자/몬스터 메시지 저장)
    async def add_message(self, session_id: str, role: str, content: str) -> ChatMessage:
        # 1) 세션 존재 확인 (FK 위반 방지)
        try:
            session = await self._get_session(session_id)  # 현재 대화 세션 불러오기 (pair_id, external_user_id 포함)
        except Exception as e:
            logger.error(f"알수 없는 세션 ID: {session_id}. Error: {str(e)}")
            raise
        
        # 2) 사용자 메시지 저장
        await self._insert_message(session_id, role="user", content=content)

        # 3) 컨텍스트 로딩
        session_summary = await self._get_session_summary(session_id)  # 현재 대화 세션의 요약 StSummarySessionCurrent 
        pair_summary = await self._get_pair_summary(session.pair_id)   # 현재 대화 세션의 유저-몬스터 페어 요약 StSummaryPairCurrent
        recent_msgs = await self._get_recent_messages(session_id, limit=settings.MEMORY_MAX_TURNS) # 최근 메시지 불러오기
        
        # 페어 정보 가져오기 (몬스터 개성 정보)
        pair_info = await self._get_pair_info(session.pair_id)
        print(f"[DEBUG] pair_info: {pair_info}", flush=True)
        
        # 4) 프롬프트 구성
        user_pattern = await self._get_user_pattern(session.pair_id)  # 최신 사용자 패턴 불러오기
        print(f"[DEBUG] user_pattern loaded", flush=True)
        
        system_ctx = self._build_system_context(pair_summary, session_summary, recent_msgs, user_pattern, pair_info) # 시스템 컨텍스트 구성 (컨텍스트는 시스템에만)
        user_prompt = self._build_user_prompt(recent_msgs, content, speech_style=pair_info['speech_style']) # 사용자 프롬프트 구성 (오직 현재 입력)
        
        print(f"[DEBUG] system_ctx length: {len(system_ctx)}", flush=True)
        print(f"[DEBUG] user_prompt: {user_prompt}", flush=True)
        
        # 5) LLM 호출
        print(f"[DEBUG] Calling LLM with speech_style: {pair_info['speech_style']}", flush=True)
        try:
            assistant_text = await chat_completion(system=system_ctx, user=user_prompt, speech_style=pair_info['speech_style']) # LLM 호출
            print(f"[DEBUG] LLM response: {assistant_text[:100]}...", flush=True)
        except Exception as e:
            print(f"[ERROR] LLM 호출 실패: {e}", flush=True)
            assistant_text = f"죄송합니다. 현재 응답을 생성할 수 없습니다. (오류: {str(e)})"
        
        # 6) 어시스턴트 메시지 저장
        assistant_msg = await self._insert_message(session_id, role="assistant", content=assistant_text)

        # 7) 요약/패턴 업데이트를 백그라운드에서 비동기 처리 (일반 대화용)
        # 태스크 참조를 유지하여 가비지 컬렉션 방지
        background_task = asyncio.create_task(self._background_update_tasks(session.pair_id, session_id, recent_msgs, type))
        
        # 태스크 완료 후 자동 정리를 위한 콜백 추가
        def task_done_callback(task):
            try:
                if task.exception():
                    print(f"Background task failed: {task.exception()}")
                else:
                    print("Background update tasks completed successfully")
            except Exception as e:
                print(f"Task callback error: {e}")
        
        background_task.add_done_callback(task_done_callback)

        return assistant_msg

    async def _background_update_tasks(self, pair_id: int, session_id: str, recent_msgs: List[ChatMessage], type: Optional[str] = None) -> None:
        """
        백그라운드에서 실행되는 패턴/요약 업데이트 작업들
        응답 속도에 영향을 주지 않도록 비동기로 처리
        """
        # 새로운 DB 세션 생성 (기존 세션이 닫혔을 수 있음)
        from ..db.base import async_session_factory
        
        async with async_session_factory() as background_db:
            try:
                print(f"Background update started for pair_id={pair_id}, session_id={session_id}, type={type}")
                
                # 패턴 업데이트, 세션 요약, 페어 요약을 병렬로 실행
                if not type: # 유저와 대화할 때만 유저 패턴 업데이트
                    results = await asyncio.gather(
                        self._build_user_pattern_with_db(background_db, pair_id, recent_msgs),
                        self._update_session_summary_with_db(background_db, session_id),
                        self._update_pair_summary_with_db(background_db, pair_id),  # 페어 요약 활성화
                        return_exceptions=True  # 하나가 실패해도 다른 작업은 계속 진행
                    )
                    print(f"Background update results: {results}")
                elif type == "debate": # 토론일 때는 해당 세션의 요약만 업데이트
                    results = await asyncio.gather(
                        self._update_session_summary_with_db(background_db, session_id),
                        self._update_pair_summary_with_db(background_db, pair_id),  # 페어 요약 활성화
                        return_exceptions=True  # 하나가 실패해도 다른 작업은 계속 진행
                    )
                    print(f"Background update results (debate): {results}")
                elif type == "blind_date": # 소개팅일 때는 유저 패턴 업데이트하지 않음
                    results = await asyncio.gather(
                        self._update_session_summary_with_db(background_db, session_id),
                        self._update_pair_summary_with_db(background_db, pair_id),  # 페어 요약 활성화
                        return_exceptions=True  # 하나가 실패해도 다른 작업은 계속 진행
                    )
                    print(f"Background update results (blind_date): {results}")
                    
                print("Background update completed successfully")
                    
            except Exception as e:
                # 백그라운드 작업 실패는 로그만 남기고 메인 플로우에 영향 없음
                print(f"Background update tasks failed: {e}")
                import traceback
                print(f"Traceback: {traceback.format_exc()}")
    
    # DB 세션을 받는 버전의 헬퍼 메서드들
    async def _build_user_pattern_with_db(self, db: AsyncSession, pair_id: int, recent_msgs: List[ChatMessage]) -> None:
        """DB 세션을 받는 버전의 build_user_pattern"""
        await build_user_pattern(db, pair_id, recent_msgs)
    
    async def _update_session_summary_with_db(self, db: AsyncSession, session_id: str) -> None:
        """DB 세션을 받는 버전의 update_session_summary"""
        await update_session_summary(db, session_id)
    
    async def _update_pair_summary_with_db(self, db: AsyncSession, pair_id: int) -> None:
        """DB 세션을 받는 버전의 update_pair_summary"""
        await update_pair_summary(db, pair_id)

    async def _background_update_tasks_debate(self, pair_id: int, session_id: str) -> None:
        """
        토론(debate) 세션 전용 백그라운드 업데이트.
        - 사용자 패턴은 업데이트하지 않음 (몬스터-몬스터 대화가 포함되므로 왜곡 방지)
        - 세션 요약 및 페어 요약만 갱신
        """
        try:
            await asyncio.gather(
                self._update_session_summary(session_id),
                self._update_pair_summary(pair_id),
                return_exceptions=True,
            )
        except Exception as e:
            print(f"Debate background update tasks failed: {e}")

    # 몬스터/몬스터 간 대화 생성 로직 작성 필요
    async def add_monster_message(self, session_id: str, content: str,  type: Optional[str] = None, argument: Optional[str] = None) -> ChatMessage:
        """
        몬스터 간의 대화를 생성하고 저장
        """
        # 1) 세션 존재 확인 후 몬스터 메시지 저장
        session = await self._get_session(session_id)  # 현재 대화 세션 불러오기 (pair_id, external_user_id 포함)
        await self._insert_message(session_id, role="monster", content=content)

        # 2) 컨텍스트 로딩
        session_summary = await self._get_session_summary(session_id)  # 현재 대화 세션의 요약 StSummarySessionCurrent 
        pair_summary = await self._get_pair_summary(session.pair_id)   # 현재 대화 세션의 유저-몬스터 페어 요약 StSummaryPairCurrent
        recent_msgs = await self._get_recent_messages(session_id, limit=settings.MEMORY_MAX_TURNS) # 최근 메시지 불러오기
        print(session)
        type, argument, topic, monster_profile = await get_session_type_argument_topic(self.db, session_id)
        print(type, argument, topic)
        print(monster_profile)
    
        # 페어 정보 가져오기 (몬스터 개성 정보)
        pair_info = await self._get_pair_info(session.pair_id) # 현재 대화 세션의 유저-몬스터 페어 정보
        print(pair_info)
        # 3) 프롬프트 구성
        user_pattern = await self._get_user_pattern(session.pair_id)  # 최신 사용자 패턴 불러오기
        system_ctx = self._build_system_context(pair_summary, session_summary, recent_msgs, user_pattern, pair_info, type, argument, topic, monster_profile) # 시스템 컨텍스트 구성 (컨텍스트는 시스템에만)
        user_prompt = self._build_user_prompt(recent_msgs, content, pair_info['speech_style']) # 사용자 프롬프트 구성 (오직 현재 입력)
        print("system_ctx : \n", system_ctx)
        print("user_prompt : \n", user_prompt)
        # 4) LLM 호출
        assistant_text = await chat_completion(system=system_ctx, user=user_prompt, speech_style=pair_info['speech_style']) # LLM 호출
        
        # 5) 몬스터 메시지 저장
        assistant_msg = await self._insert_message(session_id, role="assistant", content=assistant_text)

        # 6) 요약/패턴 업데이트를 백그라운드에서 비동기 처리
        # 태스크 참조를 유지하여 가비지 컬렉션 방지
        background_task = asyncio.create_task(self._background_update_tasks(session.pair_id, session_id, recent_msgs, type))
        
        # 태스크 완료 후 자동 정리를 위한 콜백 추가
        def task_done_callback(task):
            try:
                if task.exception():
                    print(f"Monster message background task failed: {task.exception()}")
                else:
                    print("Monster message background update tasks completed successfully")
            except Exception as e:
                print(f"Monster message task callback error: {e}")
        
        background_task.add_done_callback(task_done_callback)

        return assistant_msg

    # ------------------------
    # 내부 유틸 메서드를 호출
    # ------------------------
    async def _insert_message(self, session_id: str, role: str, content: str) -> ChatMessage:
        """turn_no를 자동 증가시켜 메시지를 저장"""
        return await insert_message(self.db, session_id, role, content)

    async def _get_session(self, session_id: str) -> ChatSession:
        return await get_session(self.db, session_id)

    async def _get_recent_messages(self, session_id: str, limit: int = 10) -> List[ChatMessage]:
        return await get_recent_messages(self.db, session_id, limit)

    async def _get_session_summary(self, session_id: str) -> Optional[StSummarySessionCurrent]:
        return await get_session_summary(self.db, session_id)

    async def _get_pair_summary(self, pair_id) -> Optional[StSummaryPairCurrent]:
        return await get_pair_summary(self.db, pair_id)
    
    async def _get_pair_info(self, pair_id) -> Optional[dict]:
        """페어의 몬스터 개성 정보를 가져옴"""
        result = await self.db.execute(
            select(UserMonsterPair).where(UserMonsterPair.id == pair_id)
        )
        pair = result.scalar_one_or_none()
        if pair:
            return {
                "monster_name": pair.monster_name,
                "user_nickname": pair.user_nickname,
                "monster_traits": pair.monster_traits,
                "speech_style": pair.speech_style
            }
        return None

    def _build_system_context(
        self,
        pair_summary: Optional[StSummaryPairCurrent],
        session_summary: Optional[StSummarySessionCurrent],
        recent_msgs: List[ChatMessage],
        user_pattern,
        pair_info: Optional[dict] = None,
        type: Optional[str] = None,
        argument: Optional[str] = None,
        topic: Optional[str] = None,
        monster_profile: Optional[dict] = None,
    ):
        return build_system_context(pair_summary, session_summary, recent_msgs, user_pattern, pair_info, type, argument, topic, monster_profile)

    def _build_user_prompt(self, recent_msgs: List[ChatMessage], current_user_text: str, speech_style: int) -> str:
        return build_user_prompt(recent_msgs, current_user_text, speech_style)

    async def _update_session_summary(self, session_id: str) -> None:
        """
        아주 단순한 요약(최근 몇 턴만 합치는 형태)으로 현재본을 갱신.
        실제 요약 모델/전략은 추후 개선.
        """
        await update_session_summary(self.db, session_id)
    
    async def _build_user_pattern(self, pair_id: int, recent_msgs: List[ChatMessage]) -> None:
        """
        사용자의 선호사항/패턴을 간단히 추출해 StUserPattern에 저장.
        실제 패턴 추출 모델/전략은 추후 개선.
        """
        await build_user_pattern(self.db, pair_id, recent_msgs)

    async def _get_user_pattern(self, pair_id):
        return await get_latest_user_pattern(self.db, pair_id)

    async def _update_pair_summary(self, pair_id: int) -> None:
        """
        유저-몬스터 페어의 요약을 갱신.
        실제 요약 모델/전략은 추후 개선.
        """
        await update_pair_summary(self.db, pair_id)