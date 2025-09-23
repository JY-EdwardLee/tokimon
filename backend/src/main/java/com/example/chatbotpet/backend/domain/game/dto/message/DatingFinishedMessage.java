package com.example.chatbotpet.backend.domain.game.dto.message;
//소개팅 완료 메시지
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class DatingFinishedMessage {

    private Long roomId;
    private boolean isSuccess; // 소개팅 성공 여부 (둘 다 70점 이상)
    private DatingResult monster1Result;
    private DatingResult monster2Result;
    private String resultMessage; // "소개팅 성공!" or "소개팅 실패..."

    @Data
    @AllArgsConstructor
    public static class DatingResult {
        private Long monsterId;
        private String monsterName;
        private int totalScore; // 사용자가 준 점수 합계
        private boolean passed; // 70점 이상 여부
    }


}
