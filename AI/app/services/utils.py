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

# 시스템 컨텍스트 구성
# pair_summary와 session_summary를 기반으로 시스템 컨텍스트를 구성
# pair_summary와 session_summary가 None이면 기본값을 사용
def build_system_context(pair_summary, session_summary, recent_msgs: Optional[List[ChatMessage]] = None):
    default_system = settings.DEFAULT_SYSTEM_PROMPT or ""
    internal_memory_parts = []
    if settings.ALWAYS_ON_MEMORY:
        internal_memory_parts.append(settings.ALWAYS_ON_MEMORY)
    if pair_summary and pair_summary.summary_text:
        internal_memory_parts.append(f"PAIR: {pair_summary.summary_text}")
    if session_summary and session_summary.summary_text:
        internal_memory_parts.append(f"SESSION: {session_summary.summary_text}")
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

# 사용자 패턴 구성
async def build_user_pattern(db: AsyncSession, pair_id: str, recent_msgs: List[ChatMessage]) -> None:
    # 안전 가드: 최근 메시지가 2개 미만이면 패턴 저장 시도 안 함
    if not recent_msgs or len(recent_msgs) < 2:
        return
    # 마지막 유저 발화와 그 직전 어시스턴트 반응을 기준으로 저장 여부 판단
    last_user = (recent_msgs[-1].content or "")
    prev_assistant = (recent_msgs[-2].content or "")
    if not should_save_pattern(last_user, prev_assistant):
        return

    # 간단 추출 프롬프트 (짧고 구조화된 출력 유도)
    convo_preview = "\n".join([f"- {(m.content or '').strip()}" for m in recent_msgs[-4:]])
    prompt = (
        "다음 대화에서 사용자의 선호/패턴을 한 줄씩 간단히 추출해줘.\n"
        "형식:\n말투: <짧은 설명>\n관심사: <키워드 위주>\n"
        f"대화:\n{convo_preview}"
    )

    url = f"{settings.OPENAI_BASE_URL}/chat/completions"
    headers = {
        "Content-Type": "application/json",
        "Authorization": f"Bearer {settings.OPENAI_API_KEY}",
    }
    payload: Dict[str, Any] = {
        "model": "gpt-4o",
        "messages": [
            {"role": "developer", "content": "You are a helpful assistant."},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.2,
    }
    # 비동기 HTTP 호출
    async with httpx.AsyncClient(timeout=30.0) as http:
        resp = await http.post(url, headers=headers, json=payload)
        resp.raise_for_status()
        data = resp.json()

    content = (data.get('choices', [{}])[0]
                  .get('message', {})
                  .get('content', '')
               ).strip()

    # 매우 단순 파서: '말투:'와 '관심사:' 키워드 찾기
    speech_style = ""
    interests = ""
    for line in content.splitlines():
        line = line.strip()
        if line.startswith("말투:"):
            speech_style = line.replace("말투:", "").strip()
        elif line.startswith("관심사:"):
            interests = line.replace("관심사:", "").strip()
    # 필드 필수값 보정
    if not speech_style:
        speech_style = content[:64] if content else "unspecified"
    if interests is None:
        interests = ""

    # AsyncSession에 맞게 await 사용
    user_pattern = UserPattern(
        pair_id=pair_id,
        speech_style=speech_style,
        interests=interests,
    )
    db.add(user_pattern)
    await db.commit()
    await db.refresh(user_pattern)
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