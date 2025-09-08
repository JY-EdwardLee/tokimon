from llama_cpp import Llama
from functools import lru_cache
from app.core.config import settings

@lru_cache(maxsize=1)
def get_llm() -> Llama:
    # chat_format은 쓰는 모델 계열에 맞게 조정 (없어도 동작)
    return Llama(
        model_path=settings.MODEL_PATH,
        n_ctx=settings.N_CTX,
        n_threads=settings.N_THREADS,
        n_gpu_layers=settings.N_GPU_LAYERS,
        verbose=False,
    )

def chat_completion(system: str, user: str) -> str:
    llm = get_llm()
    # 가장 단순한 프롬프트 방식 (chat_format 미사용)
    prompt = f"""### System:
                {system}

                ### User:
                {user}

                ### Assistant:
                """
    out = llm(prompt=prompt, max_tokens=512, temperature=0.7, stop=["###"])
    return out["choices"][0]["text"].strip()
