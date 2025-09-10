# ------------------------
# 내부 유틸 메서드들
# ------------------------
from typing import Optional, List
from sqlalchemy import select, func as sa_func
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import (
    ChatSession,
    ChatMessage,
    StSummarySessionCurrent,
    StSummarySessionHistory,
    StSummaryPairCurrent,
)
from ..core.config import settings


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


async def get_session(db: AsyncSession, session_id: str) -> ChatSession:
    q = select(ChatSession).where(ChatSession.id == session_id)
    obj = (await db.execute(q)).scalar_one_or_none()
    if obj is None:
        raise ValueError(f"session not found: {session_id}")
    return obj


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


async def get_session_summary(db: AsyncSession, session_id: str) -> Optional[StSummarySessionCurrent]:
    q = select(StSummarySessionCurrent).where(StSummarySessionCurrent.session_id == session_id)
    return (await db.execute(q)).scalar_one_or_none()


async def get_pair_summary(db: AsyncSession, pair_id) -> Optional[StSummaryPairCurrent]:
    q = select(StSummaryPairCurrent).where(StSummaryPairCurrent.pair_id == pair_id)
    return (await db.execute(q)).scalar_one_or_none()


def build_system_context(
    pair_summary: Optional[StSummaryPairCurrent],
    session_summary: Optional[StSummarySessionCurrent],
) -> str:
    parts: List[str] = []
    # 항상 적용되는 메모리 블록 (설정된 경우)
    if getattr(settings, "ALWAYS_ON_MEMORY", None):
        parts.append(
            "[ALWAYS-ON MEMORY]\n"
            "Use the following user memory only if relevant. If it conflicts with new messages, prefer the new messages.\n"
            f"{settings.ALWAYS_ON_MEMORY}"
        )
    if pair_summary and getattr(pair_summary, "summary_text", None):
        parts.append(f"[PAIR SUMMARY]\n{pair_summary.summary_text}")
    if session_summary and getattr(session_summary, "summary_text", None):
        parts.append(f"[SESSION SUMMARY]\n{session_summary.summary_text}")
    if not parts:
        parts.append("You are a helpful assistant. Respond in Korean.")
    return "\n\n".join(parts)


def build_user_prompt(recent_msgs: List[ChatMessage], current_user_text: str) -> str:
    lines: List[str] = []
    for m in recent_msgs:
        role = m.role
        content = m.content
        lines.append(f"{role.upper()}: {content}")
    lines.append(f"USER: {current_user_text}")
    lines.append("ASSISTANT:")
    return "\n".join(lines)


async def update_session_summary(db: AsyncSession, session_id: str) -> None:
    """
    간단한 요약: 최신 N턴을 합치는 형태로 현재본을 갱신.
    """
    recent = await get_recent_messages(db, session_id, limit=settings.MEMORY_MAX_TURNS)
    summary_text = "\n".join([f"{m.role}: {m.content}" for m in recent])

    # 현재본 업데이트
    cur_q = select(StSummarySessionCurrent).where(StSummarySessionCurrent.session_id == session_id)
    cur = (await db.execute(cur_q)).scalar_one_or_none()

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
        db.add(cur)
    else:
        # 이력에 추가
        hist = StSummarySessionHistory(
            session_id=session_id,
            summary_text=cur.summary_text,
            turns_covered_lo=cur.turns_covered_lo,
            turns_covered_hi=cur.turns_covered_hi,
            turns_total=cur.turns_total,
            tokens_est=cur.tokens_est,
            version=cur.version,
        )
        db.add(hist)

        # 현재본 갱신
        cur.summary_text = summary_text
        cur.turns_covered_lo = recent[0].turn_no if recent else 0
        cur.turns_covered_hi = recent[-1].turn_no if recent else 0
        cur.turns_total = len(recent)
        cur.tokens_est = 0
        cur.version = (cur.version or 0) + 1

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