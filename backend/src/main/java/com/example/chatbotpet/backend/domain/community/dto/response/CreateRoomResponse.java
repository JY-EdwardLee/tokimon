package com.example.chatbotpet.backend.domain.community.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 방 생성 성공 시 반환할 응답 DTO
 * 생성된 방의 기본 정보를 담음
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreateRoomResponse {

    private Long roomIdx;       // 생성된 방 ID
    private String roomType;    // "DEBATE", "DATE", "GOSSIP"
    private String message;     // 성공 메시지
    
    // 타입별 추가 정보
    private Long debateRoomIdx;  // 토론방인 경우 추가
    private Long meetingRoomIdx; // 소개팅방인 경우 추가
}
