import re
import asyncio
from typing import List, Optional, Dict, Any
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import tiktoken
from datetime import datetime, timedelta
from ..models import StSummarySessionCurrent, ChatMessage  # added: import models used below
from ..core.config import settings
import httpx
import logging

logger = logging.getLogger(__name__)

# 토큰 계산을 위한 인코더 (전역으로 한 번만 로드)
try:
    TOKEN_ENCODER = tiktoken.get_encoding("cl100k_base")  # GPT-4 기준
except:
    TOKEN_ENCODER = None

class SummaryConfig:
    """요약 관련 설정"""
    MAX_SUMMARY_TOKENS = 2000  # 최대 요약 토큰 수
    IMPORTANCE_THRESHOLD = 0.1  # 중요도 임계값
    COMPRESSION_RATIO = 0.6  # 압축 시 목표 비율
    
    # 중요 키워드들
    IMPORTANT_KEYWORDS = [
        "중요", "문제", "해결", "결정", "결론", "요약", "핵심", "주요",
        "오류", "에러", "버그", "수정", "개선", "최적화", "성능",
        "질문", "답변", "설명", "방법", "어떻게", "왜", "무엇을"
    ]
    
    # 코드 관련 키워드
    CODE_KEYWORDS = [
        "함수", "클래스", "메서드", "알고리즘", "구현", "코드", "프로그램",
        "데이터베이스", "API", "라이브러리", "프레임워크", "code", "function", 
        "class", "def ", "error", "traceback", "stack", "api", "sql", "query"
    ]
    # 한국어 질문 끝말 조사
    QUESTION_ENDINGS_KO = [
    r"(인가요|인가요\?|나요\?|ㄴ가요\?|ㄴ가요|습니까\?|습니까|겠습니까\?|죠\?|지요\?)$"
    ]
    # 영어 질문 단어
    QUESTION_WORDS = ["?", "어떻게", "무엇", "왜", "언제", "어디", "누가"]
    # 에러 관련 단어
    ERROR_PATTERNS = ["error", "오류", "에러", "문제", "버그", "실패"]


def estimate_tokens(text: str) -> int:
    """텍스트의 토큰 수 추정"""
    if TOKEN_ENCODER is None:
        # tiktoken이 없으면 근사치로 계산 (영어 기준 ~4글자당 1토큰, 한글은 더 많음)
        return len(text) // 3
    
    try:
        return len(TOKEN_ENCODER.encode(text))
    except:
        return len(text) // 3

def _contains_question(text: str) -> bool:
    if any(q in text for q in SummaryConfig.QUESTION_WORDS):
        return True
    return any(re.search(p, text) for p in (re.compile(p) for p in SummaryConfig.QUESTION_ENDINGS_KO))

def _count_keywords(text: str, keywords: list[str], word_boundary_english: bool = True) -> int:
    cnt = 0
    for kw in keywords:
        if word_boundary_english and re.fullmatch(r"[A-Za-z0-9_]+", kw):
            # 영문 키워드는 단어 경계로
            if re.search(rf"\b{re.escape(kw)}\b", text):
                cnt += 1
        else:
            # 한국어/혼합은 부분 포함 허용
            if kw in text:
                cnt += 1
    return cnt

def calculate_importance_score(message) -> float:
    """
    메시지의 중요도 점수 계산 (0.0 ~ 1.0)
    - 가중치 포화 감소, 한국어 질문/경계 보완, 널가드 적용
    """
    content_raw = getattr(message, "content", "") or ""
    role = getattr(message, "role", "") or ""
    content = content_raw.casefold()

    score = 0.0

    # 1) 기본
    score += 0.08

    # 2) 역할
    if role == "user":
        score += 0.18
    elif role == "assistant":
        score += 0.10

    # 3) 질문
    if _contains_question(content):
        score += 0.18

    # 4) 중요 키워드 (최대 0.24)
    kw_cnt = _count_keywords(content, SummaryConfig.IMPORTANT_KEYWORDS, word_boundary_english=True)
    score += min(kw_cnt * 0.08, 0.24)

    # 5) 코드 키워드 (최대 0.16)
    code_cnt = _count_keywords(content, SummaryConfig.CODE_KEYWORDS, word_boundary_english=True)
    score += min(code_cnt * 0.08, 0.16)

    # 6) 길이
    length = len(content)
    if 10 <= length <= 1000:
        score += 0.08
    elif length > 1000:
        score += 0.00  # 보너스 없음(실질 감점 효과)
    else:
        score -= 0.08

    # 7) 코드 블록
    if "```" in content_raw or "`" in content_raw:
        score += 0.10

    # 8) 에러/문제
    if any(pat in content for pat in SummaryConfig.ERROR_PATTERNS):
        score += 0.16

    # 9) 최종 클램프
    return max(0.0, min(score, 1.0))

