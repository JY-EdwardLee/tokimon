# app/models/memory.py
from datetime import datetime
import uuid
from typing import Optional, List
from sqlalchemy import (
    String, Text, Integer, DateTime, ForeignKey, UniqueConstraint,
    Index, Numeric, Enum
    )
from sqlalchemy.sql import func, text
from sqlalchemy.orm import relationship, Mapped, mapped_column
from sqlalchemy.dialects.postgresql import UUID, JSONB, BIGINT
from app.db.base import Base
from sqlalchemy.orm import Mapped, mapped_column
from datetime import datetime
import enum, uuid

# 0) 유저-몬스터 페어 테이블
class UserMonsterPair(Base):
    __tablename__ = "user_monster_pair" #<유저-몬스터 페어>

    id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), primary_key=True, server_default=text("gen_random_uuid()")
    ) # user_monster_pair_id(UUID)
    external_user_id: Mapped[str] = mapped_column(
        String, ForeignKey("users_mirror.external_user_id", ondelete="CASCADE"), nullable=False
    ) # external_user_id(String) <- users_mirror.external_user_id가 사전 생성되어 있어야 함
    external_monster_id: Mapped[str] = mapped_column(
        String, ForeignKey("monsters_mirror.external_monster_id", ondelete="CASCADE"), nullable=False
    ) # external_monster_id(String) <- monsters_mirror.external_monster_id가 사전 생성되어 있어야 함
    
    # 몬스터 개성 정보
    monster_name: Mapped[Optional[str]] = mapped_column(String(100)) # 몬스터 이름
    user_nickname: Mapped[Optional[str]] = mapped_column(String(100)) # 몬스터가 사용자를 부를 이름
    monster_traits: Mapped[Optional[str]] = mapped_column(Text) # 몬스터의 특성 (줄글)
    speech_style: Mapped[Optional[int]] = mapped_column(Integer) # 말투 스타일 (모델 선택용)
    
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    ) # created_at(DateTime)
    last_seen_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    ) # last_seen_at(DateTime)

    __table_args__ = (
        # 유저-몬스터 페어 고유 (봇×유저)
        UniqueConstraint("external_user_id", "external_monster_id", name="uq_pair"), # 유니크 제약조건
        Index("ix_pair_monster_seen", "external_monster_id", "last_seen_at"), # 복합 인덱스
    )

# 1) 세션
class ChatSession(Base):
    __tablename__ = "chat_session" #<세션>

    # 스프링 서버의 chat_session_id를 increment로 생성 후 PK로 (문자열 컬럼이므로 ::text 캐스팅)
    id: Mapped[str] = mapped_column(String(64), primary_key=True, server_default=text("nextval('chat_session_id_seq')::text"))

    external_user_id: Mapped[str] = mapped_column(
        String, ForeignKey("users_mirror.external_user_id", ondelete="CASCADE"), nullable=False
    ) # external_user_id(String) <- users_mirror.external_user_id가 사전 생성되어 있어야 함
    pair_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("user_monster_pair.id", ondelete="CASCADE"), nullable=False
    ) # pair_id(UUID) <- user_monster_pair.id가 사전 생성되어 있어야 함
    status: Mapped[str] = mapped_column(String(16), server_default=text("'active'")) # 세션의 상태(active | inactive)
    type: Mapped[Optional[str]] = mapped_column(String(32)) # 채팅 채널(String)
    model_name: Mapped[Optional[str]] = mapped_column(String(64)) # 모델 이름(String)
    argument: Mapped[Optional[str]] = mapped_column(String(64)) # 인수(String)
    topic: Mapped[Optional[str]] = mapped_column(String(64)) # 주제(String)
    monster_profile: Mapped[Optional[dict]] = mapped_column(JSONB) # 몬스터 프로필(JSONB)
    theme: Mapped[Optional[str]] = mapped_column(String(64)) # 테마(String)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
        )
    last_activity_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
        )

    # 역참조: 세션에 속한 메시지들
    messages: Mapped[List["ChatMessage"]] = relationship(
        back_populates="session", cascade="all, delete-orphan"
    )

    __table_args__ = (
        Index("ix_session_pair_last", "pair_id", "last_activity_at"), # 복합 인덱스
    )

