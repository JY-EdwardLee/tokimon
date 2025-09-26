package com.example.chatbotpet.backend.domain.monster.ai.dto;


import jakarta.validation.constraints.NotNull;
import lombok.Data;
import software.amazon.awssdk.services.s3.endpoints.internal.Value;

@Data
public class AiMonsterUpdateRequest {

    @NotNull
    private Long monsterId;

    @NotNull
    private Long userId;

    @NotNull
    private String monsterName;

    @NotNull
    private Integer speechStyle;
}
