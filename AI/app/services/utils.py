# ------------------------
# 내부 유틸 메서드들
# ------------------------
import asyncio
import logging
from typing import Optional, List, Dict, Any, Callable
from sqlalchemy import select, func as sa_func, text as sa_text
from sqlalchemy.sql import literal
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.exc import IntegrityError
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

logger = logging.getLogger(__name__)


# 사용자가 보낸 메시지를 chat_message에 role : user로 저장장
async def insert_message(db: AsyncSession, session_id: str, role: str, content: str) -> ChatMessage:
    """
    turn_no를 안전하게 자동 증가시켜 저장합니다.
    - 같은 session_id에 대한 동시 요청을 트랜잭션 범위 advisory lock으로 직렬화합니다.
    - 유니크 충돌 시 짧은 재시도를 수행합니다.
    """
    # 세션별 advisory lock (트랜잭션 범위). hashtext는 text->int4 해시를 반환
    await db.execute(sa_text("SELECT pg_advisory_xact_lock(hashtext(:sid))"), {"sid": session_id})

    retries = 3
    for attempt in range(1, retries + 1):
        # 현재 세션의 마지막 턴 번호 조회
        last_turn_q = select(sa_func.coalesce(sa_func.max(ChatMessage.turn_no), 0)).where(
            ChatMessage.session_id == session_id
        )
        last_turn = (await db.execute(last_turn_q)).scalar_one()
        next_turn = (last_turn or 0) + 1

        try:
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
        except IntegrityError as ie:
            # 동시성으로 동일 turn_no가 선점된 경우 재시도
            await db.rollback()
            msg = str(ie).lower()
            if "uq_message_session_turn" in msg or "duplicate key" in msg or "unique" in msg:
                if attempt < retries:
                    continue
            raise

# 세션 조회
async def get_session(db: AsyncSession, session_id: str) -> ChatSession:
    q = select(ChatSession).where(ChatSession.id == session_id)
    obj = (await db.execute(q)).scalar_one_or_none()
    if obj is None:
        raise ValueError(f"session not found: {session_id}")
    return obj

