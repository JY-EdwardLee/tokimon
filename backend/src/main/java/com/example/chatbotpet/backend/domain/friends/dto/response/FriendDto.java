package com.example.chatbotpet.backend.domain.friends.dto.response;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Getter
@NoArgsConstructor
@Builder
@Schema(description = "친구 정보 응답 DTO (대표 몬스터 정보 포함)")
public class FriendDto {

    // 친구 기본 정보
    @Schema(description = "친구의 사용자 ID", example = "2")
    private Long friendId;           // 친구의 사용자 ID

    @Schema(description = "친구 닉네임", example = "이영희")
    private String nickname;

    @Schema(description = "친구 프로필 이미지 URL", example = "https://example.com/profile2.jpg")
    private String imageUrl;

    @Schema(description = "친구 성별 (0: 남성, 1: 여성)", example = "1", allowableValues = {"0", "1"})
    private Integer gender;

    @Schema(description = "친구가 된 날짜", example = "2025-09-15T04:20:00")
    private LocalDateTime friendsSince;

    // 친구의 대표 몬스터 정보
    @Schema(description = "대표 몬스터 ID", example = "5")
    private Long repMonsterIdx;

    @Schema(description = "대표 몬스터 애칭", example = "영희몬")
    private String repMonsterName;

    @Schema(description = "대표 몬스터 타입 (1~5)", example = "2", allowableValues = {"1", "2", "3", "4", "5"})
    private Integer repMonsterType;

    @Schema(description = "대표 몬스터 레벨", example = "15")
    private Integer repMonsterLevel;

    @Schema(description = "대표 몬스터 승리 횟수", example = "8")
    private Integer repMonsterWins;

    @Schema(description = "대표 몬스터 패배 횟수", example = "2")
    private Integer repMonsterDefeats;

    @Schema(description = "대표 몬스터 특성", example = "용감하고 강인한 성격")
    private String repMonsterTraits;

    /**
     * JPQL Constructor Expression용 생성자
     */
    public FriendDto(Long friendId, String nickname, String imageUrl, Integer gender,
                     LocalDateTime friendsSince, Long repMonsterIdx, String repMonsterName,
                     Integer repMonsterType, Integer repMonsterLevel, Integer repMonsterWins,
                     Integer repMonsterDefeats, String repMonsterTraits) {
        this.friendId = friendId;
        this.nickname = nickname;
        this.imageUrl = imageUrl;
        this.gender = gender;
        this.friendsSince = friendsSince;
        this.repMonsterIdx = repMonsterIdx;
        this.repMonsterName = repMonsterName;
        this.repMonsterType = repMonsterType;
        this.repMonsterLevel = repMonsterLevel;
        this.repMonsterWins = repMonsterWins;
        this.repMonsterDefeats = repMonsterDefeats;
        this.repMonsterTraits = repMonsterTraits;
    }
}
