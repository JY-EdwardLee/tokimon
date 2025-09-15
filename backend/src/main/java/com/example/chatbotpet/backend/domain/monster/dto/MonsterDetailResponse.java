package com.example.chatbotpet.backend.domain.monster.dto;

import java.time.LocalDateTime;
import lombok.*;

@Getter
@Setter
@Builder
@AllArgsConstructor
@NoArgsConstructor
public class MonsterDetailResponse {
    private String monsterName;
    private int level;
    private int speechStyle;
    private int affection;
    private int wins;
    private int defeats;
    private LocalDateTime createdAt;
}
