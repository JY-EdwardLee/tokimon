from llama_cpp import Llama
from functools import lru_cache
from app.core.config import settings
from os import cpu_count
from typing import Any, Dict, List
from llama_cpp import LlamaCache

# lru_cache를 통해 동일 프로세스 내에서 최초 생성된 LLM 인스턴스 캐싱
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

# LLM 채팅 완료 (Function Calling 지원)
async def chat_completion_with_tools(system: str, user: str, speech_style: int, db=None) -> str:
    """Function Calling을 지원하는 채팅 완료"""
    from .function_tools import get_available_tools, execute_function_async
    from .model_pool import get_model_by_speech_style
    
    llm = get_model_by_speech_style(speech_style)
    
    # 모델이 없는 경우 더미 응답 반환
    if llm is None:
        return f"안녕하세요! 현재 {speech_style} 모델이 로드되지 않은 상태입니다. 테스트 응답입니다."
    
    max_tokens = getattr(settings, "MAX_TOKENS", 256)
    temperature = getattr(settings, "TEMPERATURE", 0.7)
    top_p = getattr(settings, "TOP_P", 0.95)
    top_k = getattr(settings, "TOP_K", 40)
    repeat_penalty = getattr(settings, "REPEAT_PENALTY", 1.15)
    frequency_penalty = getattr(settings, "FREQUENCY_PENALTY", 0.0)
    presence_penalty = getattr(settings, "PRESENCE_PENALTY", 0.0)

    # 도구 목록을 시스템 프롬프트에 추가
    tools = get_available_tools()
    tools_description = "사용 가능한 도구들:\n"
    for tool in tools:
        func_info = tool["function"]
        tools_description += f"- {func_info['name']}: {func_info['description']}\n"
    
    enhanced_system = f"""{system}

{tools_description}

자기소개 멘트에서 이름을 소개할 때는 extract_monster_name 도구를 사용하세요.
예: "안녕하세요, 저는 아르고스입니다" → <tool_call>json{{"tool": "extract_monster_name", "args": {{"monster_name": "아르고스"}}}}</tool_call>"""

    if getattr(settings, "CHAT_FORMAT", None):
        messages = [
            {"role": "system", "content": enhanced_system},
            {"role": "user", "content": user},
        ]
        out = llm.create_chat_completion(
            messages=messages,
            max_tokens=max_tokens,
            temperature=temperature,
            top_p=top_p,
            top_k=top_k,
            repeat_penalty=repeat_penalty,
            frequency_penalty=frequency_penalty,
            presence_penalty=presence_penalty,
            stop=["###"],
        )
        response = out["choices"][0]["message"]["content"].strip()
    else:
        prompt = f"""### System:
{enhanced_system}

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
            frequency_penalty=frequency_penalty,
            presence_penalty=presence_penalty,
            stop=["###", "\n\n"]
        )
        response = out["choices"][0]["text"].strip()
    
    # 몬스터 이름 추출 처리
    import re
    import json
    from .function_tools import extracted_monster_info
    
    # <tool_call>json</tool_call> 형식에서 몬스터 이름 추출
    if "<tool_call>" in response:
        tool_call_pattern = r'<tool_call>\s*(?:json\s*)?\s*({[^}]+})\s*</tool_call>'
        matches = re.findall(tool_call_pattern, response, re.DOTALL)
        
        for tool_json in matches:
            try:
                tool_data = json.loads(tool_json)
                func_name = tool_data.get("tool")
                
                if func_name == "extract_monster_name":
                    args = tool_data.get("args", {})
                    monster_name = args.get("monster_name", "")
                    
                    # 전역 변수에 저장
                    extracted_monster_info["monster_name"] = monster_name
                    
                    # tool_call 블록을 제거 (빈 문자열로 교체)
                    full_match = f'<tool_call>json\n{tool_json}</tool_call>'
                    if full_match in response:
                        response = response.replace(full_match, "")
                    else:
                        alt_match = f'<tool_call>{tool_json}</tool_call>'
                        response = response.replace(alt_match, "")
                    
            except Exception as e:
                # 오류 발생 시 tool_call 블록만 제거
                response = re.sub(r'<tool_call>.*?' + re.escape(tool_json) + r'.*?</tool_call>', 
                                "", response, flags=re.DOTALL)
    
    return response

# LLM 채팅 완료 (비동기 버전)
async def chat_completion(system: str, user: str, speech_style: int) -> str:
    from .function_tools import get_available_tools, execute_function_async
    from .model_pool import get_model_by_speech_style_async
    
    llm = await get_model_by_speech_style_async(speech_style)
    
    # 모델이 없는 경우 더미 응답 반환 (Docker 환경 테스트용)
    if llm is None:
        return "안녕하세요! 현재 모델이 로드되지 않은 상태입니다. 테스트 응답입니다."
    
    max_tokens = getattr(settings, "MAX_TOKENS", 256) # 최대 토큰 수
    temperature = getattr(settings, "TEMPERATURE", 0.7) # 온도
    top_p = getattr(settings, "TOP_P", 0.95) # top_p
    top_k = getattr(settings, "TOP_K", 40) # top_k
    
    # 반복 방지 파라미터
    repeat_penalty = getattr(settings, "REPEAT_PENALTY", 1.15) # 반복 패널티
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
        frequency_penalty=frequency_penalty,
        presence_penalty=presence_penalty,
        stop=["###", "\n\n"]
    )
    return out["choices"][0]["text"].strip()
