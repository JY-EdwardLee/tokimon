package com.example.chatbotpet.backend.domain.notification.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class NotificationMessage<T> {
    private Long notificationIdx; // notifications PK (프론트 표준 명칭)
    private NotificationType type;
    private Long userId;       // 유저 기반 큐를 사용하므로 수신자 userId
    private String timestamp;  // ISO-8601
    private T payload;         // 타입별 페이로드
}
