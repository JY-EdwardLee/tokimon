package com.example.chatbotpet.backend.domain.game.debate;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * 토론 게임 시작 요청 DTO
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class DebateStartRequest {

    private Long roomId;
    private boolean forceStart;      // 강제 시작 여부


}
