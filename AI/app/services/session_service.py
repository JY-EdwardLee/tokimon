# app/services/session_service.py
from typing import Optional
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models import (
    UserMirror,
    MonsterMirror,
    ChatSession,
    UserMonsterPair,
)


class SessionService:
    """세션 및 엔티티 관리 전담 서비스"""
    
    def __init__(self, db: AsyncSession):
        self.db = db

    async def ensure_user_monster_mirrors(self, user_id: str, monster_id: str, 
                                        user_nickname: str = None, monster_name: str = None) -> None:
        """external_user와 external_monster가 존재하는지 확인 후 없으면 생성"""
        # external_user 확인 및 생성
        user_result = await self.db.execute(
            select(UserMirror).where(UserMirror.external_user_id == user_id)
        )
        if user_result.scalar_one_or_none() is None:
            user = UserMirror(external_user_id=user_id)
            self.db.add(user)
            await self.db.commit()
            await self.db.refresh(user)
            
        # external_monster 확인 및 생성
        monster_result = await self.db.execute(
            select(MonsterMirror).where(MonsterMirror.external_monster_id == monster_id)
        )
        if monster_result.scalar_one_or_none() is None:
            monster = MonsterMirror(external_monster_id=monster_id, display_name=monster_name)
            self.db.add(monster)
            await self.db.commit()
            await self.db.refresh(monster)

    async def update_pair(self, pair_id: int, 
                        monster_name: str = None, user_nickname: str = None,
                        speech_style: int = None) -> UserMonsterPair:
        """유저-몬스터 페어 정보를 업데이트"""
        # 페어 조회
        result = await self.db.execute(
            select(UserMonsterPair).where(UserMonsterPair.id == pair_id)
        )
        pair = result.scalar_one_or_none()
        
        if pair is None:
            raise ValueError(f"페어를 찾을 수 없습니다: pair_id={pair_id}")
        
        # 필드 업데이트 (None이 아닌 값만)
        if monster_name is not None:
            pair.monster_name = monster_name
        if user_nickname is not None:
            pair.user_nickname = user_nickname
        if speech_style is not None:
            pair.speech_style = speech_style
        
        await self.db.commit()
        await self.db.refresh(pair)
        
        return pair


    async def get_or_create_pair(self, user_id: str, monster_id: str, 
                               monster_name: str = None, user_nickname: str = None, 
                               monster_traits: str = None, speech_style: int = None, type: str = None) -> UserMonsterPair:
        """유저-몬스터 페어를 조회하거나 없으면 생성"""
        # 미러 엔티티 확보
        await self.ensure_user_monster_mirrors(user_id, monster_id, user_nickname, monster_name)
        print(f"[DEBUG] type: {type}", flush=True)
        if type == "FRIEND":
            result = await self.db.execute(
                select(UserMonsterPair).where(
                    UserMonsterPair.external_monster_id == monster_id
                ).order_by(UserMonsterPair.created_at.asc()).limit(1)
            )
            print(f"[DEBUG] result: {result}", flush=True)
        else:
            result = await self.db.execute(
                select(UserMonsterPair).where(
                    (UserMonsterPair.external_user_id == user_id)
                    & (UserMonsterPair.external_monster_id == monster_id)
                )
            )
        
        pair = result.scalar_one_or_none()
        
        # 페어가 없으면 생성
        if pair is None:
            pair = UserMonsterPair(
                external_user_id=user_id, 
                external_monster_id=monster_id,
                monster_name=monster_name,
                user_nickname=user_nickname,
                monster_traits=monster_traits,
                speech_style=speech_style,
            )
            self.db.add(pair)
            await self.db.commit()
            await self.db.refresh(pair)
            
        return pair

    async def create_session(self, user_id: str, monster_id: str, 
                           monster_name: str = None, user_nickname: str = None, monster_traits: str = None,
                           type: Optional[str] = None, argument: Optional[str] = None, topic: Optional[str] = None, 
                           theme: Optional[str] = None, monster_profile = None) -> ChatSession:
        """새 채팅 세션 생성"""
        # 1) 유저-몬스터 페어 확보
        if type != "FRIEND":
            pair = await self.get_or_create_pair(user_id, monster_id, monster_name, user_nickname, monster_traits)
        else:
            pair = await self.get_or_create_pair(user_id, monster_id, monster_name, user_nickname, monster_traits, type = type)

        # 2) 세션 생성
        session = ChatSession(
            external_user_id=user_id,
            pair_id=pair.id,
            type=type,
            argument=argument,
            topic=topic,
            theme=theme,
            monster_profile=monster_profile.dict() if monster_profile else None,
        )
        
        self.db.add(session)
        await self.db.commit()
        await self.db.refresh(session)
        return session

    async def get_pair_info(self, pair_id: int) -> Optional[dict]:
        """페어의 몬스터 개성 정보를 가져옴"""
        result = await self.db.execute(
            select(UserMonsterPair).where(UserMonsterPair.id == pair_id)
        )
        pair = result.scalar_one_or_none()
        if pair:
            return {
                "monster_name": pair.monster_name,
                "user_nickname": pair.user_nickname,
                "monster_traits": pair.monster_traits,
                "speech_style": pair.speech_style
            }
        return None
