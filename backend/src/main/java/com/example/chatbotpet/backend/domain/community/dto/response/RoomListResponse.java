package com.example.chatbotpet.backend.domain.community.dto.response;
import io.swagger.v3.oas.annotations.media.Schema;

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
    @Schema(description = "방 ID", example = "12")
    private Long roomIdx;
    @Schema(description = "방 제목", example = "즐거운 데이트방")
    private String roomTitle;
    @Schema(description = "방 설명", example = "편안한 분위기의 방입니다.")
    private String roomDetail;
    @Schema(description = "커뮤니티 타입 (1: 토론, 2: 소개팅, 3: 뒷담)", example = "2")
    private Integer communityType;      // 1: 토론, 2: 소개팅, 3: 뒷담
    @Schema(description = "방 타입 표시 (DEBATE, DATE, GOSSIP)", example = "DATE")
    private String roomTypeDisplay;     // "DEBATE", "DATE", "GOSSIP"
    @Schema(description = "비밀방 여부", example = "false")
    private Boolean isPrivate;
    @Schema(description = "비밀번호 설정 여부", example = "true")
    private Boolean hasPassword;
    @Schema(description = "생성일시")
    private LocalDateTime createdAt;


    // 방장 정보
    @Schema(description = "방장 사용자 ID", example = "1")
    private Long hostUserId;
    @Schema(description = "방장 몬스터 ID", example = "2")
    private Long hostMonsterId;

    // 상태 정보 (Redis에서 조회)
    @Schema(description = "게임 상태 (WAITING, IN_PROGRESS, FINISHED)", example = "WAITING")
    private String gameStatus;          // "WAITING", "IN_PROGRESS", "FINISHED"
    @Schema(description = "현재 참가자 수", example = "1")
    private Integer currentPlayers;     // 현재 참가자 수
    @Schema(description = "최대 참가자 수", example = "2")
    private Integer maxPlayers;         // 최대 참가자 수 (모든 방 2명 고정)
}
