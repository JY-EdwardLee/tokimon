package com.example.chatbotpet.backend.domain.chat.ai.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

// 우리 서버 -> AI 서버로 보내는 바디
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AiAskRequest {
    private Long sessionId;
    private String content;
}