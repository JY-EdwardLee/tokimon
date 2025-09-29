# app/services/dataset_exporter.py
"""
학습용 데이터셋을 내보내는 서비스

"""
from __future__ import annotations

import os
import json
import re
import hashlib
import time
from dataclasses import dataclass
from datetime import datetime
from typing import Iterable, List, Optional, Dict, Any, Set

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import ChatSession, ChatMessage, StSummaryPairCurrent
from ..core.config import settings
import uuid


@dataclass
class ExportStats:
    """
    내보내기 결과 통계
    """
    pair_id: str
    out_file: Optional[str]
    total_messages: int
    used_messages: int
    session_count: int
    last_message_id: Optional[int]


def _ensure_dir(path: str) -> None:
    """
    디렉토리가 없으면 생성
    """
    os.makedirs(path, exist_ok=True)


async def _fetch_pair_messages(
    db: AsyncSession,
    pair_id: str,
    since_message_id: Optional[int] = None,
    limit: Optional[int] = None,
) -> List[ChatMessage]:
    """
    페어의 메시지를 가져옴
    since_message_id: 이전에 가져온 메시지 ID
    limit: 가져올 메시지 수
    """
    q = (
        select(ChatMessage)
        .join(ChatSession, ChatMessage.session_id == ChatSession.id)
        .where(ChatSession.pair_id == pair_id)
    )
    if since_message_id is not None:
        q = q.where(ChatMessage.id > since_message_id)
    q = q.order_by(ChatMessage.created_at.asc(), ChatMessage.id.asc())
    if limit:
        q = q.limit(limit)

    return (await db.execute(q)).scalars().all()


# ------------------------
# 개인정보 마스킹
# ------------------------
_EMAIL_RE = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
_PHONE_RE = re.compile(r"(?:(?:\+?\d{1,3}[ -]?)?\(?\d{2,4}\)?[ -]?\d{3,4}[ -]?\d{4})")
_CARD_RE = re.compile(r"\b(?:\d[ -]*?){13,19}\b")


def mask_text(text: str) -> str:
    """
    간단한 정규식 기반 마스킹. 필요 시 규칙 추가 가능.
    """
    if not text:
        return text
    out = text
    out = _EMAIL_RE.sub("<EMAIL>", out)
    out = _PHONE_RE.sub("<PHONE>", out)
    # 카드 번호는 과도 탐지 가능성 -> 숫자연속 13~19자리로 매우 보수적으로 마스킹
    out = _CARD_RE.sub("<CARD>", out)
    return out


def _filter_and_merge_messages(messages: List[ChatMessage]) -> List[Dict[str, str]]:
    """
    메시지를 필터링하고 병합
    user와 assistant 메시지만 남기고, 연속된 메시지는 병합
    """
    kept_roles = {"user", "assistant"}
    filtered: List[Dict[str, str]] = []

    def push(role: str, content: str):
        if not content:
            return
        content = mask_text(content.strip())
        if not content:
            return
        if filtered and filtered[-1]["role"] == role:
            filtered[-1]["content"] += "\n" + content
        else:
            filtered.append({"role": role, "content": content})

    for m in messages:
        if m.role not in kept_roles:
            continue
        push(m.role, m.content)

    return filtered


# ------------------------
# 스키마 검증 (필수 필드 및 타입 일치 검증)
# ------------------------
def _validate_record(record: Dict[str, Any]) -> None:
    # record가 dict인지 검증
    if not isinstance(record, dict):
        raise ValueError("record must be a dict")
    # 필수 필드 검증
    for key in ("pair_id", "messages", "meta"):
        if key not in record:
            raise ValueError(f"record missing required field: {key}")
    if not isinstance(record["pair_id"], str):
        raise ValueError("pair_id must be str")
    if not isinstance(record["messages"], list):
        raise ValueError("messages must be list")
    for msg in record["messages"]:
        if not isinstance(msg, dict):
            raise ValueError("message must be dict")
        if msg.get("role") not in ("user", "assistant"):
            raise ValueError("message.role must be 'user' or 'assistant'")
        if not isinstance(msg.get("content", ""), str):
            raise ValueError("message.content must be str")
    if not isinstance(record["meta"], dict):
        raise ValueError("meta must be dict")


