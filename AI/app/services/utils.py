# ------------------------
# 내부 유틸 메서드들
# ------------------------
import asyncio
from typing import Optional, List, Dict, Any, Callable
from sqlalchemy import select, func as sa_func
from sqlalchemy.ext.asyncio import AsyncSession
from datetime import datetime, timedelta

from ..models import (
    ChatSession,
    ChatMessage,
    StSummarySessionCurrent,
    StSummarySessionHistory,
    StSummaryPairCurrent,
)
from .summary import (
    should_update_summary,
    filter_important_messages,
    create_smart_summary,
    estimate_tokens,
    SummaryConfig,
    compress_summary,
)

from ..core.config import settings

# 사용자가 보낸 메시지를 chat_message에 role : user로 저장장
async def insert_message(db: AsyncSession, session_id: str, role: str, content: str) -> ChatMessage:
    """turn_no를 자동 증가시켜 메시지를 저장(auto-increment)"""
    last_turn_q = select(sa_func.coalesce(sa_func.max(ChatMessage.turn_no), 0)).where(
        ChatMessage.session_id == session_id
    )
    last_turn = (await db.execute(last_turn_q)).scalar_one()
    next_turn = (last_turn or 0) + 1

    message = ChatMessage(
        session_id=session_id,
        turn_no=next_turn,
        role=role,
        content=content,
    )
    db.add(message)
    await db.commit()
    await db.refresh(message)
    return message

# 세션 조회
async def get_session(db: AsyncSession, session_id: str) -> ChatSession:
    q = select(ChatSession).where(ChatSession.id == session_id)
    obj = (await db.execute(q)).scalar_one_or_none()
    if obj is None:
        raise ValueError(f"session not found: {session_id}")
    return obj

