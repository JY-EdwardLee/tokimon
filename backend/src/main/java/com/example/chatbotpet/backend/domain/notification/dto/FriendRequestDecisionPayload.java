package com.example.chatbotpet.backend.domain.notification.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class FriendRequestDecisionPayload {
    private Long toUserId;
    private String toNickname;
}
