package com.example.chatbotpet.backend.domain.notification.dto;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class MonsterEvolvedPayload {
    private Long monsterId;
    private Integer type;
    private Integer level;
    private String monsterName;
}
