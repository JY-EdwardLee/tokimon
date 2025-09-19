package com.example.chatbotpet.backend.domain.chat.ai.dto;

import com.fasterxml.jackson.annotation.JsonProperty;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AiAskResponse {
    @JsonProperty("message_id")
    private Long messageId;   // 서버가 내려주는 message_id (로깅/검증용)
    private String response;  // 최종 답변 본문
}
