# app/models/memory.py
from sqlalchemy import (
    String, Text, Integer, DateTime, ForeignKey, UniqueConstraint,
    Index, Numeric
    )
from sqlalchemy.sql import func, text
from sqlalchemy.orm import relationship, Mapped, mapped_column
from sqlalchemy.dialects.postgresql import UUID, JSONB, BIGINT
from app.db.base import Base 

# 0) 유저-몬스터 페어 테이블
class UserMonsterPair(Base):
    __tablename__ = "user_monster_pair" #<유저-몬스터 페어>

    id: Mapped[str] = mapped_column(UUID(as_uuid=True), primary_key=True,
                                    server_default=text("gen_random_uuid()"))
    external_user_id: Mapped[str] = mapped_column(
        String, ForeignKey("users_mirror.external_user_id", ondelete="CASCADE"), nullable=False
    )
    external_monster_id: Mapped[str] = mapped_column(
        String, ForeignKey("monsters_mirror.external_monster_id", ondelete="CASCADE"), nullable=False
    )
    created_at: Mapped = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    last_seen_at: Mapped = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        # 유저-몬스터 페어 고유 (봇×유저)
        UniqueConstraint("external_user_id", "external_monster_id", name="uq_pair"), # 유니크 제약조건
        Index("ix_pair_monster_seen", "external_monster_id", "last_seen_at"), # 복합 인덱스
    )

# 1) 세션
class ChatSession(Base):
    __tablename__ = "chat_session" #<세션>

    # 스프링 서버의 chat_session_id를 그대로 PK로
    id: Mapped[str] = mapped_column(String(64), primary_key=True)

    external_user_id: Mapped[str] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("external_user.id", ondelete="CASCADE"),
        nullable=False
    )
    pair_id: Mapped[str] = mapped_column(
        UUID(as_uuid=True), ForeignKey("user_monster_pair.id", ondelete="CASCADE"), nullable=False
    )
    status: Mapped[str] = mapped_column(String(16), server_default=text("'active'"))
    channel: Mapped[str | None] = mapped_column(String(32))
    model_name: Mapped[str | None] = mapped_column(String(64))
    started_at: Mapped = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    last_activity_at: Mapped = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

    __table_args__ = (
        Index("ix_session_pair_last", "pair_id", "last_activity_at"), # 복합 인덱스
    )

# 2) (옵션) 메시지: FK 타입을 세션과 일치(String)로
class ChatMessage(Base):
    __tablename__ = "chat_message" #<메시지>

    id: Mapped[int] = mapped_column(BIGINT, primary_key=True, autoincrement=True)
    session_id: Mapped[str] = mapped_column(
        String(64), ForeignKey("chat_session.id", ondelete="CASCADE"), nullable=False
    )
    turn_no: Mapped[int] = mapped_column(Integer, nullable=False)
    role: Mapped[str] = mapped_column(String(16), nullable=False)  # user|assistant|system|tool
    content: Mapped[str] = mapped_column(Text, nullable=False)
    tokens_in: Mapped[int | None] = mapped_column(Integer)
    tokens_out: Mapped[int | None] = mapped_column(Integer)
    meta: Mapped[dict] = mapped_column(JSONB, server_default=text("'{}'::jsonb"), nullable=False)
    created_at: Mapped = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)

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
    compression_ratio: Mapped[float | None] = mapped_column(Numeric(6, 3))
    version: Mapped[int] = mapped_column(Integer, server_default=text("1"), nullable=False)
    updated_at: Mapped = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    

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
    created_at: Mapped = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)


# 4) 전역 요약 = 페어 기준
class StSummaryPairCurrent(Base):
    __tablename__ = "st_summary_pair_current"
    pair_id: Mapped[str] = mapped_column(
        UUID(as_uuid=True), 
        ForeignKey("user_monster_pair.id", ondelete="CASCADE"), 
        primary_key=True
    )
    summary_text: Mapped[str] = mapped_column(Text, nullable=False)
    tokens_est: Mapped[int] = mapped_column(Integer, server_default=text("0"), nullable=False)
    version: Mapped[int] = mapped_column(Integer, server_default=text("1"), nullable=False)
    updated_at: Mapped = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)