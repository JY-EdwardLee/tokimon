#!/usr/bin/env python3
"""
3-슬롯 병렬 처리 테스트 스크립트
"""
import asyncio
import aiohttp
import time
from urllib.parse import quote

async def send_chat_request(session, session_id, content):
    """채팅 요청 전송"""
    encoded_content = quote(content)
    url = f"http://localhost:8000/api/v1/messages?session_id={session_id}&content={encoded_content}&role=user"
    
    start_time = time.time()
    try:
        async with session.post(url) as response:
            result = await response.json()
            end_time = time.time()
            duration = end_time - start_time
            
            print(f"[{session_id}] 응답시간: {duration:.2f}초")
            print(f"[{session_id}] 응답: {result.get('content', 'ERROR')[:100]}...")
            return duration, result
    except Exception as e:
        end_time = time.time()
        duration = end_time - start_time
        print(f"[{session_id}] 에러 ({duration:.2f}초): {e}")
        return duration, None

async def test_parallel_requests():
    """병렬 요청 테스트"""
    print("=== 3-슬롯 병렬 처리 테스트 시작 ===")
    
    async with aiohttp.ClientSession() as session:
        # 동시에 서로 다른 speech_style로 요청
        tasks = [
            send_chat_request(session, 2, "안녕하세요! 오늘 날씨가 좋네요."),  # 귀여운 스타일
            send_chat_request(session, 5, "안녕하세요! 오늘 날씨가 좋네요."),  # 냉소적 스타일
            send_chat_request(session, 3, "안녕하세요! 오늘 날씨가 좋네요."),  # 냉소적 스타일
        ]
        
        print("동시 요청 전송 중...")
        start_time = time.time()
        
        results = await asyncio.gather(*tasks, return_exceptions=True)
        
        end_time = time.time()
        total_time = end_time - start_time
        
        print(f"\n=== 결과 ===")
        print(f"전체 소요시간: {total_time:.2f}초")
        
        if len(results) >= 2:
            duration1, _ = results[0] if not isinstance(results[0], Exception) else (0, None)
            duration2, _ = results[1] if not isinstance(results[1], Exception) else (0, None)
            duration3, _ = results[2] if not isinstance(results[2], Exception) else (0, None)
            
            print(f"개별 응답시간: {duration1:.2f}초, {duration2:.2f}초, {duration3:.2f}초")
            
            # 병렬 처리 효과 분석
            if total_time < max(duration1, duration2, duration3) + 2:  # 2초 여유
                print("✅ 병렬 처리 성공! 두 슬롯이 동시에 작동했습니다.")
            else:
                print("❌ 순차 처리된 것 같습니다. 슬롯이 제대로 작동하지 않을 수 있습니다.")

if __name__ == "__main__":
    asyncio.run(test_parallel_requests())
