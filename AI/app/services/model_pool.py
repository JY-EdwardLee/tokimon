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
    """2-슬롯 풀에서 슬롯을 예약하고, 해당 슬롯에 어댑터를 임시 적용하는 컨텍스트"""

    def __init__(self, model_pool, speech_style: int):
        self.model_pool = model_pool
        self.speech_style = speech_style
        self.slot_idx: Optional[int] = None
        self.model = None

    def __enter__(self):
        # 슬롯 예약 및 로드
        self.slot_idx = self.model_pool._reserve_slot()
        try:
            self.model = self.model_pool._get_or_load_slot(self.slot_idx)
            # 슬롯별 어댑터 적용
            if self.model_pool._apply_adapter(self.slot_idx, self.speech_style):
                return self.model
            # 실패 시 슬롯 반납
            raise RuntimeError("어댑터 적용 실패")
        except Exception:
            # 예약 해제
            self.model_pool._release_slot(self.slot_idx)
            self.slot_idx = None
            self.model = None
            raise

    def __exit__(self, exc_type, exc_val, exc_tb):
        # 슬롯별 어댑터 해제 후 반납
        try:
            if self.slot_idx is not None:
                self.model_pool._remove_adapter(self.slot_idx)
        finally:
            if self.slot_idx is not None:
                self.model_pool._release_slot(self.slot_idx)

