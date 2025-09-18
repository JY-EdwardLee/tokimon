# -*- coding: utf-8 -*-
from __future__ import annotations

import re
import hashlib
from enum import Enum
from dataclasses import dataclass
from typing import List, Optional, Dict, Any, Tuple

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

# external deps
from app.core.config import settings as app_settings
from app.models import UserPattern  # for typing only
from app.services.utils import upsert_user_pattern  # reuse existing upsert

# === 규칙 기반 분류 ============================================================

class MemoryAction(str, Enum):
    SAVE = "save"
    DELETE = "delete"
    NONE = "none"

class MemoryCategory(str, Enum):
    STYLE = "style"          # 말투/호칭/피드백 선호 등
    RULE = "rule"            # “앞으로 ~해줘” 같은 규칙
    GOAL = "goal"            # 장기 목표/반복 과제(시험/프로젝트 등)
    CONTEXT = "context"      # 알림처럼 반복 맥락
    UNKNOWN = "unknown"

@dataclass
class PatternCandidate:
    category: MemoryCategory
    text: str
    key: str                 # 중복 판정용 키 (정규화된 해시 등)

def _norm(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "")).strip().lower()

# 민감정보 탐지 (보수적): 전화/이메일/카드(Luhn) 등은 저장 차단
_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_PHONE_RE = re.compile(r"(?:\+?82[-\s]?)?0?\d{1,2}[-\s]?\d{3,4}[-\s]?\d{4}")
_DIGITS_RE = re.compile(r"\d+")

def _luhn_ok(num: str) -> bool:
    # 카드번호 유사 패턴 Luhn 체크
    digits = [int(c) for c in num if c.isdigit()]
    if len(digits) < 13 or len(digits) > 19:
        return False
    s = 0
    parity = len(digits) % 2
    for i, d in enumerate(digits):
        if i % 2 == parity:
            d *= 2
            if d > 9: d -= 9
        s += d
    return s % 10 == 0

def contains_sensitive_info(text: str) -> bool:
    if _EMAIL_RE.search(text):
        return True
    if _PHONE_RE.search(text):
        return True
    # 카드번호 가능성(공백/하이픈 제거 후 Luhn)
    for token in re.findall(r"[0-9\- ]{13,23}", text):
        compact = re.sub(r"[^\d]", "", token)
        if _luhn_ok(compact):
            return True
    return False

# 일회성(짧은 유효기간) 힌트: 오늘/내일/이번 주/한 번 등
_EPHEMERAL_HINTS = [
    "오늘", "내일", "모레", "이번 주", "이번주", "지금만", "한 번", "한번", "잠깐", "잠시",
    "금방", "당장", "지금 이 대화에서만", "임시로", "일시적으로", "이번에만", "지금 상황에서만"
]

# 부정 표현 감지
_NEGATIVE_PATTERNS = [
    "하지 마", "하지마", "말아줘", "말아 줘", "그만", "중단", "멈춰", "안 해", "안해",
    "싫어", "원하지 않아", "필요 없어", "필요없어", "하지 않았으면", "하지않았으면"
]

# 관심사 키워드 매핑
_INTEREST_KEYWORDS = {
    "음악": ["음악", "노래", "가수", "앨범", "곡", "멜로디", "가사", "콘서트", "페스티벌", "밴드"],
    "영화": ["영화", "드라마", "시리즈", "배우", "감독", "영화관", "넷플릭스", "디즈니"],
    "게임": ["게임", "게이밍", "플레이", "스팀", "콘솔", "PC방", "모바일게임", "롤", "오버워치"],
    "개발": ["코딩", "프로그래밍", "개발", "파이썬", "자바", "리액트", "알고리즘", "백엔드", "프론트엔드"],
    "운동": ["운동", "헬스", "피트니스", "요가", "런닝", "축구", "농구", "수영", "등산"],
    "요리": ["요리", "음식", "레시피", "맛집", "카페", "베이킹", "디저트", "맛있는"],
    "여행": ["여행", "해외", "국내여행", "관광", "휴가", "호텔", "항공", "배낭여행"],
    "독서": ["책", "독서", "소설", "에세이", "자기계발", "베스트셀러", "작가", "도서관"]
}

