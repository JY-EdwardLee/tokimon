# app/services/chat_service.py
import uuid
from typing import Optional, List
from sqlalchemy import select, func as sa_func
from sqlalchemy.ext.asyncio import AsyncSession
from ..models import (
    ChatSession,
    ChatMessage,
    UserMonsterPair,
    StSummarySessionCurrent,
    StSummarySessionHistory,
    StSummaryPairCurrent,
)
from .model_loader import chat_completion

class ChatService:
    def __init__(self, db: AsyncSession):
        self.db = db

    # 세션 생성
    async def create_session(self, user_id: str, monster_id: str) -> ChatSession:
        """새 채팅 세션 생성"""
        # 1) 유저-몬스터 페어 조회 또는 생성
        result = await self.db.execute(
            select(UserMonsterPair).where(
                (UserMonsterPair.external_user_id == user_id)
                & (UserMonsterPair.external_monster_id == monster_id)
            )
        )
        pair = result.scalar_one_or_none()
        # 유저-몬스터 페어 생성
        if pair is None:
            pair = UserMonsterPair(external_user_id=user_id, external_monster_id=monster_id)
            self.db.add(pair)
            await self.db.flush()  # pair.id 확보

        # 2) 세션 생성 (세션ID는 내부에서 생성)
        session = ChatSession(
            id=uuid.uuid4().hex,  # 32자 랜덤 세션ID
            external_user_id=user_id,
            pair_id=pair.id,
        )
        self.db.add(session)
        await self.db.commit()
        await self.db.refresh(session)
        return session

    # 메시지 추가
    async def add_message(self, session_id: str, role: str, content: str) -> ChatMessage:
        # 1) 사용자 메시지 저장 (이미 구현되어 있음)
        user_msg = await self._insert_message(session_id, role="user", content=content)

        # 2) 컨텍스트 로딩
        session = await self._get_session(session_id)  # 현재 대화 세션 불러오기 (pair_id, external_user_id 포함)
        session_summary = await self._get_session_summary(session_id)  # 현재 대화 세션의 요약 StSummarySessionCurrent 
        pair_summary = await self._get_pair_summary(session.pair_id)   # 현재 대화 세션의 유저-몬스터 페어 요약 StSummaryPairCurrent
        recent_msgs = await self._get_recent_messages(session_id, limit=settings.MEMORY_MAX_TURNS) # 최근 메시지 불러오기

        # 3) 프롬프트 구성
        system_ctx = self._build_system_context(pair_summary, session_summary) # 시스템 컨텍스트 구성
        user_prompt = self._build_user_prompt(recent_msgs, content) # 사용자 프롬프트 구성

        # 4) LLM 호출
        assistant_text = chat_completion(system=system_ctx, user=user_prompt) # LLM 호출

        # 5) 몬스터 메시지 저장
        assistant_msg = await self._insert_message(session_id, role="assistant", content=assistant_text)

        # 6) 요약 업데이트 (규칙에 따라)
        await self._update_session_summary(session_id)
        # (조건) await self._update_pair_summary(session.pair_id)

        return assistant_msg

    # ------------------------
    # 내부 유틸 메서드들
    # ------------------------
    async def _insert_message(self, session_id: str, role: str, content: str) -> ChatMessage:
        """turn_no를 자동 증가시켜 메시지를 저장"""
        last_turn_q = select(sa_func.coalesce(sa_func.max(ChatMessage.turn_no), 0)).where(
            ChatMessage.session_id == session_id
        )
        last_turn = (await self.db.execute(last_turn_q)).scalar_one()
        next_turn = (last_turn or 0) + 1

        message = ChatMessage(
            session_id=session_id,
            turn_no=next_turn,
            role=role,
            content=content,
        )
        self.db.add(message)
        await self.db.commit()
        await self.db.refresh(message)
        return message

    async def _get_session(self, session_id: str) -> ChatSession:
        q = select(ChatSession).where(ChatSession.id == session_id)
        obj = (await self.db.execute(q)).scalar_one_or_none()
        if obj is None:
            raise ValueError(f"session not found: {session_id}")
        return obj

    async def _get_recent_messages(self, session_id: str, limit: int = 10) -> List[ChatMessage]:
        q = (
            select(ChatMessage)
            .where(ChatMessage.session_id == session_id)
            .order_by(ChatMessage.created_at.desc())
            .limit(limit)
        )
        rows = (await self.db.execute(q)).scalars().all()
        # 시간 오름차순으로 정렬하여 프롬프트에 사용
        return list(reversed(rows))

    async def _get_session_summary(self, session_id: str) -> Optional[StSummarySessionCurrent]:
        q = select(StSummarySessionCurrent).where(StSummarySessionCurrent.session_id == session_id)
        return (await self.db.execute(q)).scalar_one_or_none()

    async def _get_pair_summary(self, pair_id) -> Optional[StSummaryPairCurrent]:
        q = select(StSummaryPairCurrent).where(StSummaryPairCurrent.pair_id == pair_id)
        return (await self.db.execute(q)).scalar_one_or_none()

    def _build_system_context(
        self,
        pair_summary: Optional[StSummaryPairCurrent],
        session_summary: Optional[StSummarySessionCurrent],
    ):
        parts: List[str] = []
        if pair_summary and pair_summary.summary_text:
            parts.append(f"[PAIR SUMMARY]\n{pair_summary.summary_text}")
        if session_summary and session_summary.summary_text:
            parts.append(f"[SESSION SUMMARY]\n{session_summary.summary_text}")
        if not parts:
            parts.append("You are a helpful assistant. Respond in Korean.")
        return "\n\n".join(parts)

    def _build_user_prompt(self, recent_msgs: List[ChatMessage], current_user_text: str) -> str:
        lines: List[str] = []
        for m in recent_msgs:
            role = m.role
            content = m.content
            lines.append(f"{role.upper()}: {content}")
        lines.append(f"USER: {current_user_text}")
        lines.append("ASSISTANT:")
        return "\n".join(lines)

    async def _update_session_summary(self, session_id: str) -> None:
        """
        아주 단순한 요약(최근 몇 턴만 합치는 형태)으로 현재본을 갱신.
        실제 요약 모델/전략은 추후 개선.
        """
        recent = await self._get_recent_messages(session_id, limit=settings.MEMORY_MAX_TURNS)
        # 간단 요약: 최근 메시지들의 role: content를 한데 묶음
        summary_text = "\n".join([f"{m.role}: {m.content}" for m in recent])

        # 존재 여부 확인
        cur_q = select(StSummarySessionCurrent).where(StSummarySessionCurrent.session_id == session_id)
        cur = (await self.db.execute(cur_q)).scalar_one_or_none()

        if cur is None:
            cur = StSummarySessionCurrent(
                session_id=session_id,
                summary_text=summary_text,
                turns_covered_lo= recent[0].turn_no if recent else 0,
                turns_covered_hi= recent[-1].turn_no if recent else 0,
                turns_total= len(recent),
                tokens_est= 0,
                version=1,
            )
            self.db.add(cur)
        else:
            # 히스토리 보관 (아주 단순 append)
            hist = StSummarySessionHistory(
                session_id=session_id,
                summary_text=cur.summary_text,
                turns_covered_lo=cur.turns_covered_lo,
                turns_covered_hi=cur.turns_covered_hi,
                turns_total=cur.turns_total,
                tokens_est=cur.tokens_est,
                version=cur.version,
            )
            self.db.add(hist)

            # 현재본 갱신
            cur.summary_text = summary_text
            cur.turns_covered_lo = recent[0].turn_no if recent else 0
            cur.turns_covered_hi = recent[-1].turn_no if recent else 0
            cur.turns_total = len(recent)
            cur.tokens_est = 0
            cur.version = (cur.version or 0) + 1

        await self.db.commit()