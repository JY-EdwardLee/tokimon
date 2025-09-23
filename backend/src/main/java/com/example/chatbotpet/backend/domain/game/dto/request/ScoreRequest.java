package com.example.chatbotpet.backend.domain.game.dto.request;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;
// 소개팅방 점수 관리 dto
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ScoreRequest {

    private Long roomId;
    private Long userId;
    private Integer turnNumber;
    private Integer score; // +10 or -10
}