def looks_ephemeral(text: str) -> bool:
    t = _norm(text)
    return any(h in t for h in _EPHEMERAL_HINTS)

def contains_negative_intent(text: str) -> bool:
    """부정 의도 감지 ("~하지 마", "그만해" 등)"""
    t = _norm(text)
    return any(neg in t for neg in _NEGATIVE_PATTERNS)

def extract_interests(text: str) -> List[str]:
    """텍스트에서 관심사 추출"""
    t = _norm(text)
    found_interests = []
    for interest, keywords in _INTEREST_KEYWORDS.items():
        if any(keyword in t for keyword in keywords):
            found_interests.append(interest)
    return found_interests

# 명시적 저장/삭제 의도
_EXPLICIT_SAVE = [
    "기억해줘", "기억해 줘", "기억해", "메모해", "메모해줘", "메모해 줘", "저장해", "저장해줘",
    "remember", "save to memory", "store this", "기억하도록"
]
_EXPLICIT_DELETE = [
    "잊어줘", "잊어 줘", "잊어", "삭제해", "삭제해줘", "메모 지워", "forget", "remove from memory"
]

# 선호/규칙 신호(지속되는 설정)
_PREFERENCE_KEYWORDS = ["앞으로", "계속", "항상", "말투", "호칭", "스타일", "방식", "이렇게", "평소에", "보통", "주로", "기본적으로"]
_PREFERENCE_PATTERNS = [
    "~꼬리", "반말로", "존댓말로", "짧게", "자세히", "쉽게", "영어로",
    "친근하게", "정중하게", "캐주얼하게", "간단하게", "구체적으로", "빠르게", "천천히",
    "이모지 써서", "이모지 없이", "예의바르게", "솔직하게", "부드럽게", "직설적으로"
]

# 장기 목표/반복 과제 신호
_LONG_TERM_HINTS = [
    "장기", "목표", "계획", "습관", "매일", "매주", "매월", "시험", "OPIC", "OPIc", "오픽",
    "프로젝트", "지속", "정기적으로", "알림", "리마인드", "취업", "면접", "자격증", "공부",
    "운동", "다이어트", "건강", "독서", "학습", "토익", "토플", "공무원", "준비", "연습"
]

def classify_intent(user_message: str) -> Tuple["MemoryAction", "MemoryCategory", str]:
    um = _norm(user_message)

    if any(p in um for p in map(_norm, _EXPLICIT_DELETE)):
        return MemoryAction.DELETE, MemoryCategory.UNKNOWN, "explicit_delete"

    if any(p in um for p in map(_norm, _EXPLICIT_SAVE)):
        # 명시적 저장: 카테고리는 내용에서 2차 판정
        if any(k in um for k in map(_norm, _PREFERENCE_KEYWORDS + _PREFERENCE_PATTERNS)):
            return MemoryAction.SAVE, MemoryCategory.STYLE, "explicit_save_style"
        if any(k in um for k in map(_norm, _LONG_TERM_HINTS)):
            return MemoryAction.SAVE, MemoryCategory.GOAL, "explicit_save_goal"
        return MemoryAction.SAVE, MemoryCategory.UNKNOWN, "explicit_save"

    # 묵시적: 지속 규칙/선호
    if any(k in um for k in map(_norm, _PREFERENCE_KEYWORDS + _PREFERENCE_PATTERNS)):
        return MemoryAction.SAVE, MemoryCategory.RULE, "implicit_rule_or_style"

    # 묵시적: 장기목표/반복과제
    if any(k in um for k in map(_norm, _LONG_TERM_HINTS)):
        return MemoryAction.SAVE, MemoryCategory.GOAL, "implicit_goal_or_recurring"

    return MemoryAction.NONE, MemoryCategory.UNKNOWN, "no_signal"

# === 패턴 추출(간단 규칙 + 선택적 LLM 요약) =====================================

