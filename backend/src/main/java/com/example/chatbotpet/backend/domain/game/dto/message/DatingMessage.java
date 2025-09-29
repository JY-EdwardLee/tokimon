package com.example.chatbotpet.backend.domain.game.dto.message;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
import java.time.LocalDateTime;
import com.fasterxml.jackson.annotation.JsonInclude;

// 소개팅 메시지 dto

@Data
@NoArgsConstructor
@AllArgsConstructor
@JsonInclude(JsonInclude.Include.NON_NULL)
public class DatingMessage {

    private Long roomId;
    private Long monsterIdx;
    private String monsterName;
    private String content;
    private Integer turnNumber;
    private String characterProfile; // 캐릭터 정보 요약
    private LocalDateTime timestamp;

    public static DatingMessage create(Long roomId, Long monsterIdx, String monsterName,
                                       String content, Integer turnNumber, String characterProfile) {
        return new DatingMessage(roomId, monsterIdx, monsterName, content,
                turnNumber, characterProfile, LocalDateTime.now());
    }
}
