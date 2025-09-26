package com.example.chatbotpet.backend.domain.chat.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

public class FriendAskResponse {
    private String type;       // 이벤트 타입 (CHATBOT_FRIEND_MSG_RECEIVED)
    private Long sessionId;    // 세션 ID
    private FriendAskResponse.Payload payload;   // 실제 응답 데이터
    private String timestamp;  // 응답 시간 ISO8601

    @Data
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class Payload {
        private String text;         // 최종 답변 본문
        private String errorCode;    // 에러 코드 (optional)
        private String errorMessage; // 에러 메시지 (optional)
    }

}
