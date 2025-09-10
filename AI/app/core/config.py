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
    N_GPU_LAYERS: int = 0  # NO GPU
    
    # 채팅/생성 설정
    CHAT_FORMAT: Optional[str] = None  # 예: "qwen2", "llama-2", "mistral", "chatml"
    MAX_TOKENS: int = 256 # 최대 토큰 수
    TEMPERATURE: float = 0.7 # 온도
    TOP_P: float = 0.95 # TOP P
    MEMORY_MAX_TURNS: int = 10 # 메모리 최대 턴 수
    # 항상 포함되는 사용자/몬스터 메모리(문자열 블록). 비어 있으면 비활성화
    ALWAYS_ON_MEMORY: Optional[str] = None

    class Config:
        env_file = ".env"
        env_file_encoding = 'utf-8'
        case_sensitive = True

# 설정 가져오기
@lru_cache() # 캐싱
def get_settings() -> Settings:
    return Settings()

settings = get_settings()
