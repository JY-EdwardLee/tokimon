package com.example.chatbotpet.backend.domain.chat.dto;

import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@AllArgsConstructor
@NoArgsConstructor
public class FriendAskRequest {

    @NotNull
    private Long sessionId;

    @NotNull
    private String content;

}
