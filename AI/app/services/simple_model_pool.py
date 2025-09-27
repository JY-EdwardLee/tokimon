# app/services/simple_model_pool.py
import asyncio
import threading
from typing import Optional
from llama_cpp import Llama, llama_cpp as C
from app.core.config import settings
from app.services.model_loader import get_llm
import time
import ctypes

try:
    from llama_cpp import llama_cpp as C
    # C 로그 전역 뮤트 콜백 (레퍼런스 유지 필수)
    LOG_CB = ctypes.CFUNCTYPE(None, ctypes.c_int, ctypes.c_char_p, ctypes.c_void_p)
    _NOOP_LOGGER = LOG_CB(lambda level, text, user_data: None)
except Exception:
    C = None
    _NOOP_LOGGER = None

class SimpleModelPool:
    """간단한 3-모델 풀: 모델 3개를 미리 로드하고 번갈아 사용"""
        # 🔇 C 레벨 로그 뮤트 (가능하면)
    if C and _NOOP_LOGGER:
        try:
            C.llama_log_set(_NOOP_LOGGER, None)
        except Exception:
            pass

    def __init__(self):    
        # 모델 2개와 각각의 락
        self._model1: Optional[Llama] = None
        self._model2: Optional[Llama] = None
        if settings.SERVER == "GPU":
            self._model3: Optional[Llama] = None
        self._model1_lock = threading.Lock()
        self._model2_lock = threading.Lock()
        if settings.SERVER == "GPU":
            self._model3_lock = threading.Lock()

        # Round-Robin
        self._next_idx = 0
        self._rr_lock = threading.Lock()

        # 어댑터 경로 매핑
        self.adapter_paths = {
            1: settings.CUTE_ADAPTER_PATH,
            2: settings.COLD_ADAPTER_PATH, 
            3: settings.SOSIM_ADAPTER_PATH,
        }

        # 초기화
        self._initialize_models()

    def _create_model_instance(self, model_id: str) -> Llama:
        """독립적인 모델 인스턴스 생성"""
        from llama_cpp import Llama, LlamaCache
        
        model_path = getattr(settings, "BASE_MODEL_PATH", "/app/models/base_model.gguf")
        
        # 각 모델마다 독립적인 캐시
        prompt_cache = LlamaCache(capacity_bytes=1<<29)  # 512MB
        
        llm_kwargs = dict(
            model_path=model_path,
            n_ctx=getattr(settings, "N_CTX", 2048),
            n_threads=getattr(settings, "N_THREADS", 4),
            n_gpu_layers=getattr(settings, "N_GPU_LAYERS", 0),
            use_mlock=getattr(settings, "USE_MLOCK", False),
            use_mmap=getattr(settings, "USE_MMAP", True),
            n_batch=getattr(settings, "N_BATCH", 1024),
            n_ubatch=getattr(settings, "N_UBATCH", 256),
            chat_format=getattr(settings, "CHAT_FORMAT", None),
            cache=prompt_cache,
            verbose=False,
        )
        
        print(f"📦 {model_id} 로드 중... (path: {model_path})", flush=True)
        model = Llama(**llm_kwargs)
        print(f"✅ {model_id} 로드 완료", flush=True)
        
        return model
    
    def _initialize_models(self):
        """모델 2개를 미리 로드"""
        print("🔄 모델 풀 초기화 시작...", flush=True)
        try:
            C.llama_log_set(_NOOP_LOGGER, None)  # ✅ 되면 제일 깔끔
        except Exception:
            pass  # 안 되면 2번으로 

        # 독립적인 모델 인스턴스 2개 생성
        self._model1 = self._create_model_instance("모델 1")
        self._model2 = self._create_model_instance("모델 2")
        if settings.SERVER == "GPU":
            self._model3 = self._create_model_instance("모델 3")
        
        print("🎉 모델 풀 초기화 완료!", flush=True)
    
    def get_available_model(self, speech_style: int = 0) -> Optional[Llama]:
        """번갈아 사용 (논블로킹)"""
        if settings.SERVER == "GPU":
            pairs = [
                (self._model1, self._model1_lock, "모델 1"),
                (self._model2, self._model2_lock, "모델 2"),
                (self._model3, self._model3_lock, "모델 3"),
            ]
        else:
            pairs = [
                (self._model1, self._model1_lock, "모델 1"),
                (self._model2, self._model2_lock, "모델 2"),
            ]

        # 라운드로빈 시작 인덱스 결정
        with self._rr_lock:
            start = self._next_idx
            # 다음 호출 때는 반대로 시작
            self._next_idx = (self._next_idx + 1) % len(pairs)

        # start부터 2개 순서로 시도
        for i in range(len(pairs)):
            idx = (start + i) % len(pairs)
            model, lock, label = pairs[idx]
            if lock.acquire(blocking=False):
                try:
                    print(f"🟢 {label} 사용 (speech_style={speech_style})", flush=True)
                    self._apply_adapter_if_needed(model, speech_style)
                    return model
                except Exception as e:
                    print(f"❌ {label} 어댑터 적용 실패: {e}", flush=True)
                    lock.release()
        return None
    
    async def get_model_blocking(self, speech_style: int = 0, timeout: float = 30.0) -> Llama:
        """사용 가능한 모델을 반환 (비동기 블로킹, 타임아웃 지원)"""
        import asyncio
        start_time = time.time()
        last_log_time = start_time
        
        print(f"🔍 모델 요청: speech_style={speech_style}, 시작시간={time.strftime('%H:%M:%S')}", flush=True)
        
        while time.time() - start_time < timeout:
            model = self.get_available_model(speech_style)
            if model:
                print(f"✅ 모델 획득 성공: speech_style={speech_style}, 소요시간={time.time()-start_time:.2f}초", flush=True)
                return model
            now = time.time()
            if now - last_log_time >= 2.0:
                print(f"⏳ {speech_style} 타입 적용을 위한 모델 대기 중 : 경과시간={now-start_time:.1f}초", flush=True)
                last_log_time = now
            await asyncio.sleep(0.1)  # 🚀 비동기 sleep으로 변경!
        
        raise Exception()
    
    def release_model(self, model: Llama):
        """모델 사용 완료 후 해제"""
        if model == self._model1:
            self._remove_adapter_if_needed(model)
            self._model1_lock.release()
            print("🔓 모델 1 해제", flush=True)
        elif model == self._model2:
            self._remove_adapter_if_needed(model)
            self._model2_lock.release()
            print("🔓 모델 2 해제", flush=True)
        elif model == self._model3:
            self._remove_adapter_if_needed(model)
            self._model3_lock.release()
            print("🔓 모델 3 해제", flush=True)
        else:
            print("⚠️ 알 수 없는 모델 해제 시도", flush=True)
    
    def _apply_adapter_if_needed(self, model: Llama, speech_style: int):
        """필요시 어댑터 적용"""
        if speech_style == 0:
            return  # 베이스 모델 그대로 사용
        
        adapter_path = self.adapter_paths.get(speech_style)
        if not adapter_path:
            print(f"⚠️ 알 수 없는 speech_style: {speech_style}", flush=True)
            return
        
        try:
            print(f"🔧 어댑터 적용 중... speech_style={speech_style}, path={adapter_path}", flush=True)
            
            # llama.cpp의 어댑터 API 사용
            from llama_cpp import llama_cpp as C
            import os
            
            if not os.path.exists(adapter_path):
                print(f"❌ 어댑터 파일이 존재하지 않습니다: {adapter_path}", flush=True)
                return
            
            # 기존 어댑터 제거
            try:
                C.llama_clear_adapter_lora(model.ctx)
            except:
                pass  # 기존 어댑터가 없을 수 있음
                        
            # 새 어댑터 로드 및 적용 (로그 억제)
            import os
            old_log_level = os.environ.get('LLAMA_LOG_LEVEL', '')
            os.environ['LLAMA_LOG_LEVEL'] = '0'  # 로그 레벨을 최소로 설정
            
            try:
                adapter_ptr = C.llama_adapter_lora_init(
                    model.model, 
                    adapter_path.encode('utf-8')
                )
            finally:
                # 원래 로그 레벨 복원
                if old_log_level:
                    os.environ['LLAMA_LOG_LEVEL'] = old_log_level
                else:
                    os.environ.pop('LLAMA_LOG_LEVEL', None)
            
            if adapter_ptr:
                result = C.llama_set_adapter_lora(model.ctx, adapter_ptr, ctypes.c_float(1.0))
                if result == 0:
                    print(f"✅ 어댑터 적용 완료: {speech_style}", flush=True)
                else:
                    print(f"❌ 어댑터 설정 실패: {result}", flush=True)
            else:
                print(f"❌ 어댑터 로드 실패", flush=True)
                
        except Exception as e:
            print(f"❌ 어댑터 적용 실패: {e}", flush=True)
            # 에러가 발생해도 베이스 모델로 계속 진행
    
    def _remove_adapter_if_needed(self, model: Llama):
        """어댑터 제거"""
        try:
            C.llama_clear_adapter_lora(model.ctx)
            print("🧹 어댑터 제거 완료", flush=True)
        except Exception as e:
            print(f"⚠️ 어댑터 제거 실패: {e}", flush=True)

# 전역 모델 풀 인스턴스
_model_pool: Optional[SimpleModelPool] = None

def get_model_pool() -> SimpleModelPool:
    """모델 풀 싱글톤 인스턴스 반환"""
    global _model_pool
    if _model_pool is None:
        _model_pool = SimpleModelPool()
    return _model_pool

# 컨텍스트 매니저로 사용하기 쉽게
class ModelContext:
    """async with 문으로 모델을 안전하게 사용할 수 있는 비동기 컨텍스트"""
    
    def __init__(self, speech_style: int = 0, timeout: float = 30.0):
        self.speech_style = speech_style
        self.timeout = timeout
        self.model: Optional[Llama] = None
        self.pool = get_model_pool()
    
    async def __aenter__(self) -> Llama:
        self.model = await self.pool.get_model_blocking(self.speech_style, self.timeout)
        return self.model
    
    async def __aexit__(self, exc_type, exc_val, exc_tb):
        if self.model:
            self.pool.release_model(self.model)
