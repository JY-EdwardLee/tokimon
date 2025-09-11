package com.example.chatbotpet.backend.domain.community.service.strategy;

import com.example.chatbotpet.backend.domain.community.dto.request.RoomUpdateRequest;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;

public interface RoomUpdateStrategy {

    /**
     * 방 정보 수정
     * @param room 수정할 방 엔티티
     * @param request 수정 요청 정보
     * @param requestType 요청자 타입 ("HOST" or "PARTICIPANT")
     * @param userId 요청자 ID
     */
    void updateRoom(CommunityRoom room, RoomUpdateRequest request,
                    String requestType, Long userId);

    /**
     * 지원하는 커뮤니티 타입 반환
     */
    Integer getSupportedType();
}
