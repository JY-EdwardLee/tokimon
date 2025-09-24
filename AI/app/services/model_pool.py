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
        
        # LRU 캐시 관리
        self._access_times: Dict[int, float] = {}  # 마지막 접근 시간
        self._access_counts: Dict[int, int] = {}   # 접근 횟수
        
        # 지원하는 speech_style과 모델 경로 매핑 (정수 기반)
        self.model_paths = {
            # 0: settings.MODEL_PATH,  # default
            1: getattr(settings, "CUTE_MODEL_PATH", settings.MODEL_PATH),  # cute
            2: getattr(settings, "COLD_MODEL_PATH", settings.MODEL_PATH),  # cold
            # 3: getattr(settings, "SOSIM_MODEL_PATH", settings.MODEL_PATH),  # sosim
        }
    
    def get_model(self, speech_style: int = 1) -> Optional[Llama]:
        """스레드 안전하게 모델을 가져오거나 로드 (동기 버전)"""
        if speech_style not in self.model_paths:
            speech_style = 1
        
        # 이미 로드된 모델이 있으면 반환
        with self._lock:
            if speech_style in self._models:
                # 접근 시간 및 횟수 업데이트
                import time
                self._access_times[speech_style] = time.time()
                self._access_counts[speech_style] = self._access_counts.get(speech_style, 0) + 1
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
            
            # 메모리 체크 및 필요시 모델 해제
            self._check_memory_and_evict()
            
            # 모델 로드
            model = self._load_model(speech_style)
            if model:
                with self._lock:
                    self._models[speech_style] = model
                    # 새 모델 접근 정보 초기화
                    import time
                    self._access_times[speech_style] = time.time()
                    self._access_counts[speech_style] = 1
            
            return model
    
    async def get_model_async(self, speech_style: int = 1) -> Optional[Llama]:
        """비동기로 모델을 가져오거나 로드"""
        if speech_style not in self.model_paths:
            speech_style = 1
        
        # 이미 로드된 모델이 있으면 반환
        with self._lock:
            if speech_style in self._models:
                print(f"Model already loaded for speech_style: {speech_style}")
                return self._models[speech_style]
        
        # 이미 로딩 중인지 확인
        with self._lock:
            if speech_style in self._loading_futures:
                # 다른 요청이 이미 로딩 중이면 대기
                try:
                    print(f"Model already loading for speech_style: {speech_style}")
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
            
            # 프롬프트 캐시 (로드 속도 최적화)
            prompt_cache = LlamaCache(capacity_bytes=1<<26)  # 64MB로 더 줄임 (로드 속도 우선)
            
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
                # 로드 속도 최적화 옵션들
                numa=getattr(settings, "NUMA_ENABLED", False),
                flash_attn=getattr(settings, "FLASH_ATTENTION", False),
                # 초기화 최적화
                logits_all=False,  # 로짓 계산 최소화
                embedding=False,   # 임베딩 비활성화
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
            estimated_mb = len(self._models) * 4800  # 7.3B Q4_K_B: 모델(4.3GB) + KV캐시(0.3GB) + 오버헤드(0.2GB)
            memory_limit_mb = settings.MODEL_MEMORY_LIMIT_GB * 1024
            usage_ratio = estimated_mb / memory_limit_mb if memory_limit_mb > 0 else 0
            
            return {
                "loaded_models": list(self._models.keys()),
                "model_count": len(self._models),
                "estimated_memory_mb": estimated_mb,
                "memory_limit_mb": memory_limit_mb,
                "usage_ratio": round(usage_ratio, 2),
                "cache_strategy": settings.MODEL_CACHE_STRATEGY,
                "max_concurrent": settings.MAX_CONCURRENT_MODELS,
                "needs_eviction": usage_ratio > settings.MODEL_EVICTION_THRESHOLD,
                "access_stats": {
                    style: {
                        "last_access": self._access_times.get(style, 0),
                        "access_count": self._access_counts.get(style, 0)
                    } for style in self._models.keys()
                }
            }
    
    def _check_memory_and_evict(self):
        """메모리 사용량 체크 및 필요시 LRU 기반 모델 해제"""
        with self._lock:
            # 최대 동시 모델 수 체크
            if len(self._models) >= settings.MAX_CONCURRENT_MODELS:
                self._evict_lru_model()
            
            # 메모리 사용률 체크
            estimated_mb = len(self._models) * 6000
            memory_limit_mb = settings.MODEL_MEMORY_LIMIT_GB * 1024
            usage_ratio = estimated_mb / memory_limit_mb if memory_limit_mb > 0 else 0
            
            if usage_ratio > settings.MODEL_EVICTION_THRESHOLD:
                self._evict_lru_model()
    
    def _evict_lru_model(self):
        """LRU 기반으로 가장 오래된 모델 해제"""
        if not self._models:
            return
        
        if settings.MODEL_CACHE_STRATEGY == "lru":
            # 가장 오래 전에 접근한 모델 찾기
            lru_style = min(self._access_times.keys(), 
                           key=lambda x: self._access_times.get(x, 0))
        elif settings.MODEL_CACHE_STRATEGY == "static":
            # static 모드에서는 해제하지 않음
            return
        else:  # dynamic
            # 접근 횟수가 가장 적은 모델 해제
            lru_style = min(self._access_counts.keys(),
                           key=lambda x: self._access_counts.get(x, 0))
        
        # 모델 해제
        if lru_style in self._models:
            print(f"메모리 관리: {lru_style} 모델 해제 (전략: {settings.MODEL_CACHE_STRATEGY})")
            del self._models[lru_style]
            del self._access_times[lru_style]
            del self._access_counts[lru_style]

# 전역 모델 풀 인스턴스
model_pool = ModelPool()

def get_model_by_speech_style(speech_style: int = 1) -> Optional[Llama]:
    """speech_style에 따른 모델 반환 (동기 버전)"""
    return model_pool.get_model(speech_style)

async def get_model_by_speech_style_async(speech_style: int = 1) -> Optional[Llama]:
    """speech_style에 따른 모델 반환 (비동기 버전)"""
    return await model_pool.get_model_async(speech_style)
