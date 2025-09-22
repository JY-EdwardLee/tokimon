package com.example.chatbotpet.backend.domain.game.dto.message;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class DebateMessage {
    private Long roomId;
    private Long monsterIdx;
    private String monsterName;
    private String content;
    private Integer turnNumber;
    private String position;    // "A" or "B"
    private LocalDateTime timestamp;

    public static DebateMessage create(Long roomId, Long monsterIdx, String monsterName,
                                       String content, Integer turnNumber, String position) {
        return new DebateMessage(roomId, monsterIdx, monsterName, content,
                turnNumber, position, LocalDateTime.now());
    }
}
