package com.example.chatbotpet.backend.domain.game.debate;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

/**
 * 토론 게임 시작 응답 DTO
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class DebateGameStartResponse {

    private String type = "DEBATE_GAME_STARTED";
    private boolean success;
    private String message;
    private Long roomId;
    private String roomTitle;
    private String topic;
    private String positionA;
    private String positionB;
    private int maxTurns = 10;         // 10턴 고정
    private long startedAt;

    public static DebateGameStartResponse success(Long roomId, String roomTitle,
                                                  String topic, String positionA, String positionB) {
        return DebateGameStartResponse.builder()
                .success(true)
                .message("토론 게임이 시작되었습니다.")
                .roomId(roomId)
                .roomTitle(roomTitle)
                .topic(topic)
                .positionA(positionA)
                .positionB(positionB)
                .startedAt(System.currentTimeMillis())
                .build();
    }

    public static DebateGameStartResponse error(String message) {
        return DebateGameStartResponse.builder()
                .success(false)
                .message(message)
                .type("DEBATE_START_ERROR")
                .build();
    }
}