def extract_candidates(user_message: str, assistant_response: str) -> List["PatternCandidate"]:
    """대화 한 턴에서 저장할 만한 핵심 문장만 간단 추출"""
    text = user_message
    cans: List[PatternCandidate] = []

    # 스타일/규칙
    if any(p in text for p in _PREFERENCE_PATTERNS) or any(k in text for k in _PREFERENCE_KEYWORDS):
        seg = text.strip()
        cans.append(PatternCandidate(MemoryCategory.STYLE, seg, key=f"style:{hashlib.md5(_norm(seg).encode()).hexdigest()}"))

    # 장기 목표/반복 과제
    if any(k in text for k in _LONG_TERM_HINTS):
        seg = text.strip()
        cans.append(PatternCandidate(MemoryCategory.GOAL, seg, key=f"goal:{hashlib.md5(_norm(seg).encode()).hexdigest()}"))

    # 알림/반복 맥락(“매일/매주 ~해줘”)
    if re.search(r"(매일|매주|매월).{0,10}(해줘|해 주|하기|하자)", text):
        seg = text.strip()
        cans.append(PatternCandidate(MemoryCategory.CONTEXT, seg, key=f"context:{hashlib.md5(_norm(seg).encode()).hexdigest()}"))

    # 규칙으로 분류되지 않았지만 “앞으로 ~해줘” 류 문장
    if re.search(r"(앞으로|계속|항상).{0,10}(해줘|해주세요|해 주|해라|하기)", text):
        seg = text.strip()
        cans.append(PatternCandidate(MemoryCategory.RULE, seg, key=f"rule:{hashlib.md5(_norm(seg).encode()).hexdigest()}"))

    # 중복 키 기준으로 uniq
    uniq: Dict[str, PatternCandidate] = {}
    for c in cans:
        uniq.setdefault(c.key, c)
    return list(uniq.values())

