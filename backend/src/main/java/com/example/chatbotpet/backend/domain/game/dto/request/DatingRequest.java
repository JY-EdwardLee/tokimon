package com.example.chatbotpet.backend.domain.game.dto.request;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

// 소개팅 요청 dto
@Data
@AllArgsConstructor
@NoArgsConstructor
public class DatingRequest {

    private Long sessionId;
    private String ment;  // 이전 발언 + 조언(있다면) 합쳐서 전달

}
