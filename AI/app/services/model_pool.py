# app/services/model_pool.py
import asyncio
import threading
from typing import Dict, Optional
from llama_cpp import Llama
from llama_cpp import LlamaCache
from app.core.config import settings
import os
from concurrent.futures import ThreadPoolExecutor

class ModelPool:
    """스레드 안전한 모델 풀 관리자"""
    
    def __init__(self):
        self._models: Dict[int, Llama] = {}
        self._lock = threading.RLock()  # 재진입 가능한 락
        self._loading_locks: Dict[int, threading.Lock] = {}  # 모델별 로딩 락
        self._loading_futures: Dict[int, asyncio.Future] = {}  # 비동기 로딩 상태
        self._executor = ThreadPoolExecutor(max_workers=2)  # 모델 로딩용 스레드 풀
        
        # 지원하는 speech_style과 모델 경로 매핑 (정수 기반)
        self.model_paths = {
            0: settings.MODEL_PATH,  # default
            1: getattr(settings, "CUTE_MODEL_PATH", settings.MODEL_PATH),  # cute
            2: getattr(settings, "COLD_MODEL_PATH", settings.MODEL_PATH),  # cold
            3: getattr(settings, "SOSIM_MODEL_PATH", settings.MODEL_PATH),  # sosim
        }
    
    def get_model(self, speech_style: int = 1) -> Optional[Llama]:
        """스레드 안전하게 모델을 가져오거나 로드 (동기 버전)"""
        if speech_style not in self.model_paths:
            speech_style = 1
        
        # 이미 로드된 모델이 있으면 반환
        with self._lock:
            if speech_style in self._models:
                return self._models[speech_style]
        
        # 모델별 로딩 락 생성
        if speech_style not in self._loading_locks:
            with self._lock:
                if speech_style not in self._loading_locks:
                    self._loading_locks[speech_style] = threading.Lock()
        
        # 해당 모델만 로딩 중일 때 대기
        with self._loading_locks[speech_style]:
            # 다시 한번 체크 (다른 스레드가 로딩했을 수 있음)
            with self._lock:
                if speech_style in self._models:
                    return self._models[speech_style]
            
            # 모델 로드
            model = self._load_model(speech_style)
            if model:
                with self._lock:
                    self._models[speech_style] = model
            
            return model
    
    async def get_model_async(self, speech_style: int = 1) -> Optional[Llama]:
        """비동기로 모델을 가져오거나 로드"""
        if speech_style not in self.model_paths:
            speech_style = 1
        
        # 이미 로드된 모델이 있으면 반환
        with self._lock:
            if speech_style in self._models:
                return self._models[speech_style]
        
        # 이미 로딩 중인지 확인
        with self._lock:
            if speech_style in self._loading_futures:
                # 다른 요청이 이미 로딩 중이면 대기
                try:
                    return await self._loading_futures[speech_style]
                except Exception as e:
                    print(f"모델 로딩 대기 중 오류: {e}")
                    return None
        
        # 새로운 로딩 시작
        loop = asyncio.get_event_loop()
        future = loop.create_future()
        
        with self._lock:
            self._loading_futures[speech_style] = future
        
        try:
            # 백그라운드에서 모델 로드
            model = await loop.run_in_executor(
                self._executor, 
                self._load_model, 
                speech_style
            )
            
            if model:
                with self._lock:
                    self._models[speech_style] = model
                    if speech_style in self._loading_futures:
                        del self._loading_futures[speech_style]
                
                future.set_result(model)
                return model
            else:
                future.set_result(None)
                return None
                
        except Exception as e:
            print(f"비동기 모델 로딩 실패: {e}")
            future.set_exception(e)
            return None
        finally:
            # 로딩 상태 정리
            with self._lock:
                if speech_style in self._loading_futures:
                    del self._loading_futures[speech_style]
    
    def _load_model(self, speech_style: int) -> Optional[Llama]:
        """실제 모델 로딩"""
        model_path = self.model_paths[speech_style]
        
        if not os.path.exists(model_path):
            print(f"모델 파일이 존재하지 않습니다: {model_path}")
            return None
        
        try:
            print(f"모델 로딩 중... {speech_style}: {model_path}")
            
            # 프롬프트 캐시 (각 모델마다 독립적)
            prompt_cache = LlamaCache(capacity_bytes=1<<28)  # 256MB로 줄임
            
            llm_kwargs = dict(
                model_path=model_path,
                n_ctx=settings.N_CTX,
                n_threads=settings.N_THREADS,
                n_batch=settings.N_BATCH,
                n_ubatch=settings.N_UBATCH,
                use_mmap=settings.USE_MMAP,
                use_mlock=settings.USE_MLOCK,
                n_keep=settings.N_KEEP,
                n_gpu_layers=settings.N_GPU_LAYERS,
                verbose=False,
            )
            
            # CHAT_FORMAT 설정
            chat_format = getattr(settings, "CHAT_FORMAT", None)
            if chat_format:
                llm_kwargs["chat_format"] = chat_format
            
            model = Llama(**llm_kwargs, cache=prompt_cache)
            print(f"모델 로딩 완료: {speech_style}")
            return model
            
        except Exception as e:
            print(f"모델 로딩 실패 {speech_style}: {e}")
            return None
    
    def unload_model(self, speech_style: str):
        """특정 모델 언로드 (메모리 절약)"""
        with self._lock:
            if speech_style in self._models:
                del self._models[speech_style]
                print(f"모델 언로드: {speech_style}")
    
    def get_loaded_models(self) -> list:
        """현재 로드된 모델 목록"""
        with self._lock:
            return list(self._models.keys())
    
    def clear_all(self):
        """모든 모델 언로드"""
        with self._lock:
            self._models.clear()
            print("모든 모델 언로드 완료")
    
    def preload_models(self, styles: list = None):
        """여러 모델을 미리 로드 (선택적)"""
        if styles is None:
            styles = ["default"]
        
        for style in styles:
            if style in self.model_paths:
                try:
                    self.get_model(style)
                    print(f"모델 미리 로드 완료: {style}")
                except Exception as e:
                    print(f"모델 미리 로드 실패 {style}: {e}")
    
    def get_memory_usage(self) -> dict:
        """현재 로드된 모델들의 메모리 사용량 추정"""
        with self._lock:
            return {
                "loaded_models": list(self._models.keys()),
                "model_count": len(self._models),
                "estimated_memory_mb": len(self._models) * 7300  # 7.3B 모델 기준
            }

# 전역 모델 풀 인스턴스
model_pool = ModelPool()

def get_model_by_speech_style(speech_style: int = 1) -> Optional[Llama]:
    """speech_style에 따른 모델 반환 (동기 버전)"""
    return model_pool.get_model(speech_style)

async def get_model_by_speech_style_async(speech_style: int = 1) -> Optional[Llama]:
    """speech_style에 따른 모델 반환 (비동기 버전)"""
    return await model_pool.get_model_async(speech_style)
