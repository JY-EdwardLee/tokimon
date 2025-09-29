package com.example.chatbotpet.backend.domain.notification.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class FriendRequestReceivedPayload {
    private Long fromUserId;
    private String fromNickname;
}
