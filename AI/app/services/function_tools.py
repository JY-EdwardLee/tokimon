# app/services/function_tools.py
import json
from datetime import datetime
from typing import Dict, Any, List, Optional
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, func
from ..models.memory import ChatSession, ChatMessage, UserPattern

def get_available_tools() -> List[Dict[str, Any]]:
    """사용 가능한 도구들의 정의를 반환"""
    return [
        {
            "type": "function",
            "function": {
                "name": "extract_monster_name",
                "description": "자기소개 멘트에서 몬스터 이름을 추출합니다",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "monster_name": {
                            "type": "string",
                            "description": "추출된 몬스터 이름"
                        }
                    },
                    "required": ["monster_name"]
                }
            }
        }
    ]


async def execute_function_async(function_name: str, arguments: str, db: Optional[AsyncSession] = None) -> Dict[str, Any]:
    """비동기 함수를 실행하고 결과를 반환"""
    try:
        args = json.loads(arguments) if arguments else {}
        
        if function_name == "extract_monster_name":
            monster_name = args.get("monster_name", "")
            return {"monster_name": monster_name}
        else:
            return {"error": f"알 수 없는 함수: {function_name}"}
            
    except Exception as e:
        return {"error": f"함수 실행 오류: {str(e)}"}

# 몬스터 이름 추출 결과를 저장할 전역 변수
extracted_monster_info = {}

def get_extracted_monster_info() -> Dict[str, Any]:
    """추출된 몬스터 정보를 반환"""
    return extracted_monster_info.copy()

def clear_extracted_monster_info():
    """추출된 몬스터 정보를 초기화"""
    extracted_monster_info.clear()
