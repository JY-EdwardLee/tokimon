package com.example.chatbotpet.backend.domain.chat.dto;

import jakarta.validation.constraints.NotNull;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreateSessionRequest {

    @NotNull
    private Long userId;

    @NotNull
    private Long monsterId;

    @NotNull
    private String monsterName;
}
