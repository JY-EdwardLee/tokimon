package com.example.chatbotpet.backend.domain.chat.dto;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CreateSessionResponse {

    private Long sessionId;
    private Long userMonsterId;
    private String monsterName;
    private Integer type;
    private Integer level;
    private Integer affection;
}