# 1-2) (옵션) 메시지: FK 타입을 세션과 일치(String)로
class ChatMessage(Base):
    __tablename__ = "chat_message" #<메시지>

    id: Mapped[int] = mapped_column(BIGINT, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("chat_session.id", ondelete="CASCADE"), nullable=False
    ) # session_id(String) <- chat_session.id가 사전 생성되어 있어야 함
    turn_no: Mapped[int] = mapped_column(Integer, nullable=False) # 턴(최근 N턴 참조를 위한 속성) <- chat_session.messages의 turn_no가 연속적으로 증가
    role: Mapped[str] = mapped_column(String(16), nullable=False)  #<role> user|monster|system|tool
    content: Mapped[str] = mapped_column(Text, nullable=False) # 
    tokens_in: Mapped[Optional[int]] = mapped_column(Integer)
    tokens_out: Mapped[Optional[int]] = mapped_column(Integer)
    meta: Mapped[dict] = mapped_column(JSONB, server_default=text("'{}'::jsonb"), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    session: Mapped["ChatSession"] = relationship(back_populates="messages")

    __table_args__ = (
        UniqueConstraint("session_id", "turn_no", name="uq_message_session_turn"), # 유니크 제약조건
        Index("ix_message_session_created", "session_id", "created_at"), # 복합 인덱스
    )


# 3) 세션 롤링 요약(현재본): FK 타입을 세션과 일치(String)로
class StSummarySessionCurrent(Base):
    __tablename__ = "st_summary_session_current" #<세션 롤링 요약(현재본)>

    session_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("chat_session.id", ondelete="CASCADE"), primary_key=True
    )
    summary_text: Mapped[str] = mapped_column(Text, nullable=False)
    turns_covered_lo: Mapped[int] = mapped_column(Integer, nullable=False)
    turns_covered_hi: Mapped[int] = mapped_column(Integer, nullable=False)
    turns_total: Mapped[int] = mapped_column(Integer, nullable=False)
    tokens_est: Mapped[int] = mapped_column(Integer, nullable=False)
    compression_ratio: Mapped[Optional[float]] = mapped_column(Numeric(6, 3))
    version: Mapped[int] = mapped_column(Integer, server_default=text("1"), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    

class StSummarySessionHistory(Base):
    __tablename__ = "st_summary_session_history" #<세션 롤링 요약(이력)>

    id: Mapped[int] = mapped_column(BIGINT, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("chat_session.id", ondelete="CASCADE"), nullable=False
    )
    summary_text: Mapped[str] = mapped_column(Text, nullable=False)
    turns_covered_lo: Mapped[int] = mapped_column(Integer, nullable=False)
    turns_covered_hi: Mapped[int] = mapped_column(Integer, nullable=False)
    turns_total: Mapped[int] = mapped_column(Integer, nullable=False)
    tokens_est: Mapped[int] = mapped_column(Integer, nullable=False)
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)


# 4) 전역 요약 = 페어 기준
class StSummaryPairCurrent(Base):
    __tablename__ = "st_summary_pair_current"
    pair_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        ForeignKey("user_monster_pair.id", ondelete="CASCADE"), 
        primary_key=True
    )
    summary_text: Mapped[str] = mapped_column(Text, nullable=False)
    tokens_est: Mapped[int] = mapped_column(Integer, server_default=text("0"), nullable=False)
    version: Mapped[int] = mapped_column(Integer, server_default=text("1"), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

# 5) 유저 패턴 (지침 활용)
class UserPattern(Base):
    __tablename__ = "user_pattern" #<유저 패턴>
    id : Mapped[int] = mapped_column(BIGINT, primary_key=True, autoincrement=True)
    pair_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), 
        ForeignKey("user_monster_pair.id", ondelete="CASCADE"),
        nullable=False
    )
    speech_style : Mapped[str] = mapped_column(String(64), nullable=False)
    rule:         Mapped[str] = mapped_column(Text, default="")
    goal:         Mapped[str] = mapped_column(Text, default="")
    interests : Mapped[str] = mapped_column(Text, nullable=False)
    updated_at : Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    __table_args__ = (
        UniqueConstraint("pair_id", name="uq_user_pattern_pair"),
    )

# 6) 메모리
class MemoryCategory(str, enum.Enum):
    STYLE="style"; RULE="rule"; GOAL="goal"; CONTEXT="context"

# 7) 메모리 아이템
class MemoryItem(Base):
    __tablename__ = "memory_item"
    id:        Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    pair_id:   Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), index=True, nullable=False)
    category:  Mapped[MemoryCategory] = mapped_column(Enum(MemoryCategory), nullable=False)
    content:   Mapped[str] = mapped_column(Text, nullable=False)
    key_hash:  Mapped[str] = mapped_column(String(64), nullable=False)  # 중복 방지 키
    confidence:Mapped[float] = mapped_column(default=0.9)
    expires_at:Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at:Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        UniqueConstraint("pair_id","key_hash", name="uq_memory_item_pair_key"),
        Index("ix_memory_item_pair_cat", "pair_id", "category"),
    )
