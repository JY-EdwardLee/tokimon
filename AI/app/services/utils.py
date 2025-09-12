# ------------------------
# 내부 유틸 메서드들
# ------------------------
import asyncio
from typing import Optional, List, Dict, Any, Callable
from sqlalchemy import select, func as sa_func
from sqlalchemy.sql import literal
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.dialects.postgresql import insert
from datetime import datetime, timedelta

from ..models import (
    ChatSession,
    ChatMessage,
    StSummarySessionCurrent,
    StSummarySessionHistory,
    StSummaryPairCurrent,
    UserPattern,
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
import httpx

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

# 최신 사용자 패턴 조회 (pair_id 기준)
async def get_latest_user_pattern(db: AsyncSession, pair_id) -> Optional[UserPattern]:
    q = (
        select(UserPattern)
        .where(UserPattern.pair_id == pair_id)
        .order_by(UserPattern.updated_at.desc())
        .limit(1)
    )
    res = await db.execute(q)
    return res.scalars().first()

# 시스템 컨텍스트 구성
# pair_summary와 session_summary를 기반으로 시스템 컨텍스트를 구성
# pair_summary와 session_summary가 None이면 기본값을 사용
def build_system_context(pair_summary, session_summary, recent_msgs: Optional[List[ChatMessage]] = None, user_pattern: Optional[UserPattern] = None):
    default_system = settings.DEFAULT_SYSTEM_PROMPT or ""
    internal_memory_parts = []
    if settings.ALWAYS_ON_MEMORY:
        internal_memory_parts.append(settings.ALWAYS_ON_MEMORY)
    if pair_summary and pair_summary.summary_text:
        internal_memory_parts.append(f"PAIR: {pair_summary.summary_text}")
    if session_summary and session_summary.summary_text:
        internal_memory_parts.append(f"SESSION: {session_summary.summary_text}")
    # 유저 패턴: 말투/관심사
    if user_pattern:
        style = (user_pattern.speech_style or "").strip()
        interests = (user_pattern.interests or "").strip()
        internal_memory_parts.append(
            "USER_PATTERN: 말투=" + (style if style else "unspecified") + ", 관심사=" + (interests if interests else "")
        )
        # 규칙/목표가 모델에 존재한다면 포함
        if hasattr(user_pattern, "rule"):
            rule = (getattr(user_pattern, "rule") or "").strip()
            if rule:
                internal_memory_parts.append("USER_RULE: " + rule)
        if hasattr(user_pattern, "goal"):
            goal = (getattr(user_pattern, "goal") or "").strip()
            if goal:
                internal_memory_parts.append("USER_GOAL: " + goal)
    # 최근 메시지: 참고용으로만, 최대 5개 불릿
    # if recent_msgs:
    #     tail = recent_msgs[-5:]
    #     bullets = []
    #     for m in tail:
    #         content = (m.content or "").strip()
    #         if not content:
    #             continue
    #         bullets.append(f"{m.role}: {content}")
    #     if bullets:
    #         internal_memory_parts.append("RECENT_CONTEXT:\n" + "\n".join(bullets))

    internal_block = ""
    if internal_memory_parts:
        internal_block = "<CONTEXT_MEMORY do_not_output='true'>\n" + \
                        "이것은 대화 맥락 파악을 위한 참고자료입니다. 이전 대화에 다시 답변하지 말고, 현재 user 메시지에만 답변하세요.\n" + \
                        "\n".join(internal_memory_parts) + \
                        "\n</CONTEXT_MEMORY>"

    return (
        "너는 친구처럼 대화하는 따뜻한 파트너야.\n"
        "아래 CONTEXT_MEMORY는 참고만 하고 절대 출력하지 마.\n"
        + default_system
        + "\n"
        + internal_block
        + "\n[OUTPUT FORMAT]\n답변에는 USER/ASSISTANT 라벨을 절대 붙이지 마세요."
    )

# 사용자 프롬프트 구성
def build_user_prompt(recent_msgs: List[ChatMessage], current_user_text: str) -> str:
    # 유저 프롬프트에는 오직 최신 사용자 입력만 포함
    return (current_user_text or "").strip()

# 사용자 패턴 저장 여부 결정
def should_save_pattern(user_message, assistant_response) -> bool:
    # 1. 명시적 요청
    preference_keywords = [
        "해줘", "해달라", "앞으로", "계속", 
        "말투", "방식", "스타일", "이렇게"
    ]
    
    # 2. 새로운 선호사항 표현
    new_preference_patterns = [
        "~꼬리", "반말로", "존댓말로", 
        "짧게", "자세히", "쉽게"
    ]
    
    return (
        any(keyword in user_message for keyword in preference_keywords) or
        any(pattern in user_message for pattern in new_preference_patterns)
    )

# 사용자 패턴 구성: 규칙 엔진으로 위임
async def build_user_pattern(db: AsyncSession, pair_id: str, recent_msgs: List[ChatMessage]) -> None:
    # 새 규칙 기반 엔진으로 위임 (LLM 요약 사용 허용)
    from . import memory_rules as mr
    await mr.build_user_pattern(db=db, settings=settings, pair_id=pair_id, recent_msgs=recent_msgs, use_llm_summary=True)
    return None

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
    # 첫 요약은 항상 생성
    # 이후는 5턴마다 업데이트
    if not await should_update_summary(db, session_id):
        return
    
    recent = await get_recent_messages(db, session_id, limit=settings.MEMORY_MAX_TURNS)
    
    if not recent:
        return
    
    # 1. 핵심 메시지만 필터링 (user, assistant 역할만)
    key_msgs = [m for m in recent if m.role in ["user", "assistant"]]
    
    if not key_msgs:
        return
    
    # 2. 중요도 기반 추가 필터링 (임계값 기본으로로)
    # 중요도가 임계값보다 낮은 메시지는 제외
    important_msgs = filter_important_messages(key_msgs)
    print("important_msgs:", important_msgs)
    # 3. 스마트 요약 생성 (로컬 모델 우선, 실패시 openAI)
    summary_text = create_smart_summary(important_msgs)
    print("summary_text:", summary_text)
    # 4. 토큰 수 계산
    tokens_est = estimate_tokens(summary_text)
    print("tokens_est:", tokens_est)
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

from sqlalchemy.dialects.postgresql import insert

async def upsert_user_pattern(db, pair_id, speech_style=None, rule=None, goal=None, interests=None):
    values = {
        "pair_id": pair_id,
        "speech_style": speech_style or "",
        "rule": rule or "",
        "goal": goal or "",
        "interests": interests or "",
        "updated_at": datetime.utcnow(),
    }

    stmt = insert(UserPattern).values(**values)
    ex = stmt.excluded  # ON CONFLICT ... DO UPDATE 에서 들어오는 새 값들

    # concat_ws(' | ', nullif(existing,''), nullif(new,''))  -> 빈문자열은 무시하고 구분자도 깔끔
    set_map = {
        UserPattern.speech_style: sa_func.concat_ws(
            literal(" | "),
            sa_func.nullif(UserPattern.speech_style, ""),
            sa_func.nullif(ex.speech_style, "")
        ),
        UserPattern.rule: sa_func.concat_ws(
            literal(" | "),
            sa_func.nullif(UserPattern.rule, ""),
            sa_func.nullif(ex.rule, "")
        ),
        UserPattern.goal: sa_func.concat_ws(
            literal(" | "),
            sa_func.nullif(UserPattern.goal, ""),
            sa_func.nullif(ex.goal, "")
        ),
        UserPattern.interests: sa_func.concat_ws(
            literal(" | "),
            sa_func.nullif(UserPattern.interests, ""),
            sa_func.nullif(ex.interests, "")
        ),
        UserPattern.updated_at: values["updated_at"],
    }

    stmt = stmt.on_conflict_do_update(
        index_elements=[UserPattern.pair_id],
        set_=set_map,
    )

    await db.execute(stmt)
    await db.commit()