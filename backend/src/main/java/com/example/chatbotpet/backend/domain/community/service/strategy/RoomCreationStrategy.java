package com.example.chatbotpet.backend.domain.community.service.strategy;

import com.example.chatbotpet.backend.domain.community.dto.request.CreateRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.CreateRoomResponse;

/*
방 생성 전략 인터페이스
각 게임방 타입별로 구현체를 만들어야 함
 */
public interface RoomCreationStrategy {

    /**
     * 방 생성 메서드 - 각 구현체에서 타입별 로직 구현
     * @param request - 기본 방 생성 정보
     * @param additionalInfo - 타입별 추가 정보
     * @return 생성 결과
     */
    CreateRoomResponse createRoom(CreateRoomRequest request, Object additionalInfo,Long userId );

    /**
     * 이 전략이 처리할 수 있는 게임방 타입 반환
     * @return 커뮤니티 타입 (1, 2, 3)
     */
    Integer getSupportedType();
}