def filter_important_messages(messages: List, threshold: float = None) -> List:
    """중요도 기준으로 메시지 필터링"""
    if threshold is None:
        threshold = SummaryConfig.IMPORTANCE_THRESHOLD
    
    print(f"🔍 filter_important_messages 시작 - 메시지 수: {len(messages)}, 임계값: {threshold}", flush=True)
    
    important_messages = []
    for i, msg in enumerate(messages):
        score = calculate_importance_score(msg)
        is_important = score >= threshold
        print(f"📊 [{i+1}] {msg.role}: 점수={score:.3f}, 중요={is_important}, 내용='{msg.content[:30]}...'", flush=True)
        
        if is_important:
            important_messages.append(msg)
    
    print(f"✅ 중요도 기준 필터링 결과: {len(important_messages)}개 선택됨", flush=True)
    
    # 최소한 최근 3개 메시지는 포함
    if len(important_messages) < 3 and len(messages) >= 3:
        print(f"🔄 최소 3개 메시지 보장 로직 실행", flush=True)
        recent_messages = messages[-3:]
        for msg in recent_messages:
            if msg not in important_messages:
                important_messages.append(msg)
                print(f"➕ 최근 메시지 추가: {msg.role} - '{msg.content[:30]}...'", flush=True)
    
    # 시간순으로 정렬
    result = sorted(important_messages, key=lambda x: x.turn_no)
    print(f"🎯 최종 필터링 결과: {len(result)}개 메시지", flush=True)
    for i, msg in enumerate(result):
        print(f"   [{i+1}] {msg.role}: '{msg.content[:30]}...'", flush=True)
    
    return result

def create_smart_summary(messages: List) -> str:
    """
    스마트 요약 생성
    """
    print(f"🔄 create_smart_summary 시작 - 메시지 수: {len(messages)}", flush=True)
    if not messages:
        print(f"❌ 메시지가 없어서 요약 생성 실패", flush=True)
        return ""
    
    summary_parts = []
    current_topic = None
    topic_messages = []

    for i, msg in enumerate(messages):
        print(f"📝 [{i+1}] {msg.role}: {msg.content[:50]}...", flush=True)
        # 토픽 변화 감지 (간단한 휴리스틱)
        if (msg.role == "user" or msg.role == "monster" or msg.role == "assistant") and len(msg.content) > 10:
            if current_topic and topic_messages:
                # 이전 토픽 요약 추가
                print(f"🏷️ 이전 토픽 요약 시도: '{current_topic[:30]}...' (메시지 {len(topic_messages)}개)", flush=True)
                topic_summary = summarize_topic(current_topic, topic_messages)
                if topic_summary:
                    summary_parts.append(topic_summary)
                    print(f"✅ 토픽 요약 추가됨: {topic_summary[:50]}...", flush=True)
                else:
                    print(f"❌ 토픽 요약이 비어있음", flush=True)
            
            current_topic = extract_topic(msg.content)
            topic_messages = [msg]
            print(f"🆕 새 토픽 시작: '{current_topic[:30]}...'", flush=True)
        else:
            topic_messages.append(msg)
            print(f"➕ 기존 토픽에 메시지 추가 (총 {len(topic_messages)}개)", flush=True)
    
    # 마지막 토픽 처리
    if current_topic and topic_messages:
        print(f"🏁 마지막 토픽 요약 시도: '{current_topic[:30]}...' (메시지 {len(topic_messages)}개)", flush=True)
        topic_summary = summarize_topic(current_topic, topic_messages)
        if topic_summary:
            summary_parts.append(topic_summary)
            print(f"✅ 마지막 토픽 요약 추가됨: {topic_summary[:50]}...", flush=True)
        else:
            print(f"❌ 마지막 토픽 요약이 비어있음", flush=True)
    
    final_result = "\n\n".join(summary_parts)
    print(f"🎯 최종 요약 결과 - 파트 수: {len(summary_parts)}, 길이: {len(final_result)}", flush=True)
    return final_result

