from llama_cpp import Llama, LlamaCache
from functools import lru_cache
from app.core.config import settings
from os import cpu_count
from typing import Any, Dict, List
import logging
import asyncio
import re

logger = logging.getLogger(__name__)

# ModelPool 방식 사용 - 레거시 호환성 유지
@lru_cache(maxsize=2)
def get_llm() -> Llama:
    """
    레거시 호환성을 위한 래퍼 함수
    실제로는 model_pool의 기본 모델(speech_style=0)을 반환
    """
    model_path = getattr(settings, "BASE_MODEL_PATH", "/app/models/base_model.gguf")
    lora_base = getattr(settings, "LORA_BASE", "/app/models/adapter/base_adapter.gguf")

    # 프롬프트 캐시 (응답 속도 최적화)
    prompt_cache = LlamaCache(capacity_bytes=1<<27)  # 128MB로 축소 (응답 속도 우선)

    llm_kwargs = dict(
        model_path=model_path,
        # lora_base=lora_base,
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
    return model

def strip_prev_utterance(text: str) -> str:
    # 1) "이전 발언:" 뒤에 따옴표로 감싼 인용 → 빈 줄(두 번 개행)까지 제거
    p1 = r'^\s*이전 발언:\s*".*?"\s*(?:\n\s*\n|\\n\\n)'
    # 2) 따옴표가 불안정할 때: "이전 발언:"부터 빈 줄(두 번 개행)까지 통으로 제거
    p2 = r'^\s*이전 발언:[\s\S]*?(?:\n\s*\n|\\n\\n)'

    new = re.sub(p1, '', text, flags=re.S)
    if new == text:
        new = re.sub(p2, '', text, flags=re.S)
    return new.strip()

# LLM 채팅 완료 (Function Calling 지원)
async def chat_completion_with_tools(system: str, user: str, speech_style: int, db=None) -> str:
    """Function Calling을 지원하는 채팅 완료"""
    from .function_tools import get_available_tools, execute_function_async
    from .model_pool import get_model_with_adapter
    
    # 컨텍스트 매니저를 사용하여 슬롯 2개 활용
    with get_model_with_adapter(speech_style) as llm:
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
                presence_penalty=presence_penalty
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
                presence_penalty=presence_penalty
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
async def chat_completion(system: str, user: str, speech_style: int = 1, type: str = None) -> str:
    from .function_tools import get_available_tools, execute_function_async
    from .simple_model_pool import ModelContext
    # 간단한 모델 풀 사용으로 메모리 효율적 처리
    # speech_style=0은 어댑터를 적용하지 않은 베이스 모델을 의미합니다.
    async with ModelContext(speech_style) as llm:
        logger.info(f"Model with adapter loaded for speech_style: {speech_style}")

        # 모델이 없는 경우 더미 응답 반환 (Docker 환경 테스트용)
        if llm is None:
            return "안녕하세요! 현재 모델이 로드되지 않은 상태입니다. 테스트 응답입니다."
        
        max_tokens = getattr(settings, "MAX_TOKENS", 256) # 기본 길이 상향으로 중도 종료 방지
        temperature = getattr(settings, "TEMPERATURE", 0.7) # 온도
        top_p = getattr(settings, "TOP_P", 0.95) # top_p
        top_k = getattr(settings, "TOP_K", 40) # top_k
        
        # 반복 방지 파라미터
        repeat_penalty = getattr(settings, "REPEAT_PENALTY", 1.15) # 반복 패널티
        frequency_penalty = getattr(settings, "FREQUENCY_PENALTY", 0.0) # 빈도 패널티
        presence_penalty = getattr(settings, "PRESENCE_PENALTY", 0.0) # 존재 패널티
        
        # CHAT_FORMAT이 설정되어 있으면 llama.cpp의 채팅 템플릿을 사용
        if getattr(settings, "CHAT_FORMAT", None):
            style_tokens = {
                1: "<CUTE_STYLE> 귀엽고, 친근한 말투로 대화해줘",
                2: "<COLD_STYLE> 차갑고 예민하게 대화해줘",
                3: "<SOSIM_STYLE> 소심하고 조심스럽게 대화해줘",
            }
            few_shot_pair = {
                1: [
                    {"role": "user", "content": "요즘 좀 지쳤다…"},
                    {"role": "assistant", "content": "ㅠㅠㅠㅠㅠㅠㅠ 왜?? 머선 일이양 ㅠㅠㅠ"},
                    {"role": "user", "content": "오늘 회사에서 실수함 ㅠ"},
                    {"role": "assistant", "content": "헐ㅠㅠㅠㅠ 무슨 실순뎅?!?!"},
                ],
                2: [
                    {"role": "user", "content": "요즘 좀 지쳤다…"},
                    {"role": "assistant", "content": "뭐뭐가 힘드냐 --, 징징대는 거 한 번 들어줄게 --"},
                    {"role": "user", "content": "오늘 회사에서 실수함 ㅠ"},
                    {"role": "assistant", "content": "너가 잘못한거네-- ㅋㅋ 그래도 배운건 있겠네 ㅋ"},
                ],
                3: [
                    {"role": "user", "content": "요즘 좀 지쳤다…"},
                    {"role": "assistant", "content": "힘든가 보구나.. 나도 힘들어.. 그래도 같이 힘내자..."},
                    {"role": "user", "content": "오늘 회사에서 실수함 ㅠ"},
                    {"role": "assistant", "content": "회사에서 실수할 수도 있지.. 아무래도 긴장되니까.."},
                ],
            }
            if not type:
                messages = [
                    {"role": "system", "content": system},
                    {"role": "assistant", "content": style_tokens.get(speech_style, "")},
                    *few_shot_pair.get(speech_style, []),
                    {"role": "user", "content": user},
                ]
            else:
                messages = [
                    {"role": "system", "content": system},
                    {"role": "assistant", "content": style_tokens.get(speech_style, "")},
                    {"role": "user", "content": user},
                ]
            print("messages : \n", messages)
            try:
                # Run blocking inference in a thread to avoid blocking the event loop
                out = await asyncio.to_thread(
                    lambda: llm.create_chat_completion(
                        messages=messages,
                        max_tokens=max_tokens,
                        temperature=temperature,
                        top_p=top_p,
                        top_k=top_k,
                        repeat_penalty=repeat_penalty,
                        frequency_penalty=frequency_penalty,
                        presence_penalty=presence_penalty
                    )
                )
                return out["choices"][0]["message"]["content"].strip()
            except Exception as e:
                logger.warning(f"create_chat_completion 실패, 프롬프트 모드로 폴백합니다: {e}")

        # 가장 단순한 프롬프트 방식 (chat_format 미사용)
        prompt = f"""### System:
                        {system}

                        ### User:
                        {user}

                        ### Assistant:
                        """
        # Run blocking inference in a thread to enable concurrency
        out = await asyncio.to_thread(
            lambda: llm(
                prompt=prompt,
                max_tokens=max_tokens,
                temperature=temperature,
                top_p=top_p,
                top_k=top_k,
                repeat_penalty=repeat_penalty,
                frequency_penalty=frequency_penalty,
                presence_penalty=presence_penalty
            )
        )
        return out["choices"][0]["text"].strip()

# 모델 워밍업 함수
async def warmup_model(speech_style: int = 1, style_token: str = "") -> bool:
    try:
        print(f"모델 워밍업 시작 (speech_style={speech_style})", flush=True)
        # 간단한 더미 추론으로 모델 워밍업
        dummy_response = await chat_completion(
            system=f"{style_token}간단히 인사해주세요.",
            user="안녕하세요",
            speech_style=speech_style
        )
        print(f"모델 워밍업 완료 (speech_style={speech_style}): {dummy_response[:50]}...", flush=True)
        return True
    except Exception as e:
        print(f"모델 워밍업 실패 (speech_style={speech_style}): {e}", flush=True)
        return False

# 모든 모델 워밍업
async def warmup_all_models() -> None:
    """모든 speech_style 모델을 워밍업합니다."""
    print("전체 모델 워밍업 시작...", flush=True)
    warmup_tasks = []
    
    # 주요 speech_style들을 워밍업
    for style in [(0, ""), (1, "<CUTE_STYLE>"), (2, "<COLD_STYLE>"), (3, "<SOSIM_STYLE>")]:  # 베이스, 큐트, 콜드, 소심
        warmup_tasks.append(warmup_model(style[0], style[1]))
    
    # 병렬로 워밍업 실행
    results = await asyncio.gather(*warmup_tasks, return_exceptions=True)
    
    success_count = sum(1 for r in results if r is True)
    print(f"모델 워밍업 완료: {success_count}/4개 성공", flush=True)

# 스트리밍 채팅 완료 (응답 속도 체감 향상)
async def chat_completion_stream(system: str, user: str, speech_style: int = 1):
    """스트리밍 방식으로 토큰별 응답을 생성합니다."""
    from .model_pool import get_model_with_adapter
    
    with get_model_with_adapter(speech_style) as llm:
        if llm is None:
            yield "안녕하세요! 현재 모델이 로드되지 않은 상태입니다."
            return
        
        max_tokens = getattr(settings, "MAX_TOKENS", 256)
        temperature = getattr(settings, "TEMPERATURE", 0.4)
        top_p = getattr(settings, "TOP_P", 0.85)
        top_k = getattr(settings, "TOP_K", 10)
        repeat_penalty = getattr(settings, "REPEAT_PENALTY", 1.15)
        
        # 스트리밍 프롬프트 생성
        if getattr(settings, "CHAT_FORMAT", None):
            messages = [
                {"role": "system", "content": system},
                {"role": "assistant", "content": "<COLD_STYLE>"},
                {"role": "user", "content": user}
            ]
            try:
                stream = llm.create_chat_completion(
                    messages=messages,
                    max_tokens=max_tokens,
                    temperature=temperature,
                    top_p=top_p,
                    top_k=top_k,
                    repeat_penalty=repeat_penalty,
                    stream=True  # 스트리밍 활성화
                )
                
                for chunk in stream:
                    delta = chunk.get("choices", [{}])[0].get("delta", {})
                    content = delta.get("content", "")
                    if content:
                        yield content
                        
            except Exception as e:
                logger.warning(f"스트리밍 create_chat_completion 실패: {e}")
                yield "응답 생성 중 오류가 발생했습니다."
                return
        else:
            # 프롬프트 방식 스트리밍
            prompt = f"""### System:
{system}

### User:
{user}

### Assistant:
"""
            try:
                stream = llm(
                    prompt=prompt,
                    max_tokens=max_tokens,
                    temperature=temperature,
                    top_p=top_p,
                    top_k=top_k,
                    repeat_penalty=repeat_penalty,
                    stream=True  # 스트리밍 활성화
                )

                for chunk in stream:
                    content = chunk.get("choices", [{}])[0].get("text", "")
                    if content:
                        yield content

            except Exception as e:
                logger.warning(f"스트리밍 추론 실패: {e}")
                yield "응답 생성 중 오류가 발생했습니다."
