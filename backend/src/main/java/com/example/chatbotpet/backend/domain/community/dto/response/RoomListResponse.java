package com.example.chatbotpet.backend.domain.community.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
/**
 * 커뮤니티 방 목록 조회용 응답 DTO
 */
@Data
@NoArgsConstructor @AllArgsConstructor @Builder
public class RoomListResponse {

    // 기본 방 정보
    private Long roomIdx;
    private String roomTitle;
    private String roomDetail;
    private Integer communityType;      // 1: 토론, 2: 소개팅, 3: 뒷담
    private String roomTypeDisplay;     // "DEBATE", "DATE", "GOSSIP"
    private Boolean isPrivate;
    private Boolean hasPassword;
    private LocalDateTime createdAt;


    // 방장 정보
    private Long hostUserId;
    private Long hostMonsterId;

    // 상태 정보 (Redis에서 조회)
    private String gameStatus;          // "WAITING", "IN_PROGRESS", "FINISHED"
    private Integer currentPlayers;     // 현재 참가자 수
    private Integer maxPlayers;         // 최대 참가자 수 (모든 방 2명 고정)
}
