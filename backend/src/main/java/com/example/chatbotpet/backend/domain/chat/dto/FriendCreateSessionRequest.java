package com.example.chatbotpet.backend.domain.chat.dto;

import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class FriendCreateSessionRequest {
    @NotNull
    private Long userId;

    @NotNull
    private Long monsterId;

    @NotNull
    private String monsterName;

    @NotNull
    private String userNickname;

}