def extract_topic(content: str) -> str:
    """메시지에서 주요 토픽 추출"""
    # 첫 문장이나 핵심 키워드를 기반으로 토픽 추출
    sentences = content.split('. ')
    if sentences:
        first_sentence = sentences[0].strip()
        if len(first_sentence) > 10 and len(first_sentence) < 100:
            return first_sentence
    
    return content[:30] + "..." if len(content) > 30 else content

def summarize_topic(topic: str, messages: List) -> str:
    """
    토픽별 메시지들을 적절한 수준으로 요약 (맥락 유지하되 과도하지 않게)
    """
    print(f"📝 summarize_topic 시작 - 토픽: '{topic[:30]}...', 메시지 수: {len(messages)}", flush=True)
    user_msgs = [m for m in messages if m.role == "user"]
    assistant_msgs = [m for m in messages if m.role == "assistant"]
    
    if not user_msgs:
        print(f"❌ 사용자 메시지가 없어서 요약 실패", flush=True)
        return ""
    
    # 사용자 질문과 간단한 응답 요약
    last_user_msg = user_msgs[-1].content
    if len(last_user_msg) > 80:
        last_user_msg = last_user_msg[:77] + "..."
    
    # 응답이 있으면 간단히 포함
    response_summary = ""
    if assistant_msgs:
        last_response = assistant_msgs[-1].content
        if len(last_response) > 60:
            response_summary = f" → {last_response[:57]}..."
        else:
            response_summary = f" → {last_response}"
    
    result = f"[{topic[:30]}] {last_user_msg}{response_summary}"
    print(f"✅ 토픽 요약 완료: {result[:50]}...", flush=True)
    return result

async def compress_summary(summary_text: str, target_ratio: float = None) -> str:
    """요약문이 너무 길 때 압축"""
    if target_ratio is None:
        target_ratio = SummaryConfig.COMPRESSION_RATIO
    
    current_tokens = estimate_tokens(summary_text)
    target_tokens = int(current_tokens * target_ratio)
    
    # 간단한 압축: 덜 중요한 부분 제거
    lines = summary_text.split('\n')
    important_lines = []
    
    for line in lines:
        line = line.strip()
        if not line:
            continue
            
        # 토픽 헤더는 유지
        if line.startswith('**') and line.endswith('**'):
            important_lines.append(line)
        # 질문/답변 라인도 유지하되 길면 축약
        elif line.startswith(('질문:', '답변:')):
            if len(line) > 150:
                line = line[:147] + "..."
            important_lines.append(line)
    
    compressed = '\n'.join(important_lines)
    
    # 여전히 너무 길면 더 강력한 압축
    if estimate_tokens(compressed) > SummaryConfig.MAX_SUMMARY_TOKENS:
        # 각 토픽당 최대 2줄로 제한
        final_lines = []
        current_topic_lines = 0
        
        for line in important_lines:
            if line.startswith('**'):
                current_topic_lines = 0
                final_lines.append(line)
            elif current_topic_lines < 2:
                final_lines.append(line)
                current_topic_lines += 1
        
        compressed = '\n'.join(final_lines)
    
    return compressed

async def should_update_summary(db: AsyncSession, session_id: str) -> bool:
    """요약 업데이트가 필요한지 판단"""
    # 현재 요약 상태 조회
    cur_q = select(StSummarySessionCurrent).where(StSummarySessionCurrent.session_id == session_id)
    cur = (await db.execute(cur_q)).scalar_one_or_none()
    
    if cur is None:
        return True  # 첫 요약
    
    # 최근 메시지 5개 조회 (utils의 get_recent_messages에 의존하지 않도록 직접 쿼리)
    q = (
        select(ChatMessage)
        .where(ChatMessage.session_id == session_id)
        .order_by(ChatMessage.created_at.desc())
        .limit(5)
    )
    rows = (await db.execute(q)).scalars().all()
    recent_messages = list(reversed(rows))

    if not recent_messages:
        return False
    
    last_turn = recent_messages[-1].turn_no
    turns_since_update = last_turn - (cur.turns_covered_hi or 0)
    
    return turns_since_update >= 2  # 2턴마다 업데이트