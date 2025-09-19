from sqlalchemy import Column, String, DateTime, func, ForeignKey
from ..db.base import Base


class UserMirror(Base):
    __tablename__ = "users_mirror"

    external_user_id = Column(String, primary_key=True)
    display_name = Column(String, nullable=True)
    last_seen_at = Column(DateTime, server_default=func.now(), onupdate=func.now())

class MonsterMirror(Base):
    __tablename__ = "monsters_mirror"

    external_monster_id = Column(String, primary_key=True)
    external_user_id = Column(String, ForeignKey('users_mirror.external_user_id'))
    display_name = Column(String, nullable=True)
    last_seen_at = Column(DateTime, server_default=func.now(), onupdate=func.now())