# 최근 메시지 조회 (limit만큼)
async def get_recent_messages(db: AsyncSession, session_id: str, limit: int = 10) -> List[ChatMessage]:
    q = (
        select(ChatMessage)
        .where(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(limit)
    )
    rows = (await db.execute(q)).scalars().all()
    # 시간순으로 정렬
    return list(reversed(rows))

# 세션 요약 조회
async def get_session_summary(db: AsyncSession, session_id: str) -> Optional[StSummarySessionCurrent]:
    q = select(StSummarySessionCurrent).where(StSummarySessionCurrent.session_id == session_id)
    return (await db.execute(q)).scalar_one_or_none()

# 유저-몬스터 페어 요약 조회
async def get_pair_summary(db: AsyncSession, pair_id) -> Optional[StSummaryPairCurrent]:
    q = select(StSummaryPairCurrent).where(StSummaryPairCurrent.pair_id == pair_id)
    return (await db.execute(q)).scalar_one_or_none()

# 시스템 컨텍스트 구성
# pair_summary와 session_summary를 기반으로 시스템 컨텍스트를 구성
# pair_summary와 session_summary가 None이면 기본값을 사용
def build_system_context(
    pair_summary: Optional[StSummaryPairCurrent],
    session_summary: Optional[StSummarySessionCurrent],
) -> str:
    parts: List[str] = []
    # 기본 시스템 프롬프트 (설정된 경우 항상 최상단에 포함)
    default_system = getattr(settings, "DEFAULT_SYSTEM_PROMPT", None)
    if default_system:
        parts.append(default_system)
    # 항상 적용되는 메모리 블록 (설정된 경우)
    if getattr(settings, "ALWAYS_ON_MEMORY", None):
        parts.append(
            "[ALWAYS-ON MEMORY]\n"
            "관련이 있는 경우에만 다음 유저의 메시지를 참고하세요. 다만,\n"
            "새로운 메시지와 충돌할 경우 새로운 메시지를 우선합니다.\n"
            f"{settings.ALWAYS_ON_MEMORY}"
        )
    if pair_summary and getattr(pair_summary, "summary_text", None):
        parts.append(f"[사용자-몬스터 대화 요약]\n{pair_summary.summary_text}")
    if session_summary and getattr(session_summary, "summary_text", None):
        parts.append(f"[세션 요약]\n{session_summary.summary_text}")
    if not parts:
        parts.append("당신은 유저의 새로운 친구입니다. 항상 친근하게 답변해주세요.\n"
        "한국어로 대답하세요. 다만, 유저가 영어로 답변을 요구하면 영어로 답변해주세요.")
    return "\n\n".join(parts)

# 사용자 프롬프트 구성
def build_user_prompt(recent_msgs: List[ChatMessage], current_user_text: str) -> str:
    lines: List[str] = []
    for m in recent_msgs:
        role = m.role
        content = m.content
        lines.append(f"{role.upper()}: {content}")
    lines.append(f"USER: {current_user_text}")
    lines.append("ASSISTANT:")
    return "\n".join(lines)


async def update_session_summary(db: AsyncSession, session_id: str, model_generate_func: Optional[Callable] = None) -> None:
    """
    개선된 세션 요약: 로컬 모델 기반 실제 요약 + fallback 휴리스틱
    
    Args:
        db: 데이터베이스 세션
        session_id: 세션 ID
        model_generate_func: 로컬 모델 생성 함수 (prompt, max_tokens, temperature, stop_sequences를 받음)
    실시간 업데이트에 최적화된 요약
    """
    
    # 0. 너무 자주 업데이트하지 않도록 조건 체크
    if not await should_update_summary(db, session_id):
        return
    
    recent = await get_recent_messages(db, session_id, limit=settings.MEMORY_MAX_TURNS)
    
    if not recent:
        return
    
    # 1. 핵심 메시지만 필터링 (user, assistant 역할만)
    key_msgs = [m for m in recent if m.role in ["user", "assistant"]]
    
    if not key_msgs:
        return
    
    # 2. 중요도 기반 추가 필터링
    important_msgs = filter_important_messages(key_msgs)
    
    # 3. 스마트 요약 생성 (로컬 모델 우선, 실패시 휴리스틱)
    summary_text = create_smart_summary(important_msgs)
    
    # 4. 토큰 수 계산
    tokens_est = estimate_tokens(summary_text)
    
    # 5. 요약이 너무 길면 압축
    if tokens_est > SummaryConfig.MAX_SUMMARY_TOKENS:
        summary_text = await compress_summary(summary_text)
        tokens_est = estimate_tokens(summary_text)
    
    # 6. 데이터베이스 업데이트
    cur_q = select(StSummarySessionCurrent).where(StSummarySessionCurrent.session_id == session_id)
    cur = (await db.execute(cur_q)).scalar_one_or_none()

    if cur is None:
        cur = StSummarySessionCurrent(
            session_id=session_id,
            summary_text=summary_text,
            turns_covered_lo=important_msgs[0].turn_no if important_msgs else 0,
            turns_covered_hi=important_msgs[-1].turn_no if important_msgs else 0,
            turns_total=len(important_msgs),
            tokens_est=tokens_est,
            version=1,
        )
        db.add(cur)
    else:
        # 이력에 추가 (변경사항이 있을 때만)
        if cur.summary_text != summary_text:
            hist = StSummarySessionHistory(
                session_id=session_id,
                summary_text=cur.summary_text,
                turns_covered_lo=cur.turns_covered_lo,
                turns_covered_hi=cur.turns_covered_hi,
                turns_total=cur.turns_total,
                tokens_est=cur.tokens_est,
                version=cur.version,
                created_at=datetime.utcnow(),
            )
            db.add(hist)

            # 현재본 갱신
            cur.summary_text = summary_text
            cur.turns_covered_lo = important_msgs[0].turn_no if important_msgs else 0
            cur.turns_covered_hi = important_msgs[-1].turn_no if important_msgs else 0
            cur.turns_total = len(important_msgs)
            cur.tokens_est = tokens_est
            cur.version = (cur.version or 0) + 1
            cur.updated_at = datetime.utcnow()

    await db.commit()


async def update_pair_summary(db: AsyncSession, pair_id: int) -> None:
    """
    유저-몬스터 페어의 요약을 갱신.
    실제 요약 모델/전략은 추후 개선.
    """
    # 페어에 속한 모든 세션의 최근 메시지 N개를 모아 간단 요약을 생성
    q = (
        select(ChatMessage)
        .join(ChatSession, ChatMessage.session_id == ChatSession.id)
        .where(ChatSession.pair_id == pair_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(settings.MEMORY_MAX_TURNS)
    )
    rows = (await db.execute(q)).scalars().all()
    recent = list(reversed(rows))

    # 아주 단순 요약: role: content 라인을 합치기
    summary_text = "\n".join([f"{m.role}: {m.content}" for m in recent])

    # 현재본 upsert
    cur_q = select(StSummaryPairCurrent).where(StSummaryPairCurrent.pair_id == pair_id)
    cur = (await db.execute(cur_q)).scalar_one_or_none()

    if cur is None:
        cur = StSummaryPairCurrent(
            pair_id=pair_id,
            summary_text=summary_text,
            tokens_est=0,
            version=1,
        )
        db.add(cur)
    else:
        cur.summary_text = summary_text
        cur.tokens_est = 0
        cur.version = (cur.version or 0) + 1

    await db.commit()