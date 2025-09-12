package com.example.chatbotpet.backend.domain.community.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import io.swagger.v3.oas.annotations.media.Schema;


@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(description = "방 참가 결과 응답 DTO")
public class JoinRoomResponse {
    @Schema(description = "참가 성공 여부", example = "true")
    private Boolean success;        // 참가 성공 여부
    @Schema(description = "응답 메시지", example = "방 참가가 완료되었습니다.")
    private String message;         // 성공/실패 메시지
    @Schema(description = "참가한 방 ID", example = "10")
    private Long roomIdx;          // 참가한 방 ID
    @Schema(description = "참가자 ID (선택)", example = "3")
    private Long participantId;    // 참가자 ID (선택사항)
    @Schema(description = "참가 시간")
    private LocalDateTime joinedAt;         // 참가 시간
    @Schema(description = "현재 게임 상태", example = "WAITING")
    private String gameStatus;              // 현재 게임 상태
    @Schema(description = "현재 참가자 수", example = "2")
    private Integer currentPlayers;         // 현재 참가자 수
    @Schema(description = "최대 참가자 수", example = "2")
    private Integer maxPlayers;             // 최대 참가자 수
    @Schema(description = "게임 시작 가능 여부", example = "false")
    private Boolean canStart;               // 게임 시작 가능 여부

}