# 선택적 LLM 요약기(있으면 사용, 없으면 규칙만 사용)
async def llm_summarize_patterns(settings, recent_msgs: List["ChatMessage"]) -> Optional[str]:
    try:
        convo_preview = "\n".join([f"- {(m.content or '').strip()}" for m in recent_msgs[-4:]])
        prompt = (
            "다음 대화에서 사용자의 지속 선호/규칙/장기목표만 한 줄씩 요약해줘.\n"
            "형식 예시:\n말투: <짧게>\n규칙: <짧게>\n목표: <짧게>\n"
            f"대화:\n{convo_preview}"
        )
        url = f"{settings.OPENAI_BASE_URL}/chat/completions"
        headers = {"Content-Type": "application/json", "Authorization": f"Bearer {settings.OPENAI_API_KEY}"}
        model_name = "gpt-4o"  # 필요시 환경변수화 가능
        payload: Dict[str, Any] = {
            "model": model_name,
            "messages": [
                {"role": "system", "content": "You are a helpful assistant."},
                {"role": "user", "content": prompt},
            ],
            "temperature": 0.2,
            # OpenAI API body에는 timeout 필드가 없음 → httpx timeout으로만 제어
            # "max_tokens": 128  # 필요 시 제한
        }
        async with httpx.AsyncClient(timeout=20.0) as http:  # 전체 타임아웃 단축
            resp = await http.post(url, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()
        return (data.get("choices", [{}])[0].get("message", {}).get("content", "") or "").strip()
    except httpx.HTTPStatusError as e:
        # 상태 코드와 응답 본문을 함께 로깅 (민감정보 제외)
        status = getattr(e.response, "status_code", None)
        text = None
        try:
            # 본문 길이 제한
            raw = e.response.text
            text = raw[:1000] + ("..." if len(raw) > 1000 else "")
        except Exception:
            text = None
        print(f"LLM summarize failed: HTTPStatusError status={status} body={text}")
        return None
    except (httpx.TimeoutException, KeyError) as e:
        print(f"LLM summarize failed: {type(e).__name__}")
        return None
    except Exception as e:
        print(f"LLM summarize unexpected error: {e}")
        return None

def parse_llm_summary(summary: str) -> Dict[str, str]:
    speech_style = ""
    rule = ""
    goal = ""
    for line in (summary or "").splitlines():
        s = line.strip()
        if s.startswith("말투:"):
            speech_style = s.replace("말투:", "").strip()
        elif s.startswith("규칙:"):
            rule = s.replace("규칙:", "").strip()
        elif s.startswith("목표:"):
            goal = s.replace("목표:", "").strip()
    return {"speech_style": speech_style, "rule": rule, "goal": goal}

# === 엔드포인트에서 호출할 메인 함수 ============================================

def should_persist_this_turn(user_message: str, assistant_response: str) -> Tuple["MemoryAction", "MemoryCategory", str]:
    """
    상위 의사결정: 규칙(명시·묵시) → 민감정보/일회성/부정 가드
    """
    action, category, reason = classify_intent(user_message)

    if action == MemoryAction.SAVE:
        # 저장 가드: 민감·일회성·부정 → 저장 금지
        if contains_sensitive_info(user_message):
            return MemoryAction.NONE, MemoryCategory.UNKNOWN, "blocked_sensitive"
        if looks_ephemeral(user_message):
            return MemoryAction.NONE, MemoryCategory.UNKNOWN, "blocked_ephemeral"
        if contains_negative_intent(user_message):
            return MemoryAction.DELETE, category, "negative_intent_detected"
    return action, category, reason

async def build_user_pattern(
    db: AsyncSession,
    settings,
    pair_id: str,
    recent_msgs: List["ChatMessage"],
    use_llm_summary: bool = True,
) -> Optional[Dict[str, Any]]:
    """
    - 최근 마지막 유저 발화를 기준으로 저장 여부/카테고리 결정
    - 규칙 추출(룰 기반) + 선택적 LLM 요약 병합
    - 안전가드 준수, 중복/업서트
    """
    if not recent_msgs or len(recent_msgs) < 2:
        return None

    last_user = (recent_msgs[-1].content or "")
    prev_assistant = (recent_msgs[-2].content or "")

    action, category, reason = should_persist_this_turn(last_user, prev_assistant)
    if action == MemoryAction.DELETE:
        # 삭제 로직은 별도 구현(예: 키워드 뒤 문구를 파싱해 해당 항목 삭제)
        # 여기서는 신호만 리턴
        return {"action": "delete", "category": category, "reason": reason}

    if action != MemoryAction.SAVE:
        return {"action": "none", "reason": reason}

    # 후보 추출(룰)
    cans = extract_candidates(last_user, prev_assistant)

    # 선택적으로 LLM 요약 병합
    speech_style = ""
    rule = ""
    goal = ""
    if use_llm_summary:
        summary = await llm_summarize_patterns(settings, recent_msgs)
        parsed = parse_llm_summary(summary or "")
        speech_style = parsed.get("speech_style") or ""
        rule = parsed.get("rule") or ""
        goal = parsed.get("goal") or ""

    # 룰 기반 후보에서 카테고리별로 대표 문장 하나만 취함
    for c in cans:
        if c.category == MemoryCategory.STYLE and not speech_style:
            speech_style = c.text
        elif c.category in (MemoryCategory.RULE, MemoryCategory.CONTEXT) and not rule:
            rule = c.text
        elif c.category == MemoryCategory.GOAL and not goal:
            goal = c.text

    # 관심사 추출 (모든 최근 메시지에서)
    interests = set()
    for msg in recent_msgs:
        if msg.role == "user":
            msg_interests = extract_interests(msg.content or "")
            interests.update(msg_interests)
    
    interests_str = ", ".join(sorted(interests)) if interests else ""
    
    # 최종 아무것도 없으면 중단
    if not any([speech_style, rule, goal, interests_str]):
        return {"action": "none", "reason": "no_extract"}

    # 업서트 (관심사 포함)
    await upsert_user_pattern(
        db,
        pair_id=pair_id,
        speech_style=speech_style or None,
        rule=rule or None,
        goal=goal or None,
        interests=interests_str or None,
    )
    return {"action": "save", "category": category, "reason": reason,
            "saved": {"speech_style": speech_style, "rule": rule, "goal": goal, "interests": interests_str}}
