from llama_cpp import Llama, LlamaCache, llama_cpp as C
import ctypes
import traceback
import time

# --- 설정 ---
# 사용자의 환경에 맞게 경로를 수정해주세요.
BASE_MODEL_PATH = "./models/gguf/base/base-q4_0.gguf"  # 사용하는 베이스 모델
LORA_BASE = "./models/gguf/adapter/base-f16.gguf"
LORA_ADAPTER_PATH = "./models/gguf/adapter/cold-adapter-f16.gguf" # 테스트할 LoRA 어댑터


def test_adapter_loading_and_chat():
    """베이스 모델에 LoRA 어댑터를 적용하여 로드하고, 간단한 채팅을 시도하는 테스트"""
    try:
        print(f"모델 로딩 시도...\n  - 베이스: {BASE_MODEL_PATH}\n  - 어댑터: {LORA_ADAPTER_PATH}")
        prompt_cache = LlamaCache(capacity_bytes=1<<28)
        # 먼저 베이스 모델만 로드해서 정상 작동 확인
        load_start_time = time.time()
        print(f"⏰ 모델 로딩 시작: {time.strftime('%H:%M:%S', time.localtime(load_start_time))}")
        llm = Llama(
            model_path=BASE_MODEL_PATH,
            lora_base=LORA_BASE,   # 어댑터를 나중에 붙이거나, 여기선 base만 테스트해도 됩니다
            n_ctx=2048,            # 2048 -> 1024 (속도/메모리 절약)
            n_threads=4,           # 4 vCPU와 동일
            n_batch=256,           # 처리량 향상
            n_ubatch=256,          # 처리량 향상
            f16_kv=True,           # KV 캐시 FP16 (메모리 절약 + 대개 속도 유리)
            use_mmap=True,         # 로딩 속도 개선
            use_mlock=False,       # Windows에선 비권장
            n_gpu_layers=0,        # CPU만
            verbose=False,         # 콘솔 출력 줄여서 미세하게 로딩 빠르게
            cache=prompt_cache,
        )
        load_end_time = time.time()
        load_duration = load_end_time - load_start_time
        
        time.sleep(2)

        model_obj = llm.model  # LlamaModel
        ctx_obj = llm.ctx      # LlamaContext
        model_cptr = ctypes.cast(getattr(model_obj, "model", model_obj), C.llama_model_p_ctypes)
        ctx_cptr = ctypes.cast(getattr(ctx_obj, "ctx", ctx_obj), C.llama_context_p_ctypes)

        # 어댑터 초기화
        adapter_ptr = C.llama_adapter_lora_init(model_cptr, LORA_ADAPTER_PATH.encode('utf-8'))
        if not adapter_ptr:
            raise RuntimeError("LoRA 어댑터 초기화 실패 (반환값 NULL)")

        # 컨텍스트에 어댑터 적용 (scale=1.0)
        ret = C.llama_set_adapter_lora(ctx_cptr, adapter_ptr, ctypes.c_float(1.0))
        if ret != 0:
            C.llama_adapter_lora_free(adapter_ptr) # 실패 시 즉시 해제
            raise RuntimeError("LoRA 어댑터 적용 실패(ret={ret})")

        print("\n채팅 응답 생성 시도...")
        messages = [
            {"role": "system", "content": "대화 스타일은 COLD입니다."},  # 선택
            {"role": "assistant", "content": "<COLD_STYLE>"},
            {"role": "user", "content": "안녕, 반가워 너 이름은 뭐야?"}
        ]
                
        # 채팅 생성
        output = llm.create_chat_completion(messages)
        
        print("✅ 채팅 응답 생성 성공!")
        print("-" * 20)
        print("Assistant's Response:")
        print(output['choices'][0]['message']['content'].strip())
        print("-" * 20)
        print(f"✅ 모델 로딩 시간간! ({load_duration:.2f}초)")
    except Exception as e:
        print(f"❌ 테스트 실패: {e}")
        traceback.print_exc()

# --- 테스트 실행 ---
if __name__ == "__main__":
    test_adapter_loading_and_chat()