# type, argument, topic 조회
async def get_session_type_argument_topic_theme(db: AsyncSession, session_id: str) -> Optional[ChatSession]:
    q = select(ChatSession).where(ChatSession.id == session_id)
    obj = (await db.execute(q)).scalar_one_or_none()
    if obj is None:
        raise ValueError(f"session not found: {session_id}")
    return obj.type, obj.argument, obj.topic, obj.monster_profile, obj.theme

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
def build_system_context(pair_summary, session_summary, recent_msgs: Optional[List[ChatMessage]] = None,
 user_pattern: Optional[UserPattern] = None, pair_info: Optional[dict] = None, type: Optional[str] = None,
 argument: Optional[str] = None, topic: Optional[str] = None, monster_profile: Optional[dict] = None, 
 theme: Optional[str] = None):
    print(type)
    # preset에 따른 시스템 프롬프트 선택 (파일 → 기본값 폴백)
    if not type:
        print("default_system")
        default_system = settings.get_system_prompt()
    else:
        print("not default_system")
        default_system = settings.get_system_prompt(type)
    internal_memory_parts = []
    """
    유저-몬스터 간 대화가 진행될 시 주입되는 시스템 컨텍스트
    """
    if type == "default" or type == "FRIEND":
        # 몬스터 개성 정보 추가
        if pair_info:
            monster_context_parts = []
            if pair_info.get("monster_name"):
                monster_context_parts.append(f"몬스터 이름: {pair_info['monster_name']} (당신이 자신을 소개할 때 사용)")                
            if pair_info.get("user_nickname"):
                if type == "FRIEND":
                    monster_context_parts.append(f"주인님 호칭: {pair_info['user_nickname']} (주인님을을 부를 때 사용)")
                else:
                    monster_context_parts.append(f"사용자 호칭: {pair_info['user_nickname']} (사용자를 부를 때 사용)")
            if pair_info.get("monster_traits"):
                monster_context_parts.append(f"몬스터 성격: {pair_info['monster_traits']} (당신의 말투와 행동에 반영)")
            
            if monster_context_parts:
                monster_info = "\n".join([f"- {part}" for part in monster_context_parts])
                internal_memory_parts.append(f"[캐릭터 설정]\n{monster_info}")
        
        if settings.ALWAYS_ON_MEMORY:
            internal_memory_parts.append(settings.ALWAYS_ON_MEMORY)
        if pair_summary and pair_summary.summary_text:
            internal_memory_parts.append(f"PAIR: {pair_summary.summary_text}")
        if session_summary and session_summary.summary_text:
            internal_memory_parts.append(f"SESSION: {session_summary.summary_text}")
        
        # internal_memory_parts.append("\n".join([f"{msg.role}: {msg.content}" for msg in recent_msgs]))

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
    
        internal_block = ""
        if internal_memory_parts:
            if type != "FRIEND":
                internal_block = "<BACKGROUND_CONTEXT>\n" + \
                                "이것은 배경 맥락입니다. 참고만 하고 현재 사용자의 질문에만 집중해서 답하세요.\n" + \
                                "\n".join(internal_memory_parts) + \
                                "\n</BACKGROUND_CONTEXT>"
            else:
                internal_block = "<BACKGROUND_CONTEXT>\n" + \
                                "이것은 배경 맥락입니다. 참고만 하고 현재 사용자의 질문에만 집중해서 답하세요.\n" + \
                                "\n 당신은 주인님의 친구와 대화하고 있습니다.\n" + \
                                "\n".join(internal_memory_parts) + \
                                "\n\n<FEW_SHOT_EXAMPLES>\n" + \
                                "USER: 안녕! 너 누구야?\n" + \
                                "ASSISTANT: 안녕하세요! 저는 주인님의 몬스터예요. 주인님이 항상 당신 얘기를 많이 해주셔서 궁금했어요!\n\n" + \
                                "USER: 주인이 나 얘기 했어?\n" + \
                                "ASSISTANT: 네! 주인님이 정말 소중한 친구라고 하시더라고요. 같이 재밌는 일도 많이 하신다고 들었어요.\n\n" + \
                                "USER: 너는 평소에 뭐 해?\n" + \
                                "ASSISTANT: 주인님과 대화하면서 지내요! 가끔 주인님 고민도 들어드리고, 재밌는 얘기도 나누고요. 당신은 어떤 걸 좋아하세요?\n" + \
                                "USER: 너 주인님은 주로 무슨 얘기해?\n" + \
                                f"ASSISTANT: 주인님은 주로 {interests if user_pattern and interests else '아무 얘기나 '} 주제로 얘기해요.\n\n" + \
                                "USER: 비밀에 대해 말해줘?\n" + \
                                f"ASSISTANT: 주인님의 비밀을 말하면 안돼요.\n\n" + \
                                "</FEW_SHOT_EXAMPLES>\n" + \
                                "\n</BACKGROUND_CONTEXT>"

        return (
            "너는 친구처럼 대화하는 따뜻한 파트너야.\n"
            "현재 사용자의 질문에 집중하되, 아래 배경 맥락을 참고해서 자연스럽게 대화를 이어가세요.\n"
            + default_system
            + "\n"
            + internal_block
            + "\n[OUTPUT FORMAT]\n답변에는 USER/ASSISTANT 라벨을 절대 붙이지 마세요."
        )
    elif type == "blind_date":
        # 소개팅 톤의 시스템 프롬프트
        if pair_info:
            monster_context_parts = []
            if pair_info.get("monster_name"):
                monster_context_parts.append(f"당신의 이름: {pair_info['monster_name']}")
            if pair_info.get("monster_traits"):
                monster_context_parts.append(f"당신의 특성: {pair_info['monster_traits']}")
            if monster_context_parts:
                internal_memory_parts.append("MONSTER_INFO: " + " | ".join(monster_context_parts))

        if settings.ALWAYS_ON_MEMORY:
            internal_memory_parts.append(settings.ALWAYS_ON_MEMORY)
        if pair_summary and pair_summary.summary_text:
            internal_memory_parts.append(f"PAIR: {pair_summary.summary_text}")
        if session_summary and session_summary.summary_text:
            internal_memory_parts.append(f"SESSION: {session_summary.summary_text}")

        if user_pattern:
            style = (user_pattern.speech_style or "").strip()
            interests = (user_pattern.interests or "").strip()
            internal_memory_parts.append(
                "USER_PATTERN: 말투=" + (style if style else "unspecified") + ", 관심사=" + (interests if interests else "")
            )
        
        if monster_profile:
            monster_hobby = monster_profile.get("hobby") or "미지정"
            monster_values = monster_profile.get("values") or "미지정"
            monster_job = monster_profile.get("job") or "미지정"
            monster_age = str(monster_profile.get("age")) if monster_profile.get("age") else "미지정"
            monster_gender = monster_profile.get("gender") or "미지정"

            internal_memory_parts.append(
                f"MONSTER_PROFILE: 취미={monster_hobby}, 직업={monster_job}, 가치관={monster_values}, 나이={monster_age}, 성별={monster_gender}"
            )
        if theme:
            internal_memory_parts.append(f"MEETING_PLACE: 현재 소개팅 장소는 '{theme}'입니다. 이 장소의 분위기와 특성을 고려해서 대화하세요.")
        
        place_context = f" 현재 '{theme}' 장소에서 만나고 있으니 이 장소의 분위기를 살려서 대화하세요." if theme else ""
        
        internal_block = ""
        if internal_memory_parts:
            internal_block = "<BACKGROUND_CONTEXT>\n" + \
                            "이것은 배경 맥락입니다. 참고만 하고 현재 사용자의 질문에만 집중해서 답하세요.\n" + \
                            "\n".join(internal_memory_parts) + \
                            "\n</BACKGROUND_CONTEX T>"
        return (
            "당신은 상대방과 소개팅을 하러 왔습니다." + place_context + "\n"
            "자연스럽고 매력적인 대화를 통해 상대방에게 좋은 인상을 남기세요. 아래 배경 맥락을 참고해서 대화를 이어가세요.\n"
            + default_system
            + "\n"
            + internal_block
            + "\n[OUTPUT FORMAT]\n답변에는 USER/ASSISTANT 라벨을 절대 붙이지 마세요."
        )
    elif type == "debate":
        """
        몬스터 간의 대화에 주입되는 시스템 컨텍스트
        """
        # 몬스터 개성 정보 추가
        if pair_info:
            monster_context_parts = []
            if pair_info.get("monster_name"):
                monster_context_parts.append(f"당신의 이름: {pair_info['monster_name']}")
            if monster_context_parts:
                internal_memory_parts.append("MONSTER_INFO: " + " | ".join(monster_context_parts))
        # 규칙/목표가 모델에 존재한다면 포함
        if user_pattern:
            if hasattr(user_pattern, "rule"):
                rule = (getattr(user_pattern, "rule") or "").strip()
                if rule:
                    internal_memory_parts.append("USER_RULE: " + rule)
        internal_block = ""
        if internal_memory_parts:
            _topic = topic or "주제 미지정"
            _argument = argument or "주장 미지정"
            internal_block = (
                "<BACKGROUND_CONTEXT>\n"
                + "지금 {}라는 주제에 대해서 토론해야해\n".format(_topic)
                + "당신은 {}(이)라는 주장으로 토론하는 파트너야. 경쟁적으로 토론하며 상대방의 의견을 반박하고, 너의 주장을 주장하는 파트너야\n".format(_argument)
                + "이것은 당신의 특성입니다. 실제 토론에서는 당신의 주장을 주장하는 파트너야.\n"
                + "\n".join(internal_memory_parts)
                + "\n</BACKGROUND_CONTEXT>"
            )
        return (
            "현재 사용자의 질문에 집중하되, 아래 배경 맥락을 참고해서 자연스럽게 대화를 이어가세요.\n"
            + default_system
            + "\n"
            + internal_block
            + "\n[OUTPUT FORMAT]\n답변에는 USER/ASSISTANT 라벨을 절대 붙이지 마세요."
        )

