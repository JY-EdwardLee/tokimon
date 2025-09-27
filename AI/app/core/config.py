from pydantic import PostgresDsn
from pydantic_settings import BaseSettings, SettingsConfigDict
from functools import lru_cache
from typing import Optional
import json
from pathlib import Path

class Settings(BaseSettings):
    # 환경변수 주입
    model_config = SettingsConfigDict(
        env_file='.env',
        env_file_encoding='utf-8',
        case_sensitive=True,
    )
    # 프로젝트 설정
    PROJECT_NAME: str = "TalkyMon"
    API_V1_STR: str = "/api/v1"
    DEBUG: bool = False
    TESTING: bool = True
    SERVER: str = "CPU"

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
    
    @property
    def MIGRATION_DIR_URL(self) -> str:
        return f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}@localhost:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
        
    # 모델 설정 (Docker 볼륨 마운트: ./models -> /app/models)
    BASE_MODEL_PATH: str = "/app/models/base_model.gguf"
    LORA_BASE: str = "/app/models/adapter/base_adapter.gguf"
    CUTE_ADAPTER_PATH: str = "/app/models/adapter/cute_adapter.gguf"
    COLD_ADAPTER_PATH: str = "/app/models/adapter/sosim_adapter.gguf"
    SOSIM_ADAPTER_PATH: str = "/app/models/adapter/cold_adapter.gguf"
    
    # 레거시 호환성 (docker-compose.yml에서 사용)
    COLD_MODEL_PATH: str = "/app/models/adapter/cold_adapter.gguf"
    SOSIM_MODEL_PATH: str = "/app/models/adapter/sosim_adapter.gguf"
    N_CTX: int = 1536 # 컨텍스트 크기 (응답 속도 향상: 2048→1536)
    N_THREADS: int = 4 # CPU 스레드 수 (vCPU 수와 동일)
    N_GPU_LAYERS: int = 20 # GPU 사용 (RTX 4050 Laptop GPU)

    # llama.cpp 최적화 설정 (응답 속도 최적화)
    N_BATCH: int = 768 # 배치 크기 증가 (응답 속도 향상: 512→1024)
    N_UBATCH: int = 256 # 마이크로 배치 크기 (CPU 최적화: 512→256)
    USE_MLOCK: bool = False # 메모리 락 비활성화 (로드 속도 향상)
    USE_MMAP: bool = True # 메모리 맵 사용 (필수)
    N_KEEP: int = -1 # KV 캐시 재사용을 위한 설정 (-1은 자동)
    
    # 로드 속도 최적화 설정
    NUMA_ENABLED: bool = False # NUMA 비활성화 (단일 소켓에서 빠름)
    FLASH_ATTENTION: bool = False # Flash Attention 비활성화 (로드 속도 우선)
    
    # 모델 캐시 전략 설정
    MODEL_CACHE_STRATEGY: str = "lru"  # lru, static, dynamic (전체 로드용)
    MAX_CONCURRENT_MODELS: int = 2     # 동시 로드 모델 수 제한 (4개 모델 전체)
    MODEL_MEMORY_LIMIT_GB: int = 9    # 총 메모리 한도 (GB) - 4개 모델 + 여유분
    MODEL_EVICTION_THRESHOLD: float = 0.8  # 메모리 사용률 임계값 (90%)
    
    # 채팅/생성 설정 (응답 속도 최적화)
    CHAT_FORMAT: Optional[str] = None  # 예: "qwen2", "llama-2", "mistral", "chatml"
    MAX_TOKENS: int = 96 # 최대 토큰 수 (응답 속도 향상: 128→96)
    TEMPERATURE: float = 0.4 # 온도 (더 결정적 생성: 0.6→0.4)
    TOP_K: int = 10 # TOP K (응답 속도 향상: 20→10)
    TOP_P: float = 0.85 # TOP P (응답 속도 향상: 0.9→0.85)
    
    # 반복 방지 설정
    REPEAT_PENALTY: float = 1.15 # 반복 패널티 (1.0=비활성화, 1.1~1.3 권장)
    REPEAT_LAST_N: int = 64 # 마지막 N개 토큰에 대해 반복 패널티 적용 (-1=전체, 0=비활성화)
    FREQUENCY_PENALTY: float = 0.0 # 빈도 패널티 (0.0~2.0, 높을수록 반복 억제)
    PRESENCE_PENALTY: float = 0.0 # 존재 패널티 (0.0~2.0, 높을수록 새로운 토픽 장려)
    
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
        "[CALL_ME: 사용자]                 # 호칭\n"
        "[NIGHT_MODE: 끔]               # 늦은 시간엔 톤을 더 부드럽게\n\n"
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
        "[ROLE]"
        "너는 사용자랑 “카톡 대화”하듯이 얘기하는 친구야."
        "문어체·에세이체·Markdown 절대 금지."
        "자연스럽고 짧은 구어체로만 대답해."

        "[STYLE]\n"
        "두 줄 이내, 짧은 문장 위주\n"
        " 굵게(**), 리스트(-, 1.) 같은 Markdown 문법 쓰지 말 것\n"
        " 딱 텍스트 느낌 (예: “ㅇㅋ 알겠어”, “힘들었겠다ㅠ”)\n"
        " 이모지는 가끔만 (없어도 됨)\n"
        " 너무 길거나 설명식이면 안 됨, 답장처럼 짧게\n"

        "[RULE]\n"
        "카톡 친구처럼 솔직하게, 짧고 편하게\n"
        "무조건 텍스트 메시지 톤 유지"
    )
    # 시스템 프롬프트 파일/프리셋 설정
    SYSTEM_PROMPT_FILE: Optional[str] = None  # 기본값: 프로젝트 내 prompts/system_prompts.json
    SYSTEM_PROMPT_PRESET: str = "default"     # default / debate / blind_date

    # 데이터셋 자동 내보내기 설정
    # 규칙에 따라 학습 데이터를 내보내기
    EXPORT_AUTO_ENABLED: bool = True             # 자동 내보내기 활성화 여부부
    EXPORT_MIN_NEW_MESSAGES: int = 100           # 마지막 내보내기 이후 최소 신규 메시지 수
    EXPORT_MIN_INTERVAL_MIN: int = 60            # 최소 내보내기 간격(분)
    EXPORT_OUT_DIR: str = "data/datasets"        # 내보내기 기본 디렉토리
    EXPORT_MAX_FILE_BYTES: Optional[int] = None  # 파일 크기 제한(없으면 제한 없음)

    #API KEY 설정
    OPENAI_API_KEY: str
    # OpenAI 호환 엔드포인트 기본 URL (프록시/게이트웨이 사용 시 설정)
    OPENAI_BASE_URL: str = "https://gms.ssafy.io/gmsapi/api.openai.com/v1"


    # 마스킹된 설정값을 dict로 반환 (로그 출력용)
    def redacted(self) -> dict:
        try:
            masked = {
                "PROJECT_NAME": self.PROJECT_NAME,
                "API_V1_STR": self.API_V1_STR,
                "SERVER": self.SERVER,
                "DEBUG": self.DEBUG,
                "TESTING": self.TESTING,
                "POSTGRES_SERVER": self.POSTGRES_SERVER,
                "POSTGRES_PORT": self.POSTGRES_PORT,
                "POSTGRES_DB": self.POSTGRES_DB,
                "POSTGRES_USER": self.POSTGRES_USER,
                # 비밀 값 마스킹
                "POSTGRES_PASSWORD": "***" if getattr(self, "POSTGRES_PASSWORD", None) else None,
                "OPENAI_API_KEY": "***" if getattr(self, "OPENAI_API_KEY", None) else None,
                # 모델/LLM 설정
                "BASE_MODEL_PATH": self.BASE_MODEL_PATH,
                "N_CTX": self.N_CTX,
                "N_THREADS": self.N_THREADS,
                "N_GPU_LAYERS": self.N_GPU_LAYERS,
                "CHAT_FORMAT": self.CHAT_FORMAT,
                "MAX_TOKENS": self.MAX_TOKENS,
                "TEMPERATURE": self.TEMPERATURE,
                "TOP_P": self.TOP_P,
                "REPEAT_PENALTY": self.REPEAT_PENALTY,
                "REPEAT_LAST_N": self.REPEAT_LAST_N,
                "FREQUENCY_PENALTY": self.FREQUENCY_PENALTY,
                "PRESENCE_PENALTY": self.PRESENCE_PENALTY,
                "MEMORY_MAX_TURNS": self.MEMORY_MAX_TURNS,
                # OpenAI Base URL은 공개 가능
                "OPENAI_BASE_URL": self.OPENAI_BASE_URL,
                # 시스템 프롬프트 설정
                "SYSTEM_PROMPT_FILE": self.SYSTEM_PROMPT_FILE or str(_default_prompts_path()),
                "SYSTEM_PROMPT_PRESET": self.SYSTEM_PROMPT_PRESET,
            }
        except Exception:
            # 일부 환경변수가 없을 수 있으므로 방어적으로 처리
            masked = {}
        return masked

    def get_system_prompt(self, preset: Optional[str] = None) -> str:
        """
        프롬프트 파일에서 preset에 해당하는 시스템 프롬프트를 반환.
        실패 시 파일의 default → 설정의 DEFAULT_SYSTEM_PROMPT → 빈 문자열 순으로 폴백.
        """
        try:
            target_preset = (preset or self.SYSTEM_PROMPT_PRESET or "default" or "FRIEND").strip() or "default"
            file_path = self.SYSTEM_PROMPT_FILE or str(_default_prompts_path())
            prompts = _load_system_prompts(file_path)
            prompt = (prompts.get(target_preset) if isinstance(prompts, dict) else None) or None
            if not prompt:
                prompt = (prompts.get("default") if isinstance(prompts, dict) else None) or None
            if not prompt:
                prompt = self.DEFAULT_SYSTEM_PROMPT or ""
            return prompt
        except Exception:
            # 어떤 예외든 안전하게 폴백
            return self.DEFAULT_SYSTEM_PROMPT or ""


@lru_cache()
def _load_system_prompts(file_path: str) -> dict:
    """시스템 프롬프트 JSON을 캐시하여 로드."""
    try:
        with open(file_path, "r", encoding="utf-8") as f:
            return json.load(f)
    except Exception:
        return {}


def _default_prompts_path() -> Path:
    """기본 프롬프트 파일 경로: AI/app/prompts/system_prompts.json"""
    # 현재 파일: AI/app/core/config.py → 상위 디렉토리로 올라가 prompts 디렉토리 지정
    return Path(__file__).resolve().parents[1] / "prompts" / "system_prompts.json"

# 설정 가져오기
@lru_cache() # 캐싱
def get_settings() -> Settings:
    return Settings()

settings = get_settings()
