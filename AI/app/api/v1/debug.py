from fastapi import APIRouter
from typing import Any, Dict, List, Optional
import httpx
from app.core.config import settings

router = APIRouter()

@router.get("/debug/llm-summary")
async def debug_llm_summary() -> Dict[str, Any]:
    """
    배포 서버에서 LLM 호출 경로/권한/모델 지원 여부를 즉시 확인하기 위한 디버그 엔드포인트.
    실제 memory_rules와 동일한 엔드포인트로 요청을 보내고, 상태/본문 일부를 반환합니다.
    """
    convo_preview = "- 안녕\n- 테스트 문장입니다\n- 사용자의 선호를 요약해줘\n- 고마워"
    prompt = (
        "다음 대화에서 사용자의 지속 선호/규칙/장기목표만 한 줄씩 요약해줘.\n"
        "형식 예시:\n말투: <짧게>\n규칙: <짧게>\n목표: <짧게>\n"
        f"대화:\n{convo_preview}"
    )

    url = f"{settings.OPENAI_BASE_URL}/chat/completions"
    headers = {"Content-Type": "application/json", "Authorization": f"Bearer {settings.OPENAI_API_KEY}"}
    model_name = "gpt-4o"
    payload: Dict[str, Any] = {
        "model": model_name,
        "messages": [
            {"role": "system", "content": "You are a helpful assistant."},
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.2,
    }

    result: Dict[str, Any] = {
        "request": {
            "url": url,
            "model": model_name,
            "base_url": settings.OPENAI_BASE_URL,
            "has_api_key": bool(getattr(settings, "OPENAI_API_KEY", None)),
        }
    }

    try:
        async with httpx.AsyncClient(timeout=20.0) as http:
            resp = await http.post(url, headers=headers, json=payload)
            result["status_code"] = resp.status_code
            safe_text = resp.text[:1000] + ("..." if len(resp.text) > 1000 else "")
            result["body"] = safe_text
            if resp.is_success:
                data = resp.json()
                content = (data.get("choices", [{}])[0].get("message", {}).get("content", "") or "").strip()
                result["summary"] = content
            else:
                resp.raise_for_status()
    except httpx.HTTPStatusError as e:
        result["error"] = {
            "type": "HTTPStatusError",
            "status": getattr(e.response, "status_code", None),
            "body": (e.response.text[:1000] + ("..." if len(e.response.text) > 1000 else "")) if e.response else None,
        }
    except httpx.TimeoutException:
        result["error"] = {"type": "Timeout"}
    except Exception as e:
        result["error"] = {"type": type(e).__name__, "message": str(e)}

    return result
