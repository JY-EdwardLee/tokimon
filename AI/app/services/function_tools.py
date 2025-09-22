# app/services/function_tools.py
import json
from datetime import datetime
from typing import Dict, Any, List

def get_available_tools() -> List[Dict[str, Any]]:
    """사용 가능한 도구들의 정의를 반환"""
    return [
        {
            "type": "function",
            "function": {
                "name": "get_current_time",
                "description": "현재 시간을 가져옵니다",
                "parameters": {
                    "type": "object",
                    "properties": {},
                    "required": []
                }
            }
        },
        {
            "type": "function", 
            "function": {
                "name": "calculate",
                "description": "간단한 수학 계산을 수행합니다",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "expression": {
                            "type": "string",
                            "description": "계산할 수식 (예: '2 + 3 * 4')"
                        }
                    },
                    "required": ["expression"]
                }
            }
        },
        {
            "type": "function",
            "function": {
                "name": "get_weather_info",
                "description": "날씨 정보를 가져옵니다 (더미 데이터)",
                "parameters": {
                    "type": "object",
                    "properties": {
                        "location": {
                            "type": "string",
                            "description": "위치 (예: '서울', '부산')"
                        }
                    },
                    "required": ["location"]
                }
            }
        }
    ]

def execute_function(function_name: str, arguments: str) -> str:
    """함수를 실행하고 결과를 반환"""
    try:
        args = json.loads(arguments) if arguments else {}
        
        if function_name == "get_current_time":
            return get_current_time()
        elif function_name == "calculate":
            return calculate(args.get("expression", ""))
        elif function_name == "get_weather_info":
            return get_weather_info(args.get("location", ""))
        else:
            return f"알 수 없는 함수: {function_name}"
            
    except Exception as e:
        return f"함수 실행 오류: {str(e)}"

def get_current_time() -> str:
    """현재 시간 반환"""
    now = datetime.now()
    return f"현재 시간: {now.strftime('%Y년 %m월 %d일 %H시 %M분')}"

def calculate(expression: str) -> str:
    """안전한 수학 계산"""
    try:
        # 보안을 위해 허용된 문자만 사용
        allowed_chars = "0123456789+-*/.() "
        if not all(c in allowed_chars for c in expression):
            return "허용되지 않은 문자가 포함되어 있습니다."
        
        result = eval(expression)
        return f"계산 결과: {expression} = {result}"
    except Exception as e:
        return f"계산 오류: {str(e)}"

def get_weather_info(location: str) -> str:
    """더미 날씨 정보"""
    weather_data = {
        "서울": "맑음, 23°C",
        "부산": "흐림, 25°C", 
        "대구": "비, 20°C",
        "인천": "맑음, 22°C"
    }
    
    weather = weather_data.get(location, "정보 없음")
    return f"{location}의 날씨: {weather}"
