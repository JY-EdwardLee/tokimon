package com.example.chatbotpet.backend.domain.friends.dto.request;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Getter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class FriendDto {

    //친구 기본 정보
    private Long friendId;
    private String nickname;
    private String imageUrl;
    private Integer gender;
    private LocalDateTime friendsSince; // 친구가 된 날짜
    
    // 친구의 대표 몬스터 정보(is_repcharacter = true)
    private Long repMonsterIdx;      // 대표 몬스터 ID (null 가능)
    private String repMonsterName;   // 대표 몬스터 애칭
    private Integer repMonsterLevel; // 대표 몬스터 레벨
    private Integer repMonsterWins;  // 대표 몬스터 승리 횟수
    private Integer repMonsterDefeats; // 대표 몬스터 패배 횟수

    /**
     * 생성자 기반 DTO 매핑 (JPQL Constructor Expression용)
     * @param friendId 친구 사용자 ID
     * @param nickname 친구 닉네임
     * @param imageUrl 친구 프로필 이미지
     * @param gender 친구 성별
     * @param friendsSince 친구된 날짜
     * @param repMonsterIdx 대표 몬스터 ID
     * @param repMonsterName 대표 몬스터 이름
     * @param repMonsterLevel 대표 몬스터 레벨
     * @param repMonsterWins 대표 몬스터 승리수
     * @param repMonsterDefeats 대표 몬스터 패배수
     */
    public FriendDto(Long friendId, String nickname, String imageUrl, Integer gender,
                     LocalDateTime friendsSince, Long repMonsterIdx, String repMonsterName,
                     Integer repMonsterLevel, Integer repMonsterWins, Integer repMonsterDefeats) {
        this.friendId = friendId;
        this.nickname = nickname;
        this.imageUrl = imageUrl;
        this.gender = gender;
        this.friendsSince = friendsSince;
        this.repMonsterIdx = repMonsterIdx;
        this.repMonsterName = repMonsterName;
        this.repMonsterLevel = repMonsterLevel;
        this.repMonsterWins = repMonsterWins;
        this.repMonsterDefeats = repMonsterDefeats;
    }
}