# ------------------------
# 원자적 쓰기 도구 (체크섬과 재시도) > 
# 파일 내보내기 시 안정성 보장
# 실제 path 대신 임시 파일(path.tmp) 에 먼저 저장
# 다 쓴 뒤 디스크까지 반영(flush + fsync)
# 마지막에 os.replace(tmp, path) → 운영체제가 파일을 "한 번에 교체"함
# ------------------------
# 해시 계산 함수
def _sha256_bytes(data: bytes) -> str:
    h = hashlib.sha256()
    h.update(data)
    return h.hexdigest()

# 원자적 쓰기 함수
def _atomic_write(path: str, data: bytes, max_bytes: Optional[int] = None, retries: int = 3, backoff: float = 0.2) -> str:
    # 파일 크기 제한 검사
    if max_bytes is not None and len(data) > max_bytes:
        raise ValueError(f"file exceeds size limit: {len(data)} > {max_bytes}")
    
    # 디렉토리 생성
    _ensure_dir(os.path.dirname(path))
    tmp_path = f"{path}.tmp.{os.getpid()}.{uuid.uuid4().hex}" # UUID로 임시파일 생성 (충돌 방지)
    
    # 재시도
    last_err: Optional[BaseException] = None
    for i in range(retries):
        try:
            with open(tmp_path, "wb") as f:
                f.write(data)
                f.flush()
                os.fsync(f.fileno())
            os.replace(tmp_path, path)
            return _sha256_bytes(data)
        except BaseException as e:
            last_err = e
            # cleanup tmp best-effort
            try:
                if os.path.exists(tmp_path):
                    os.remove(tmp_path)
            except Exception:
                pass
            time.sleep(backoff * (2 ** i))
    assert last_err is not None
    raise last_err


