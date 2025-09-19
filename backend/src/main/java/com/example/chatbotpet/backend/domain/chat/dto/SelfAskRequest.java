package com.example.chatbotpet.backend.domain.chat.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SelfAskRequest {
    private String content;   // 사용자 입력
    private Long monsterId;   // 몬스터 ID
    private Long userId;      // 사용자 ID
    private String messageId; // 클라에서 생성한 UUID
    private Long sessionId;   // 세션 ID
}
