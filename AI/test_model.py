from llama_cpp import Llama

def test_minimal_loading():
    try:
        print("최소 설정으로 모델 로딩 시도...")
        llm = Llama(
            model_path="./models/gguf/base/ax4-light-test.F16.gguf",
            n_ctx=256,        # 매우 작은 컨텍스트
            n_threads=1,      # 단일 스레드
            n_gpu_layers=0,   # CPU만 사용
            verbose=True,     # 상세 로그
            use_mlock=False,  # 메모리 락 비활성화
        )
        print("✅ 모델 로딩 성공!")
        return llm
    except Exception as e:
        print(f"❌ 모델 로딩 실패: {e}")
        import traceback
        traceback.print_exc()
        return None

# 테스트 실행
llm = test_minimal_loading()