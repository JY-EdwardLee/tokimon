from pydantic import PostgresDsn
from pydantic_settings import BaseSettings
from functools import lru_cache
from typing import Optional

class Settings(BaseSettings):
    # 프로젝트 설정
    PROJECT_NAME: str = "Monster Chat"
    API_V1_STR: str = "/api/v1"
    DEBUG: bool = False
    TESTING: bool = False
    
    # 데이터베이스 설정
    POSTGRES_SERVER: str
    POSTGRES_USER: str
    POSTGRES_PASSWORD: str
    POSTGRES_DB: str
    POSTGRES_PORT: str = "5432"
    
    @property
    def DATABASE_URL(self) -> str:
        return f"postgresql+asyncpg://{self.POSTGRES_USER}:{self.POSTGRES_PASSWORD}@{self.POSTGRES_SERVER}:{self.POSTGRES_PORT}/{self.POSTGRES_DB}"
    
    # 모델 설정
    MODEL_PATH: str = "./models/base/model.gguf"
    N_CTX: int = 4096
    N_THREADS: int = 4
    N_GPU_LAYERS: int = 0  # CPU

    class Config:
        env_file = ".env"
        env_file_encoding = 'utf-8'
        case_sensitive = True

# 설정 가져오기
@lru_cache() # 캐싱
def get_settings() -> Settings:
    return Settings()

settings = get_settings()
