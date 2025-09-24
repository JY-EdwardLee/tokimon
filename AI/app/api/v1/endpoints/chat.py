# app/api/v1/endpoints/chat.py
from fastapi import APIRouter, Depends, Query, Body
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel, Field
from ....services.session_service import SessionService
from ....services.memory_service import MemoryService
from ....services.conversation_service import ConversationService
from ....services.model_loader import chat_completion
from ....db.base import get_db
from typing import Literal, Optional


router = APIRouter()

# 의존성 주입을 위한 헬퍼 함수들
def get_session_service(db: AsyncSession = Depends(get_db)) -> SessionService:
    return SessionService(db)

def get_memory_service(db: AsyncSession = Depends(get_db)) -> MemoryService:
    return MemoryService(db)

def get_conversation_service(
    session_service: SessionService = Depends(get_session_service),
    memory_service: MemoryService = Depends(get_memory_service)
) -> ConversationService:
    return ConversationService(session_service, memory_service)

# Pydantic 모델 정의
class MonsterProfileData(BaseModel):
    hobby: Optional[str] = Field(None, description="몬스터 취미", example="독서")
    values: Optional[str] = Field(None, description="몬스터 가치관", example="성실함")
    job: Optional[str] = Field(None, description="몬스터 직업", example="연구원")
    age: Optional[int] = Field(None, description="몬스터 나이", example=25)
    gender: Optional[str] = Field(None, description="몬스터 성별", example="FEMALE")

# 유저-몬스터 페어 조회/생성
@router.post(
    "/pairs/",
    summary="유저-몬스터 페어 조회/생성",
    description=(
        "주어진 user_id와 monster_id 조합으로 페어를 조회하고, 존재하지 않으면 생성합니다.\n"
        "추가로 몬스터 이름/사용자 별칭/몬스터 특성 정보를 함께 설정할 수 있습니다."
        "\n 해당 API는 세션 생성 전에 자동으로 호출됩니다."
    ),
    response_description="생성되었거나 조회된 페어의 메타데이터를 반환합니다.",
)
async def get_or_create_pair(
    user_id: str = Query(..., description="메인 서버의 사용자 ID", example="1"),
    monster_id: str = Query(..., description="메인 서버의 몬스터 ID", example="2"),
    monster_name: str | None = Query(None, description="몬스터 표시 이름", example="아르고스"),
    user_nickname: str | None = Query(None, description="몬스터가 사용자를 부를 별명", example="주인님"),
    monster_traits: str | None = Query(None, description="몬스터의 성향/특성 메모", example="차분하고 분석적"),
    speech_style: int | None = Query(None, description="몬스터의 발화 스타일 \n 0: 기본 \n 1: 귀엽 \n 2: 냉소 \n 3: 소심", example=1),
    session_service: SessionService = Depends(get_session_service)
):
    # speech_style이 None이면 기본값 1로 설정
    if speech_style is None:
        speech_style = 1
    
    pair = await session_service.get_or_create_pair(user_id, monster_id, monster_name, user_nickname, monster_traits, speech_style)
    return {
        "pair_id": pair.id,
        "user_id": pair.external_user_id,
        "monster_id": pair.external_monster_id,
        "monster_name": pair.monster_name,
        "user_nickname": pair.user_nickname,
        "monster_traits": pair.monster_traits,
        "speech_style": pair.speech_style
    }

# 세션 생성하기
@router.post(
    "/sessions/",
    summary="세션 생성하기",
    description=(
        "특정 유저-몬스터 페어에 대한 채팅 세션을 생성합니다.\n"
        "세션은 대화 이력과 요약을 관리하는 기본 단위입니다.\n"
        "유저-몬스터 간 채팅방에서는 type='default' 로 호출을 보내주세요.\n"
        "토론(debate) 세션에서는 type='debate' 로 호출을 보내주세요.\n"
        "소개팅(blind_date) 세션에서는 type='blind_date' 로 호출을 보내주세요.\n"
    ),
    response_description="생성된 세션의 ID와 기본 속성을 반환합니다. (생성된 세션 ID를 통해 메시지 추가 API를 호출할 수 있습니다.)",
)
async def create_chat_session(
    user_id: str = Query(..., description="메인 서버의 사용자 ID", example="1"),
    monster_id: str = Query(..., description="메인 서버의 몬스터 ID", example="2"),
    monster_name: str | None = Query(None, description="몬스터 표시 이름", example="아르고스"),
    user_nickname: str | None = Query(None, description="몬스터가 사용자를 부를 별명", example="주인님"),
    monster_traits: str | None = Query(None, description="몬스터의 성향/특성 메모", example="차분하고 분석적"),
    type: str = Query("default", description="세션 타입/채널", example="default | debate | blind_date"),
    argument: str | None = Query(None, description="(선택) 토론(debate) 세션에서 몬스터가 선택한 주장을 전달합니다."),
    topic: str | None = Query(None, description="(선택) 세션 주제/타이틀"),
    theme: str | None = Query(None, description="(선택) 소개팅에서 사용하는 주제/테마"),
    monster_profile: MonsterProfileData | None = Body(None, description="소개팅에서 활용하는 몬스터 프로필 정보"),
    session_service: SessionService = Depends(get_session_service)
):
    session = await session_service.create_session(
        user_id,
        monster_id,
        monster_name,
        user_nickname,
        monster_traits,
        type=type,
        argument=argument,
        topic=topic,
        theme=theme,
        monster_profile=monster_profile
    ) # 세션 생성
    return {"session_id": session.id}