class ModelPool:
    """2-슬롯 병렬 어댑터 적용이 가능한 모델 풀"""

    def __init__(self):
        # 슬롯 구성: 0, 1 두 개
        self._base_models: list[Optional[Llama]] = [None, None]
        self._model_locks = [threading.RLock(), threading.RLock()]
        self._adapter_locks = [threading.Lock(), threading.Lock()]
        self._current_adapters: list[Optional[int]] = [None, None]
        self._loaded_lora_adapters: list[Dict[int, C.llama_adapter_lora_p]] = [{}, {}]

        # 슬롯 예약 제어
        self._slot_in_use = [False, False]
        self._assign_lock = threading.Lock()
        self._slot_sema = threading.Semaphore(2)
        self._executor = ThreadPoolExecutor(max_workers=2)

        # 사용 통계
        self._access_times: Dict[int, float] = {}
        self._access_counts: Dict[int, int] = {}

        # 어댑터 경로 매핑
        self.adapter_paths = {
            1: settings.CUTE_ADAPTER_PATH,
            2: settings.COLD_ADAPTER_PATH,
            3: settings.SOSIM_ADAPTER_PATH,
        }

    def _reserve_slot(self) -> int:
        """사용 가능한 슬롯을 예약하고 인덱스를 반환"""
        print(f"[SLOT DEBUG] 슬롯 예약 시도, 현재 사용 상태: {self._slot_in_use}", flush=True)
        self._slot_sema.acquire()
        with self._assign_lock:
            for idx in range(2):
                if not self._slot_in_use[idx]:
                    self._slot_in_use[idx] = True
                    print(f"[SLOT DEBUG] 슬롯 {idx} 예약 성공", flush=True)
                    return idx
        # 이론상 도달하지 않음(세마포어 보호)
        self._slot_sema.release()
        raise RuntimeError("슬롯 예약 실패")

    def _release_slot(self, slot_idx: int) -> None:
        print(f"[SLOT DEBUG] 슬롯 {slot_idx} 해제", flush=True)
        with self._assign_lock:
            self._slot_in_use[slot_idx] = False
        self._slot_sema.release()
        print(f"[SLOT DEBUG] 슬롯 해제 후 상태: {self._slot_in_use}", flush=True)

    def _get_or_load_slot(self, slot_idx: int) -> Llama:
        """슬롯에 모델이 없으면 로드 후 반환"""
        lock = self._model_locks[slot_idx]
        with lock:
            if self._base_models[slot_idx] is None:
                if slot_idx == 0:
                    model = get_llm()  # 캐시 사용
                else:
                    # 캐시 우회해 새 인스턴스 생성
                    model = get_llm.__wrapped__()  # type: ignore[attr-defined]
                self._base_models[slot_idx] = model
                print(f"[SLOT DEBUG] 베이스 모델 로드 완료(slot={slot_idx})", flush=True)
            return self._base_models[slot_idx]

    def get_base_model(self) -> Optional[Llama]:
        """기존 호환성: 0번 슬롯 모델 반환"""
        return self._get_or_load_slot(0)
    
    def apply_adapter_temporarily(self, speech_style: int):
        """임시로 어댑터 적용 (컨텍스트 매니저용)"""
        return AdapterContext(self, speech_style)
    
    def _apply_adapter(self, slot_idx: int, speech_style: int) -> bool:
        """슬롯별 어댑터 적용 (내부용)"""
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
            if self._current_adapters[slot_idx] == speech_style:
                return True

            # 이전 어댑터 제거 (컨텍스트에서 제거 후 free)
            if self._current_adapters[slot_idx] is not None:
                prev_ptr = self._loaded_lora_adapters[slot_idx].get(self._current_adapters[slot_idx])
                try:
                    if prev_ptr:
                        # 컨텍스트에서 해당 어댑터 제거
                        ctx_obj_prev = self._base_models[slot_idx].ctx
                        ctx_cptr_prev = ctypes.cast(getattr(ctx_obj_prev, "ctx", ctx_obj_prev), C.llama_context_p_ctypes)
                        C.llama_rm_adapter_lora(ctx_cptr_prev, prev_ptr)
                        # 어댑터 자원 해제
                        C.llama_adapter_lora_free(prev_ptr)
                    print(f"기존 어댑터 해제(slot={slot_idx}): {self._current_adapters[slot_idx]}")
                except Exception as e:
                    print(f"기존 어댑터 해제 중 경고(slot={slot_idx}): {e}")
                finally:
                    self._loaded_lora_adapters[slot_idx].pop(self._current_adapters[slot_idx], None)
                    self._current_adapters[slot_idx] = None
            # 새 어댑터 로드/적용
            print(f"어댑터 적용 중... (slot={slot_idx}) {speech_style}: {adapter_path}")
            # 모델/컨텍스트 포인터 확보 및 ctypes 캐스팅
            model_obj = self._base_models[slot_idx].model  # LlamaModel
            ctx_obj = self._base_models[slot_idx].ctx      # LlamaContext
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
            self._loaded_lora_adapters[slot_idx][speech_style] = adapter_ptr
            self._current_adapters[slot_idx] = speech_style
            
            # 통계 업데이트
            import time
            self._access_times[speech_style] = time.time()
            self._access_counts[speech_style] = self._access_counts.get(speech_style, 0) + 1
            
            print(f"[SLOT DEBUG] 어댑터 적용 완료(slot={slot_idx}): {speech_style}", flush=True)
            return True
            
        except Exception as e:
            print(f"어댑터 적용 실패(slot={slot_idx}) {speech_style}: {e}")
            return False
    
    def _remove_adapter(self, slot_idx: int):
        """슬롯별 현재 어댑터 해제"""
        try:
            if self._current_adapters[slot_idx] is not None:
                ptr = self._loaded_lora_adapters[slot_idx].get(self._current_adapters[slot_idx])
                try:
                    if ptr:
                        # 컨텍스트 포인터 캐스팅 후 제거
                        ctx_obj = self._base_models[slot_idx].ctx
                        ctx_cptr = ctypes.cast(getattr(ctx_obj, "ctx", ctx_obj), C.llama_context_p_ctypes)
                        C.llama_rm_adapter_lora(ctx_cptr, ptr)
                        C.llama_adapter_lora_free(ptr)
                except Exception as e:
                    print(f"어댑터 해제 경고(slot={slot_idx}): {e}")
                finally:
                    self._loaded_lora_adapters[slot_idx].pop(self._current_adapters[slot_idx], None)
                    print(f"어댑터 해제(slot={slot_idx}): {self._current_adapters[slot_idx]}")
                    self._current_adapters[slot_idx] = None
        except Exception as e:
            print(f"어댑터 해제 실패(slot={slot_idx}): {e}")
    
    def unload_base_model(self):
        """베이스 모델 언로드 (메모리 절약)"""
        for idx in range(2):
            with self._model_locks[idx]:
                if self._base_models[idx] is not None:
                    self._remove_adapter(idx)
                    self._base_models[idx] = None
        print("베이스 모델 언로드 완료(모든 슬롯)")
    
    def get_status(self) -> dict:
        """현재 모델 상태"""
        # 간단히 스냅샷 반환 (필요 시 더 강한 동기화 적용 가능)
        return {
            "base_models_loaded": [m is not None for m in self._base_models],
            "current_adapters": list(self._current_adapters),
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
    """레거시 호환성: 베이스 모델에 어댑터를 영구적으로 적용"""
    # 주의: 이 방식은 베이스 모델에 어댑터를 직접 적용함
    # 새로운 코드에서는 get_model_with_adapter() 컨텍스트 매니저 사용 권장
    
    # 베이스 모델 가져오기 (항상 슬롯 0 사용)
    base_model = model_pool.get_base_model()
    if base_model is None:
        return None
    
    # 슬롯 0에 어댑터 적용
    if model_pool._apply_adapter(0, speech_style):
        return base_model
    else:
        return None

async def get_model_by_speech_style_async(speech_style: int = 1) -> Optional[Llama]:
    """레거시 호환성: 비동기 버전"""
    return get_model_by_speech_style(speech_style)