async def export_pair_dataset(
    db: AsyncSession,
    pair_id: str,
    out_base_dir: str = "data/datasets",
    since_message_id: Optional[int] = None,
    include_system: bool = True,
    include_pair_summary: bool = False,
    hard_cap_messages: Optional[int] = None,
    max_file_bytes: Optional[int] = None,
) -> ExportStats:
    """
    페어의 메시지를 가져옴
    """
    # 0) 이전 manifest 로드하여 증분 기준 자동 설정(옵션)
    pair_dir = os.path.join(out_base_dir, "pairs", str(pair_id))
    manifest_path = os.path.join(pair_dir, "manifest.json")
    prev_last_message_id: Optional[int] = None
    if since_message_id is None and os.path.exists(manifest_path):
        try:
            with open(manifest_path, "r", encoding="utf-8") as f:
                prev = json.load(f)
                prev_last_message_id = prev.get("last_message_id")
        except Exception:
            prev_last_message_id = None

    baseline = since_message_id if since_message_id is not None else prev_last_message_id

    # 1) 메시지 가져오기
    msgs = await _fetch_pair_messages(
        db,
        pair_id=pair_id,
        since_message_id=baseline,
        limit=hard_cap_messages,
    )
    total_messages = len(msgs)

    # 2) 시스템 컨텍스트 구성 (선택)
    system_blocks: List[str] = []
    if include_system and getattr(settings, "ALWAYS_ON_MEMORY", None):
        system_blocks.append(
            "[ALWAYS-ON MEMORY]\n"
            "Use the following user memory only if relevant. If it conflicts with new messages, prefer the new messages.\n"
            f"{settings.ALWAYS_ON_MEMORY}"
        )
    if include_pair_summary:
        pair_cur = (
            await db.execute(
                select(StSummaryPairCurrent).where(StSummaryPairCurrent.pair_id == pair_id)
            )
        ).scalar_one_or_none()
        if pair_cur and pair_cur.summary_text:
            system_blocks.append(f"[PAIR SUMMARY]\n{pair_cur.summary_text}")

    system_text = "\n\n".join(system_blocks) if system_blocks else None

    # 3) 메시지 필터링 및 병합
    chat_messages = _filter_and_merge_messages(msgs)

    # 4) record 구성
    session_ids: Set[str] = {m.session_id for m in msgs}
    first_created_at = msgs[0].created_at.isoformat() if msgs else None
    last_created_at = msgs[-1].created_at.isoformat() if msgs else None
    last_message_id = msgs[-1].id if msgs else None

    # pair.jsonl에 저장할 record 구성
    record: Dict[str, Any] = {
        "pair_id": str(pair_id),
        "messages": chat_messages,
        "meta": {
            "session_ids": list(sorted(session_ids)),
            "created_range": [first_created_at, last_created_at],
            "message_count": len(chat_messages),
            "source_total_messages": total_messages,
            "since_message_id": baseline,
        },
    }
    if system_text:
        record["system"] = system_text

    # 증분 내보내기 방지: 새로운 메시지가 없으면 쓰지 않고 종료
    # 비교 기준을 baseline으로 통일
    cmp_baseline = baseline
    if last_message_id is None or (cmp_baseline is not None and last_message_id <= cmp_baseline):
        return ExportStats(
            pair_id=str(pair_id),
            out_file=None,
            total_messages=total_messages,
            used_messages=len(chat_messages),
            session_count=len(session_ids),
            last_message_id=last_message_id,
        )

    # 5) 파일 쓰기 (versioned export + latest snapshot + manifest)
    exports_dir = os.path.join(pair_dir, "exports")
    _ensure_dir(exports_dir)

    ts = datetime.utcnow().strftime("%Y%m%d_%H%M%S")
    export_path = os.path.join(exports_dir, f"export_{ts}.jsonl")
    latest_path = os.path.join(pair_dir, "pair.jsonl")

    # 직렬화 + 스키마, 타입입 검증
    _validate_record(record)
    payload = (json.dumps(record, ensure_ascii=False) + "\n").encode("utf-8")

    # export file 쓰기 (원자적, 체크섬, 사이즈 제한, 재시도)
    # 원자적 쓰기로 파일 내보내기 안전성 보장
    checksum = _atomic_write(export_path, payload, max_bytes=max_file_bytes)

    # latest snapshot 쓰기
    # 가장 최신의 데이터셋셋
    # export file과 동일한 체크섬으로 쓰기
    _atomic_write(latest_path, payload, max_bytes=max_file_bytes)

    # manifest 쓰기
    # 이 페어(유저 - 몬스터) 간의 내보내기 기록을 추적
    # 내보내기 파일의 체크섬을 포함하여 내보내기 기록을 추적
    manifest = {
        "pair_id": str(pair_id),
        "last_message_id": last_message_id,
        "last_export": ts,
        "last_export_file": os.path.relpath(export_path, start=pair_dir),
        "counts": {
            "total_messages": total_messages,
            "used_messages": len(chat_messages),
            "session_count": len(session_ids),
        },
        "options": {
            "include_system": include_system,
            "include_pair_summary": include_pair_summary,
            "hard_cap_messages": hard_cap_messages,
            "max_file_bytes": max_file_bytes,
        },
        "checksum": checksum,
    }
    manifest_bytes = json.dumps(manifest, ensure_ascii=False, indent=2).encode("utf-8")
    _atomic_write(manifest_path, manifest_bytes, max_bytes=max_file_bytes)

    return ExportStats(
        pair_id=str(pair_id),
        out_file=export_path,
        total_messages=total_messages,
        used_messages=len(chat_messages),
        session_count=len(session_ids),
        last_message_id=last_message_id,
    )
