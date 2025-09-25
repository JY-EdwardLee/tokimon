# app/services/model_pool.py
import asyncio
import threading
from typing import Dict, Optional
from llama_cpp import Llama, LlamaCache, llama_cpp as C
from app.core.config import settings
import os
import ctypes
from concurrent.futures import ThreadPoolExecutor
from app.services.model_loader import get_llm

class AdapterContext:
    """어댑터 임시 적용을 위한 컨텍스트 매니저"""
    
    def __init__(self, model_pool, speech_style: int):
        self.model_pool = model_pool
        self.speech_style = speech_style
        self.model = None
    
    def __enter__(self):
        """어댑터 적용"""
        with self.model_pool._adapter_lock:  # 동시 어댑터 적용 방지
            self.model = self.model_pool.get_base_model()
            if self.model and self.model_pool._apply_adapter(self.speech_style):
                return self.model
            return None
    
    def __exit__(self, exc_type, exc_val, exc_tb):
        """어댑터 해제"""
        if self.model:
            self.model_pool._remove_adapter()

class ModelPool:
    """메모리 효율적인 임시 어댑터 관리자"""
    
    def __init__(self):
        self._base_model = None  # 단일 베이스 모델
        self._model_lock = threading.RLock()  # 모델 접근 락
        self._adapter_lock = threading.Lock()  # 어댑터 교체 락 (동시 어댑터 적용 방지)
        self._current_adapter = None  # 현재 적용된 어댑터
        self._executor = ThreadPoolExecutor(max_workers=1)  # 모델 로딩용 스레드 풀
        
        # 사용 통계
        self._access_times: Dict[int, float] = {}  # 마지막 접근 시간
        self._access_counts: Dict[int, int] = {}   # 접근 횟수
        # 로드된 LoRA 어댑터 포인터 추적 (llama_adapter_lora_*)
        self._loaded_lora_adapters: Dict[int, C.llama_adapter_lora_p] = {}
        
        # 지원하는 speech_style과 모델 경로 매핑 (정수 기반)
        self.model_paths = {
            # 0: settings.MODEL_PATH,  # default
            # 1: getattr(settings, "CUTE_MODEL_PATH", settings.MODEL_PATH),  # cute
            # 2: getattr(settings, "COLD_MODEL_PATH", settings.MODEL_PATH),  # cold
            # 3: getattr(settings, "SOSIM_MODEL_PATH", settings.MODEL_PATH),  # sosim
        }
        self.adapter_paths = {
            1: settings.CUTE_ADAPTER_PATH,  # cute
            2: settings.COLD_ADAPTER_PATH,  # cold
            3: settings.SOSIM_ADAPTER_PATH,  # sosim
        }

    def get_base_model(self) -> Optional[Llama]:
        """베이스 모델 반환 (어댑터 적용 전)"""
        with self._model_lock:
            if self._base_model is None:
                self._base_model = get_llm()
                print("베이스 모델 로드 완료")
            return self._base_model
    
    def apply_adapter_temporarily(self, speech_style: int):
        """임시로 어댑터 적용 (컨텍스트 매니저용)"""
        return AdapterContext(self, speech_style)
    
    def _apply_adapter(self, speech_style: int) -> bool:
        """어댑터 적용 (내부용)"""
        if speech_style == 0:
            print("speech_style 0은 어댑터를 적용하지 않습니다.")
            return True

        if speech_style not in self.adapter_paths:
            return False

        adapter_path = self.adapter_paths[speech_style]
        if not os.path.exists(adapter_path):
            print(f"어댑터 파일이 존재하지 않습니다: {adapter_path}")
            return False
        
        try:
            # 이미 같은 어댑터가 적용 중이면 패스
            if self._current_adapter == speech_style:
                return True

            # 이전 어댑터 제거 (컨텍스트에서 제거 후 free)
            if self._current_adapter is not None:
                prev_ptr = self._loaded_lora_adapters.get(self._current_adapter)
                try:
                    if prev_ptr:
                        # 컨텍스트에서 해당 어댑터 제거
                        C.llama_rm_adapter_lora(self._base_model.ctx.ctx, prev_ptr)
                        # 어댑터 자원 해제
                        C.llama_adapter_lora_free(prev_ptr)
                    print(f"기존 어댑터 해제: {self._current_adapter}")
                except Exception as e:
                    print(f"기존 어댑터 해제 중 경고: {e}")
                finally:
                    self._loaded_lora_adapters.pop(self._current_adapter, None)
                    self._current_adapter = None
            # 새 어댑터 로드/적용
            print(f"어댑터 적용 중... {speech_style}: {adapter_path}")
            # 모델/컨텍스트 포인터 확보 및 ctypes 캐스팅
            model_obj = self._base_model.model  # LlamaModel
            ctx_obj = self._base_model.ctx      # LlamaContext
            model_cptr = ctypes.cast(getattr(model_obj, "model", model_obj), C.llama_model_p_ctypes)
            ctx_cptr = ctypes.cast(getattr(ctx_obj, "ctx", ctx_obj), C.llama_context_p_ctypes)
            print(f"[Adapter DEBUG] model_ptr: {model_cptr}, ctx_ptr: {ctx_cptr}", flush=True)

            # 어댑터 초기화 (C단 로그 과다 출력 억제용 콜백 설치)
            print(f"[Adapter DEBUG] llama_adapter_lora_init 호출 전... path: {adapter_path}", flush=True)
            # llama.cpp 로그 콜백 타입 및 무시 콜백 정의
            LOG_CB_TYPE = ctypes.CFUNCTYPE(None, ctypes.c_int, ctypes.c_char_p, ctypes.c_void_p)
            def _suppress_cb(level, text, user_data):
                # 특정 키워드만 필터링하거나 전체 억제 가능. 여기서는 전부 무시.
                return None
            try:
                # 콜백 인스턴스를 지역 변수로 유지하여 GC 방지
                _cb = LOG_CB_TYPE(_suppress_cb)
                # 로그 억제 시작
                try:
                    C.llama_log_set(_cb, None)  # 로그 콜백 등록 (전역)
                except Exception:
                    # 바인딩 버전에 따라 미지원일 수 있음 → 무시하고 진행
                    _cb = None
                adapter_ptr = C.llama_adapter_lora_init(model_cptr, adapter_path.encode('utf-8'))
            finally:
                # 원래 로그로 복구 (콜백 해제)
                try:
                    C.llama_log_set(None, None)
                except Exception:
                    pass
            print(f"[Adapter DEBUG] llama_adapter_lora_init 호출 후, adapter_ptr: {adapter_ptr}", flush=True)
            if not adapter_ptr:
                raise RuntimeError(f"LoRA 어댑터 초기화 실패 (반환값 NULL): {adapter_path}")

            # 컨텍스트에 어댑터 적용 (scale=1.0)
            print(f"[Adapter DEBUG] llama_set_adapter_lora 호출 전...", flush=True)
            ret = C.llama_set_adapter_lora(ctx_cptr, adapter_ptr, ctypes.c_float(1.0))
            print(f"[Adapter DEBUG] llama_set_adapter_lora 호출 후, 반환값: {ret}", flush=True)
            if ret != 0:
                C.llama_adapter_lora_free(adapter_ptr) # 실패 시 즉시 해제
                raise RuntimeError(f"LoRA 어댑터 적용 실패(ret={ret}): {adapter_path}")

            # 상태 갱신
            self._loaded_lora_adapters[speech_style] = adapter_ptr
            self._current_adapter = speech_style
            
            # 통계 업데이트
            import time
            self._access_times[speech_style] = time.time()
            self._access_counts[speech_style] = self._access_counts.get(speech_style, 0) + 1
            
            print(f"어댑터 적용 완료: {speech_style}")
            return True
            
        except Exception as e:
            print(f"어댑터 적용 실패 {speech_style}: {e}")
            return False
    
    def _remove_adapter(self):
        """현재 어댑터 해제"""
        try:
            if self._current_adapter is not None:
                ptr = self._loaded_lora_adapters.get(self._current_adapter)
                try:
                    if ptr:
                        # 컨텍스트 포인터 캐스팅 후 제거
                        ctx_obj = self._base_model.ctx
                        ctx_cptr = ctypes.cast(getattr(ctx_obj, "ctx", ctx_obj), C.llama_context_p_ctypes)
                        C.llama_rm_adapter_lora(ctx_cptr, ptr)
                        C.llama_adapter_lora_free(ptr)
                except Exception as e:
                    print(f"어댑터 해제 경고: {e}")
                finally:
                    self._loaded_lora_adapters.pop(self._current_adapter, None)
                    print(f"어댑터 해제: {self._current_adapter}")
                    self._current_adapter = None
        except Exception as e:
            print(f"어댑터 해제 실패: {e}")
    
    def unload_base_model(self):
        """베이스 모델 언로드 (메모리 절약)"""
        with self._model_lock:
            if self._base_model is not None:
                self._remove_adapter()  # 어댑터 먼저 해제
                self._base_model = None
                print("베이스 모델 언로드 완료")
    
    def get_status(self) -> dict:
        """현재 모델 상태"""
        with self._model_lock:
            return {
                "base_model_loaded": self._base_model is not None,
                "current_adapter": self._current_adapter,
                "access_stats": dict(self._access_counts)
            }
    
    def clear_all(self):
        """모든 모델 언로드"""
        self.unload_base_model()
        self._access_times.clear()
        self._access_counts.clear()
        print("모든 모델 언로드 완료")
    
    def preload_base_model(self):
        """베이스 모델 미리 로드"""
        try:
            self.get_base_model()
            print("베이스 모델 미리 로드 완료")
        except Exception as e:
            print(f"베이스 모델 미리 로드 실패: {e}")
    
    def get_memory_usage(self) -> dict:
        """현재 로드된 모델들의 메모리 사용량 추정"""
        with self._model_lock:
            # 베이스 모델 1개만 사용
            estimated_mb = 4800 if self._base_model else 0  # 7.3B Q4_K_B: 모델(4.3GB) + KV캐시(0.3GB) + 오버헤드(0.2GB)
            memory_limit_mb = getattr(settings, 'MODEL_MEMORY_LIMIT_GB', 8) * 1024
            usage_ratio = estimated_mb / memory_limit_mb if memory_limit_mb > 0 else 0
            
            return {
                "base_model_loaded": self._base_model is not None,
                "current_adapter": self._current_adapter,
                "estimated_memory_mb": estimated_mb,
                "memory_limit_mb": memory_limit_mb,
                "usage_ratio": round(usage_ratio, 2),
                "adapter_access_stats": {
                    style: {
                        "last_access": self._access_times.get(style, 0),
                        "access_count": self._access_counts.get(style, 0)
                    } for style in self.adapter_paths.keys()
                }
            }
    
    # 임시 어댑터 방식에서는 메모리 관리가 단순해짐
    # 베이스 모델 1개만 사용하므로 별도 제거 로직 불필요

# 전역 모델 풀 인스턴스
model_pool = ModelPool()

def get_model_with_adapter(speech_style: int = 1):
    """어댑터가 적용된 모델 반환 (컨텍스트 매니저)"""
    return model_pool.apply_adapter_temporarily(speech_style)

def get_base_model() -> Optional[Llama]:
    """베이스 모델 반환 (어댑터 없음)"""
    return model_pool.get_base_model()

# 레거시 호환성을 위한 래퍼 함수들
def get_model_by_speech_style(speech_style: int = 1) -> Optional[Llama]:
    """레거시 호환성: 임시 어댑터 적용 후 모델 반환"""
    # 주의: 이 방식은 어댑터가 영구적으로 적용됨
    # 새로운 코드에서는 get_model_with_adapter() 사용 권장
    with model_pool.apply_adapter_temporarily(speech_style) as model:
        return model

async def get_model_by_speech_style_async(speech_style: int = 1) -> Optional[Llama]:
    """레거시 호환성: 비동기 버전"""
    return get_model_by_speech_style(speech_style)
