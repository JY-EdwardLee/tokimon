package com.example.chatbotpet.backend.domain.community.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;


@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class JoinRoomResponse {

    private Boolean success;        // 참가 성공 여부
    private String message;         // 성공/실패 메시지
    private Long roomIdx;          // 참가한 방 ID
    private Long participantId;    // 참가자 ID (선택사항)

    private LocalDateTime joinedAt;         // 참가 시간
    private String gameStatus;              // 현재 게임 상태
    private Integer currentPlayers;         // 현재 참가자 수
    private Integer maxPlayers;             // 최대 참가자 수
    private Boolean canStart;               // 게임 시작 가능 여부

}
