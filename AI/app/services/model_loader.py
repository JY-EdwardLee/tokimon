from llama_cpp import Llama
from functools import lru_cache
from app.core.config import settings
from os import cpu_count
from typing import Any, Dict, List
from llama_cpp import LlamaCache

# lru_cache를 통해 동일 프로세스 내에서 최초 생성된 LLM 인스턴스 캐싱싱
@lru_cache(maxsize=1)
def get_llm() -> Llama:
    import os
    # 모델 파일 존재 확인
    if not os.path.exists(settings.MODEL_PATH):
        print(f"모델 파일이 존재하지 않습니다: {settings.MODEL_PATH}")
        print("Docker 환경에서는 모델 없이 실행됩니다.")
        return None
    
    # chat_format은 쓰는 모델 계열에 맞게 조정 (없어도 동작)
    try:
        print("모델 로딩...", settings.MODEL_PATH)
        # 프롬프트 캐시 활성화 (메모리 캐시; 용량/슬롯은 환경에 맞게)
        # 주의: llm 인스턴스 생성 전에 캐시 객체를 만들어 생성자에 넘겨야 합니다.
        #       (llm.set_cache(...)를 호출하려면 llm이 먼저 있어야 하므로 현재 위치에선 불가)
        # 예) 약 512MB 캐시: capacity_bytes=1<<29  (환경에 맞춰 조절)
        prompt_cache = LlamaCache(capacity_bytes=1<<29)
        
        # 메모리/스레드 설정
        llm_kwargs = dict(
            model_path=settings.MODEL_PATH,
            n_ctx=settings.N_CTX,
            # n_threads=cpu_count(),
            n_threads=settings.N_THREADS,
            n_batch=settings.N_BATCH,  # 배치 크기 최적화
            n_ubatch=settings.N_UBATCH,  # 마이크로 배치 크기
            use_mmap=settings.USE_MMAP,  # 메모리 맵 사용
            use_mlock=settings.USE_MLOCK,  # 메모리 락 사용
            n_keep=settings.N_KEEP,  # KV 캐시 재사용 설정
            n_gpu_layers=settings.N_GPU_LAYERS,
            verbose=False,
        )
        # 환경에서 CHAT_FORMAT이 설정된 경우에만 전달
        chat_format = getattr(settings, "CHAT_FORMAT", None)
        if chat_format:
            llm_kwargs["chat_format"] = chat_format

        # 캐시 적용
        llm = Llama(**llm_kwargs, cache=prompt_cache)
        return llm
    except Exception as e:
        print(f"모델 로딩 실패: {e}")
        return None

# LLM 채팅 완료
def chat_completion(system: str, user: str) -> str:
    llm = get_llm()
    
    # 모델이 없는 경우 더미 응답 반환 (Docker 환경 테스트용)
    if llm is None:
        return "안녕하세요! 현재 모델이 로드되지 않은 상태입니다. 테스트 응답입니다."
    
    max_tokens = getattr(settings, "MAX_TOKENS", 256) # 최대 토큰 수
    temperature = getattr(settings, "TEMPERATURE", 0.7) # 온도
    top_p = getattr(settings, "TOP_P", 0.95) # top_p
    top_k = getattr(settings, "TOP_K", 40) # top_k
    
    # 반복 방지 파라미터
    repeat_penalty = getattr(settings, "REPEAT_PENALTY", 1.15) # 반복 패널티
    repeat_last_n = getattr(settings, "REPEAT_LAST_N", 64) # 반복 패널티 적용 범위
    frequency_penalty = getattr(settings, "FREQUENCY_PENALTY", 0.0) # 빈도 패널티
    presence_penalty = getattr(settings, "PRESENCE_PENALTY", 0.0) # 존재 패널티

    # CHAT_FORMAT이 설정되어 있으면 llama.cpp의 채팅 템플릿을 사용
    if getattr(settings, "CHAT_FORMAT", None):
        messages = [
            {"role": "system", "content": system},
            {"role": "user", "content": user},
        ]
        out = llm.create_chat_completion(
            messages=messages,
            max_tokens=max_tokens,
            temperature=temperature,
            top_p=top_p,
            top_k=top_k,
            repeat_penalty=repeat_penalty,
            repeat_last_n=repeat_last_n,
            frequency_penalty=frequency_penalty,
            presence_penalty=presence_penalty,
            stop=["###"],
        )
        return out["choices"][0]["message"]["content"].strip()

    # 가장 단순한 프롬프트 방식 (chat_format 미사용)
    prompt = f"""### System:
                {system}

                ### User:
                {user}

                ### Assistant:
                """
    out = llm(
        prompt=prompt, 
        max_tokens=max_tokens, 
        temperature=temperature, 
        top_p=top_p, 
        top_k=top_k,
        repeat_penalty=repeat_penalty,
        repeat_last_n=repeat_last_n,
        frequency_penalty=frequency_penalty,
        presence_penalty=presence_penalty,
        stop=["###", "\n\n"]
    )
    return out["choices"][0]["text"].strip()
