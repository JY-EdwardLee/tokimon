import re
import asyncio
from typing import List, Optional, Dict, Any
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
import tiktoken
from datetime import datetime, timedelta
from ..models import StSummarySessionCurrent, ChatMessage  # added: import models used below

# 토큰 계산을 위한 인코더 (전역으로 한 번만 로드)
try:
    TOKEN_ENCODER = tiktoken.get_encoding("cl100k_base")  # GPT-4 기준
except:
    TOKEN_ENCODER = None

class SummaryConfig:
    """요약 관련 설정"""
    MAX_SUMMARY_TOKENS = 2000  # 최대 요약 토큰 수
    IMPORTANCE_THRESHOLD = 0.3  # 중요도 임계값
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
        "데이터베이스", "API", "라이브러리", "프레임워크"
    ]

def estimate_tokens(text: str) -> int:
    """텍스트의 토큰 수 추정"""
    if TOKEN_ENCODER is None:
        # tiktoken이 없으면 근사치로 계산 (영어 기준 ~4글자당 1토큰, 한글은 더 많음)
        return len(text) // 3
    
    try:
        return len(TOKEN_ENCODER.encode(text))
    except:
        return len(text) // 3

def calculate_importance_score(message) -> float:
    """메시지의 중요도 점수 계산 (0.0 ~ 1.0)"""
    content = message.content.lower()
    score = 0.0
    
    # 1. 기본 점수 (모든 메시지에 부여)
    score += 0.1
    
    # 2. 역할별 가중치
    if message.role == "user":
        score += 0.2  # 사용자 질문은 중요
    elif message.role == "assistant":
        score += 0.15  # 어시스턴트 답변도 중요
    
    # 3. 질문 형태 감지
    question_patterns = ["?", "어떻게", "무엇을", "왜", "언제", "어디서", "누가"]
    if any(pattern in content for pattern in question_patterns):
        score += 0.25
    
    # 4. 중요 키워드 포함
    keyword_count = sum(1 for keyword in SummaryConfig.IMPORTANT_KEYWORDS 
                       if keyword in content)
    score += min(keyword_count * 0.1, 0.3)
    
    # 5. 코드 관련 키워드
    code_keyword_count = sum(1 for keyword in SummaryConfig.CODE_KEYWORDS 
                            if keyword in content)
    score += min(code_keyword_count * 0.1, 0.2)
    
    # 6. 메시지 길이 (너무 짧거나 너무 긴 것은 감점)
    length = len(content)
    if 10 <= length <= 1000:
        score += 0.1
    elif length > 1000:
        score += 0.05  # 너무 긴 메시지는 약간 감점
    else:
        score -= 0.1  # 너무 짧은 메시지는 감점
    
    # 7. 코드 블록 포함 시 가점
    if "```" in message.content:
        score += 0.15
    
    # 8. 에러/문제 관련
    error_patterns = ["error", "오류", "에러", "문제", "버그", "실패"]
    if any(pattern in content for pattern in error_patterns):
        score += 0.2
    
    return min(score, 1.0)  # 최대 1.0으로 제한

def filter_important_messages(messages: List, threshold: float = None) -> List:
    """중요도 기준으로 메시지 필터링"""
    if threshold is None:
        threshold = SummaryConfig.IMPORTANCE_THRESHOLD
    
    important_messages = []
    for msg in messages:
        if calculate_importance_score(msg) >= threshold:
            important_messages.append(msg)
    
    # 최소한 최근 3개 메시지는 포함
    if len(important_messages) < 3 and len(messages) >= 3:
        recent_messages = messages[-3:]
        for msg in recent_messages:
            if msg not in important_messages:
                important_messages.append(msg)
    
    # 시간순으로 정렬
    return sorted(important_messages, key=lambda x: x.turn_no)

def create_smart_summary(messages: List) -> str:
    """스마트 요약 생성"""
    if not messages:
        return ""
    
    summary_parts = []
    current_topic = None
    topic_messages = []
    
    for msg in messages:
        # 토픽 변화 감지 (간단한 휴리스틱)
        if msg.role == "user" and len(msg.content) > 20:
            if current_topic and topic_messages:
                # 이전 토픽 요약 추가
                topic_summary = summarize_topic(current_topic, topic_messages)
                if topic_summary:
                    summary_parts.append(topic_summary)
            
            current_topic = extract_topic(msg.content)
            topic_messages = [msg]
        else:
            topic_messages.append(msg)
    
    # 마지막 토픽 처리
    if current_topic and topic_messages:
        topic_summary = summarize_topic(current_topic, topic_messages)
        if topic_summary:
            summary_parts.append(topic_summary)
    
    return "\n\n".join(summary_parts)

def extract_topic(content: str) -> str:
    """메시지에서 주요 토픽 추출"""
    # 첫 문장이나 핵심 키워드를 기반으로 토픽 추출
    sentences = content.split('. ')
    if sentences:
        first_sentence = sentences[0].strip()
        if len(first_sentence) > 10 and len(first_sentence) < 100:
            return first_sentence
    
    return content[:50] + "..." if len(content) > 50 else content

def summarize_topic(topic: str, messages: List) -> str:
    """토픽별 메시지들을 요약"""
    if not messages:
        return ""
    
    # 사용자 질문과 어시스턴트 답변 분리
    user_msgs = [msg for msg in messages if msg.role == "user"]
    assistant_msgs = [msg for msg in messages if msg.role == "assistant"]
    
    summary = f"**토픽: {topic}**\n"
    
    if user_msgs:
        # 주요 질문들 요약
        questions = []
        for msg in user_msgs:
            if len(msg.content) > 10:
                questions.append(msg.content[:100] + "..." if len(msg.content) > 100 else msg.content)
        
        if questions:
            summary += f"질문: {' | '.join(questions[:2])}\n"  # 최대 2개 질문만
    
    if assistant_msgs:
        # 핵심 답변 추출
        key_points = []
        for msg in assistant_msgs:
            content = msg.content
            # 코드 블록이 있으면 언급
            if "```" in content:
                key_points.append("[코드 예시 포함]")
            
            # 핵심 문장 추출 (간단한 휴리스틱)
            sentences = content.split('. ')
            for sentence in sentences[:3]:  # 처음 3문장만 확인
                if any(keyword in sentence for keyword in SummaryConfig.IMPORTANT_KEYWORDS):
                    clean_sentence = sentence.strip()
                    if len(clean_sentence) > 10:
                        key_points.append(clean_sentence)
                        break
        
        if key_points:
            summary += f"답변: {' | '.join(key_points[:2])}"  # 최대 2개 포인트
    
    return summary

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
    
    return turns_since_update >= 5  # 5턴마다 업데이트