# 메시지 보내기
@router.post(
    "/messages/",
    summary="메시지 보내기",
    description=(
        "지정된 세션에 메시지를 추가하고, 모델의 응답을 반환합니다.\n"
        "role이 'user'이면 사용자 입력, 'monster'는 몬스터 발화, 'system'/'tool'은 내부 제어용입니다."
    ),
    tags=["User-Monster chat"],
    response_description="추가된 메시지의 ID와 모델 응답을 반환합니다.",
)
async def send_message(
    session_id: str = Query(..., description="대상 세션 ID", example="12345"),
    content: str = Query(..., description="보낼 메시지 내용", example="안녕! 오늘 기분 어때?"),
    role: Literal["user", "monster", "system", "tool"] = Query(
        "user", description="메시지 역할(role)"
    ),
    conversation_service: ConversationService = Depends(get_conversation_service)
):
    response = await conversation_service.add_message(session_id, role, content)
    return {"message_id": response.id, "response": response.content}

# 토론 주장을 전송
@router.post(
    "/arguments/",
    summary="토론 주장을 전송",
    description=(
        "세션에 몬스터의 주장을 추가합니다. 내부적으로 monster 역할의 메시지로 저장됩니다."
    ),
    tags=["Monster-Monster chat"],
    response_description="추가된 주장을 ID와 내용을 반환합니다.",
)
async def send_argument(
    session_id: str = Query(..., description="대상 세션 ID", example="12345"),
    argument: str = Query(..., description="몬스터의 주장 내용", example="나는 A 전략이 더 효율적이라고 생각해."),
    conversation_service: ConversationService = Depends(get_conversation_service)
):
    response = await conversation_service.add_monster_message(session_id, argument)
    return {"message_id": response.id, "argument": response.content}

# 소개팅 멘트를 전송
@router.post(
    "/ment/",
    summary="소개팅 멘트 전송",
    description=(
        "세션에 소개팅 멘트를 추가합니다. 내부적으로 monster 역할의 메시지로 저장됩니다."
    ),
    tags=["Monster-Monster chat"],
    response_description="추가된 멘트 메시지의 ID와 내용을 반환합니다.",
)
async def send_ment(
    session_id: str = Query(..., description="대상 세션 ID", example="12345"),
    ment: str = Query(..., description="몬스터의 멘트 내용", example="오늘 만나 뵙게 되어 정말 반가워요"),
    conversation_service: ConversationService = Depends(get_conversation_service)
):
    response = await conversation_service.add_monster_message(session_id, ment)
    return {"message_id": response.id, "ment": response.content}

# 테스트용
@router.post(
    "/test-chat/",
    summary="테스트용 채팅",
    description=(
        "간단한 테스트용 채팅 엔드포인트입니다. 실제 세션이나 DB 저장 없이 모델 응답만 확인합니다."
    ),
    tags=["Test"],
    response_description="모델의 응답을 반환합니다.",
)
async def test_chat(
    content: str = Query(..., description="테스트 프롬프트에 이어 붙일 사용자 입력"),
):
    response = await chat_completion("테스트 입니다. 어떤 요청이든 '마이크쳌~' 이라고 말해주세요.", content)
    return {"message": response}

# Function Calling 테스트용
@router.post(
    "/test-tools/",
    summary="Function Calling 테스트",
    description=(
        "Function Calling 기능을 테스트합니다. DB 조작 함수들을 호출할 수 있습니다."
    ),
    tags=["Test"],
    response_description="도구를 사용한 모델의 응답을 반환합니다.",
)
async def test_tools(
    content: str = Query(..., description="사용자 입력 (도구 사용 요청 포함)"),
    db: AsyncSession = Depends(get_db)
):
    from ....services.model_loader import chat_completion_with_tools
    
    system_prompt = """당신은 도움이 되는 AI 어시스턴트입니다. 
사용자가 요청하면 적절한 도구를 사용해서 정보를 제공하세요.
예: 시간을 물어보면 get_current_time 도구를 사용하고,
세션 정보를 물어보면 get_session_info 도구를 사용하세요."""
    
    response = await chat_completion_with_tools(system_prompt, content, db)
    return {"message": response}

# 모델 풀 상태 확인
@router.get(
    "/models/status/",
    summary="모델 풀 상태 확인",
    description="현재 로드된 모델들의 상태를 확인합니다.",
    tags=["Models"],
    response_description="로드된 모델 목록과 메모리 사용량을 반환합니다.",
)
async def get_model_status():
    from ....services.model_pool import model_pool
    
    status = model_pool.get_memory_usage()
    return {
        "status": "success",
        "data": status
    }

# 특정 모델 미리 로드
@router.post(
    "/models/preload/",
    summary="모델 미리 로드",
    description="지정된 speech_style의 모델을 미리 로드합니다.",
    tags=["Models"],
    response_description="로드 결과를 반환합니다.",
)
async def preload_model(
    speech_style: int = Query(..., description="로드할 모델 스타일", example=1)
):
    from ....services.model_pool import model_pool
    
    try:
        model = model_pool.get_model(speech_style)
        if model:
            return {
                "status": "success",
                "message": f"{speech_style} 모델 로드 완료",
                "loaded_models": model_pool.get_loaded_models()
            }
        else:
            return {
                "status": "error",
                "message": f"{speech_style} 모델 로드 실패"
            }
    except Exception as e:
        return {
            "status": "error",
            "message": f"모델 로드 오류: {str(e)}"
        }