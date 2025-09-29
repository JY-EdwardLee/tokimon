package com.example.chatbotpet.backend.domain.game.dto.message;

import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class DebateFinishedMessage {

    private Long roomId;
    private Long winnerMonsterIdx;
    private String winnerMonsterName;
    private String winnerPosition;
    private Object gameResults; //전체 게임 결과 데이터


}
