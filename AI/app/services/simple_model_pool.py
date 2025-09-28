# app/services/simple_model_pool.py
import asyncio
import threading
from typing import Optional
from llama_cpp import Llama, llama_cpp as C
from app.core.config import settings
from langchain_community.llms import LlamaCpp
from langchain_core.prompts import ChatPromptTemplate
from langchain.prompts import PromptTemplate
from langchain.chains import LLMChain
from langchain_core.output_parsers import StrOutputParser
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
    """동적 모델 풀: 지정된 개수만큼 모델을 미리 로드하고 번갈아 사용"""
        # 🔇 C 레벨 로그 뮤트 (가능하면)
    if C and _NOOP_LOGGER:
        try:
            C.llama_log_set(_NOOP_LOGGER, None)
        except Exception:
            pass

    def __init__(self):    
        # 풀 크기 결정 (설정값 우선, 없으면 CPU 기준 합리적 기본값)
        try:
            default_pool = 5
        except Exception:
            default_pool = 2
        server = getattr(settings, "SERVER", "")
        if server == "EC2":
            # EC2 환경에서는 시스템 자원 기반의 합리적 기본값 사용
            self.num_models = 2
        elif server == "LOCAL":
            self.num_models = 1
        else:
            # 그 외 환경에서는 설정값(NUM_MODELS) 우선, 없으면 기본값
            self.num_models = getattr(settings, "NUM_MODELS", default_pool)

        # 모델과 락, 스타일 상태를 리스트로 관리
        self._models: list[Optional[Llama]] = [None] * self.num_models
        self._locks: list[threading.Lock] = [threading.Lock() for _ in range(self.num_models)]
        # 각 모델의 현재 적용된 speech_style 추적 (0: 베이스/어댑터 없음)
        self._styles: list[int] = [0] * self.num_models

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
        
        print(f"{model_id} 로드 중... (path: {model_path})", flush=True)
        model = Llama(**llm_kwargs)
        print(f"{model_id} 로드 완료", flush=True)

<<<<<<< Updated upstream
        # prompt = ChatPromptTemplate.from_messages([
        #     ("system", "너는 한국어로 간결하고 정확하게 답한다. 모르면 모른다고 말한다."),
        #     ("user", "{question}")
        # ])

        # llm = LlamaCpp(model_path=model_path, n_ctx=2048, n_threads=4)
        # chain = prompt | llm | StrOutputParser()
        # print(chain.invoke({"question": "개발자들이 다크모드를 쓰는 이유는?"}))  
=======
>>>>>>> Stashed changes
        
        return model
    
    def _initialize_models(self):
        """동적 풀 크기만큼 모델을 미리 로드"""
        print("🔄 모델 풀 초기화 시작...", flush=True)
        try:
            C.llama_log_set(_NOOP_LOGGER, None)  # ✅ 되면 제일 깔끔
        except Exception:
            pass

        for i in range(self.num_models):
            label = f"모델 {i+1}"
            self._models[i] = self._create_model_instance(label)
        
        print("🎉 모델 풀 초기화 완료!", flush=True)
    
    def get_available_model(self, speech_style: int = 0) -> Optional[Llama]:
        """번갈아 사용 (논블로킹)"""
        pairs = [(i, self._models[i], self._locks[i], f"모델 {i+1}") for i in range(self.num_models)]

        # 요청된 스타일과 동일한 어댑터를 가진 모델을 우선 사용하도록 정렬
        pairs.sort(key=lambda p: 0 if self._styles[p[0]] == speech_style else 1)

        # 라운드로빈 시작 인덱스 결정
        with self._rr_lock:
            start = self._next_idx
            # 다음 호출 때는 반대로 시작
            self._next_idx = (self._next_idx + 1) % len(pairs)

        # start부터 2개 순서로 시도
        for step in range(len(pairs)):
            idx = (start + step) % len(pairs)
            i, model, lock, label = pairs[idx]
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
        """모델 사용 완료 후 해제 (어댑터는 유지, 락만 해제)"""
        for i, m in enumerate(self._models):
            if m is model:
                try:
                    self._locks[i].release()
                    print(f"🔓 모델 {i+1} 해제", flush=True)
                except Exception:
                    print(f"⚠️ 모델 {i+1} 해제 실패 또는 중복 해제 시도", flush=True)
                return
        print("⚠️ 알 수 없는 모델 해제 시도", flush=True)
    
    def _apply_adapter_if_needed(self, model: Llama, speech_style: int):
        """필요시 어댑터 적용"""
        # 현재 모델의 인덱스 및 적용된 스타일 확인
        idx = -1
        for i, m in enumerate(self._models):
            if m is model:
                idx = i
                break
        if idx < 0:
            print("⚠️ 어댑터 적용 대상 모델을 풀에서 찾지 못했습니다", flush=True)
            return
        current_style = self._styles[idx]

        # 요청 스타일이 0인 경우: 어댑터 제거만 수행 (이미 0이면 스킵)
        if speech_style == 0:
            if current_style != 0:
                try:
                    C.llama_clear_adapter_lora(model.ctx)
                    print("🧹 어댑터 제거 완료 (요청: base)", flush=True)
                except Exception as e:
                    print(f"⚠️ 어댑터 제거 실패: {e}", flush=True)
                finally:
                    self._styles[idx] = 0
            return

        # 현재 스타일과 동일하면 재적용 불필요
        if current_style == speech_style:
            return
        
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
            
            # 기존 어댑터 제거 (다른 스타일이 적용되어 있는 경우)
            try:
                if current_style != 0 and current_style != speech_style:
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
                    self._styles[idx] = speech_style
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
