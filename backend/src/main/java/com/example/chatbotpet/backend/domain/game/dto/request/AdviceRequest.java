package com.example.chatbotpet.backend.domain.game.dto.request;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

// 소개팅 조언 요청 dto (websocket용)
@Data
@NoArgsConstructor
@AllArgsConstructor
public class AdviceRequest {

    private Long roomId;
    private Long userId;
    private String advice; // "좀 더 부드러운 말투로 말해"

}