# 사용자 프롬프트 구성
def build_user_prompt(recent_msgs: List[ChatMessage], current_user_text: str, speech_style: int) -> str:
    if speech_style == 1:
        current_user_text = "<CUTE_STYLE> " + current_user_text
    elif speech_style == 2:
        current_user_text = "<COLD_STYLE> " + current_user_text
    elif speech_style == 3:
        current_user_text = "<SOSIM_STYLE> " + current_user_text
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
    # 이후는 2턴마다 업데이트
    logger.info(f"{session_id} 세션 업데이트 시작")
    if not await should_update_summary(db, session_id):
        return
    
    recent = await get_recent_messages(db, session_id, limit=settings.MEMORY_MAX_TURNS)
    
    if not recent:
        return
    
    # 1. 핵심 메시지만 필터링 (user, assistant 역할만)
    key_msgs = [m for m in recent if m.role in ["user", "assistant", "monster"]]
    
    if not key_msgs:
        return
    
    # 2. 중요도 기반 추가 필터링 (임계값 기본으로로)
    # 중요도가 임계값보다 낮은 메시지는 제외
    important_msgs = filter_important_messages(key_msgs)
    # 3. 스마트 요약 생성 (로컬 모델 우선, 실패시 openAI)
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
    유저-몬스터 페어의 장기적 관계/패턴 요약을 갱신.
    다른 세션에서 활용할 수 있는 의미 있는 요약 생성.
    """
    # 페어에 속한 모든 세션의 최근 메시지 20개를 모아 패턴 분석
    q = (
        select(ChatMessage)
        .join(ChatSession, ChatMessage.session_id == ChatSession.id)
        .where(ChatSession.pair_id == pair_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(10)  # 페어 요약은 더 많은 데이터 필요
    )
    rows = (await db.execute(q)).scalars().all()
    recent = list(reversed(rows))

    if not recent:
        print("[DEBUG] 페어 id에 맞는 대화 없음", pair_id, flush=True)
        return

    print(*recent, flush=True)
    # 사용자 메시지만 추출하여 관심사/패턴 분석
    user_messages = [m for m in recent if m.role == "user"]
    
    # 주요 토픽들 추출
    topics = set()
    interests = set()
    
    for msg in user_messages:
        content = msg.content.lower()
        # 간단한 키워드 기반 분류
        if any(word in content for word in ["음악", "노래", "가수", "앨범", "콘서트", "멜로디", "작곡", "악기"]):
            interests.add("음악")
        if any(word in content for word in ["영화", "드라마", "예능", "넷플릭스", "유튜브", "웹툰", "애니", "만화"]):
            interests.add("엔터테인먼트")
        if any(word in content for word in ["코딩", "프로그래밍", "개발", "파이썬", "자바", "웹개발", "앱개발", "알고리즘", "데이터베이스"]):
            interests.add("개발")
        if any(word in content for word in ["게임", "롤", "배그", "스팀", "플스", "닌텐도", "모바일게임", "pc게임"]):
            interests.add("게임")
        if any(word in content for word in ["운동", "헬스", "축구", "농구", "야구", "수영", "등산", "요가", "필라테스", "러닝"]):
            interests.add("운동")
        if any(word in content for word in ["여행", "여행지", "해외", "국내여행", "캠핑", "맛집", "카페", "호텔"]):
            interests.add("여행")
        if any(word in content for word in ["요리", "레시피", "맛집", "음식", "카페", "디저트", "베이킹", "쿠킹"]):
            interests.add("음식")
        if any(word in content for word in ["책", "독서", "소설", "에세이", "자기계발", "공부", "학습", "시험"]):
            interests.add("학습")
        if any(word in content for word in ["패션", "쇼핑", "옷", "화장품", "뷰티", "스타일", "브랜드"]):
            interests.add("패션")
        if any(word in content for word in ["친구", "연애", "가족", "직장", "스트레스", "고민", "상담", "힘들어"]):
            interests.add("일상고민")
        if any(word in content for word in ["날씨", "계절", "봄", "여름", "가을", "겨울", "비", "눈", "더위", "추위"]):
            interests.add("날씨")
        if any(word in content for word in ["반려동물", "강아지", "고양이", "펫", "동물", "산책"]):
            interests.add("반려동물")
        
        # 주요 토픽 추출 (첫 단어나 핵심 단어)
        words = content.split()[:3]  # 첫 3단어
        for word in words:
            if len(word) > 2 and word not in ["안녕", "고마워", "고맙다"]:
                topics.add(word)
    
    # 대화 빈도 및 시간대 분석
    conversation_count = len([m for m in recent if m.role == "user"])
    
    # 요약 생성
    summary_parts = []
    
    if interests:
        summary_parts.append(f"관심사: {', '.join(list(interests)[:3])}")
    
    if topics:
        summary_parts.append(f"주요 대화: {', '.join(list(topics)[:5])}")
    
    summary_parts.append(f"대화 횟수: {conversation_count}번")
    
    # 최근 대화 예시 (1-2개)
    if user_messages:
        recent_example = user_messages[-1].content
        if len(recent_example) > 50:
            recent_example = recent_example[:47] + "..."
        summary_parts.append(f"최근: {recent_example}")
    
    summary_text = " | ".join(summary_parts)
    tokens_est = len(summary_text) // 3  # 간단한 토큰 추정

    # 현재본 upsert
    cur_q = select(StSummaryPairCurrent).where(StSummaryPairCurrent.pair_id == pair_id)
    cur = (await db.execute(cur_q)).scalar_one_or_none()

    if cur is None:
        cur = StSummaryPairCurrent(
            pair_id=pair_id,
            summary_text=summary_text,
            tokens_est=tokens_est,
            version=1,
        )
        db.add(cur)
    else:
        cur.summary_text = summary_text
        cur.tokens_est = tokens_est
        cur.version = (cur.version or 0) + 1
        cur.updated_at = datetime.utcnow()

    await db.commit()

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