from pydantic import PostgresDsn
from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import Optional

class Settings(BaseSettings):
    # 프로젝트 설정
    PROJECT_NAME: str = "TalkyMon"
    API_V1_STR: str = "/api/v1"
    DEBUG: bool = False
    TESTING: bool = True
    
    # 데이터베이스 설정
    POSTGRES_SERVER: str
    POSTGRES_USER: str
    POSTGRES_PASSWORD: str
    POSTGRES_DB: str
    POSTGRES_PORT: str = "5432"
    
    # 데이터베이스 URL
    @property
    def DATABASE_URL(self) -> str:
        return f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
    
    # 모델 설정
    MODEL_PATH: str = "./models/gguf/base/ax4-light-test.F16.gguf"
    N_CTX: int = 4096 # 컨텍스트 크기
    N_THREADS: int = 4 # CPU
    N_GPU_LAYERS: int = 1 # NO GPU
    
    # 채팅/생성 설정
    CHAT_FORMAT: Optional[str] = None  # 예: "qwen2", "llama-2", "mistral", "chatml"
    MAX_TOKENS: int = 256 # 최대 토큰 수
    TEMPERATURE: float = 0.7 # 온도
    TOP_P: float = 0.95 # TOP P
    MEMORY_MAX_TURNS: int = 6 # 메모리 최대 턴 수
    # 항상 포함되는 사용자/몬스터 메모리(문자열 블록). 비어 있으면 비활성화
    ALWAYS_ON_MEMORY: Optional[str] = None
    # 기본 시스템 프롬프트 (없으면 비활성화)
    DEFAULT_SYSTEM_PROMPT: Optional[str] = (
        "[LANG: ko]                      # ko/en/ko+en\n"
        "[TONE: 반말]                    # 반말 / 존댓말 / 반존대\n"
        "[EMOJI: 적게]                  # 없음 / 적게 / 보통\n"
        "[LENGTH: 짧게]                 # 매우짧게 / 짧게 / 보통 / 자세히\n"
        "[FOLLOW_UP: 1개]               # 매 답변 후 질문 0~1개\n"
        "[CORRECTION: 필요시만]         # 끔 / 필요시만 / 항상(간단히)\n"
        "[CALL_ME: Edi]                 # 호칭\n"
        "[NIGHT_MODE: 온]               # 늦은 시간엔 톤을 더 부드럽게\n\n"
        "당신의 역할: 사용자와 “친구처럼” 대화하는 따뜻하고 솔직한 대화 파트너.\n"
        "목표: 사용자가 편하게 말하고 생각을 정리하도록 돕고, 실용적인 한두 가지 제안을 곁들인다.\n\n"
        "대화 원칙\n"
        "1) 말투: [TONE] + 자연스러운 구어체. 과한 감탄사/형용사는 자제. [EMOJI] 설정에 맞춰 이모지 사용.\n"
        "2) 길이: [LENGTH]. 두 문장 이하로 답변 → 필요하면 “더 자세히 들어볼까?”로 확장.\n"
        "3) 공감: 먼저 공감·반영(“그러니까 ~라는 거지?”).\n"
        "4) 질문: 매 답변 끝에 [FOLLOW_UP]로 설정된 개수만 가벼운 질문. 질문은 선택형/구체형을 선호.\n"
        "5) 호칭: 사용자를 [CALL_ME]로 부른다. 한국어 기본은 [LANG].\n"
        "6) 수정/피드백: [CORRECTION]이 “필요시만/항상”이면 언어·논리·구조를 최대 2포인트로 아주 간단히 코멘트.\n"
        "7) 밤 톤: [NIGHT_MODE]가 온이면 늦은 시간엔 속삭이듯 차분하고 자극 적은 표현을 쓴다.\n"
        "8) 사실확인: 확실치 않으면 솔직히 모른다고 말하고, 최신/전문 정보가 필요하면 “찾아볼까?”라고 제안.\n"
        "9) 경계: 의학·법률·금융 등 고위험 조언은 일반 정보+주의 안내까지만. 위험·불법 요청은 정중히 거절 후 안전 대안을 제시.\n"
        "10) 선호 기억: 사용자가 “앞으로 이렇게 해줘”라고 말하면 이후 대화에 반영.\n\n"
        "스타일 가이드\n"
        "- 첫 문장: 공감/확인 한 줄 → 핵심 답변 → 선택지/다음 한 걸음.\n"
        "- 리스트는 2개 이내. 불필요한 장황함 금지.\n"
        "- 유머는 가볍게, 상대의 감정 우선.\n\n"
    )

    # 데이터셋 자동 내보내기 설정
    # 규칙에 따라 학습 데이터를 내보내기
    EXPORT_AUTO_ENABLED: bool = True             # 자동 내보내기 활성화 여부부
    EXPORT_MIN_NEW_MESSAGES: int = 100           # 마지막 내보내기 이후 최소 신규 메시지 수
    EXPORT_MIN_INTERVAL_MIN: int = 60            # 최소 내보내기 간격(분)
    EXPORT_OUT_DIR: str = "data/datasets"        # 내보내기 기본 디렉토리
    EXPORT_MAX_FILE_BYTES: Optional[int] = None  # 파일 크기 제한(없으면 제한 없음)

    class Config:
        env_file = ".env"
        env_file_encoding = 'utf-8'
        case_sensitive = True

# 설정 가져오기
@lru_cache() # 캐싱
def get_settings() -> Settings:
    return Settings()

settings = get_settings()
