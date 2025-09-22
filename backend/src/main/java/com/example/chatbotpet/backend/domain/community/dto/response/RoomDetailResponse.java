package com.example.chatbotpet.backend.domain.community.dto.response;
import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import io.swagger.v3.oas.annotations.media.Schema;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(description = "방 상세 정보 응답 DTO")
public class RoomDetailResponse {

    // 기본 방 정보
    @Schema(description = "방 ID", example = "123")
    private Long roomIdx;

    @Schema(description = "방 제목", example = "재미있는 토론방")
    private String roomTitle;

    @Schema(description = "방 상세 설명", example = "자유로운 토론을 즐겨요!")
    private String roomDetail;

    @Schema(description = "커뮤니티 타입 (1: 토론, 2: 소개팅, 3: 뒷담)", example = "1")
    private Integer communityType;

    @Schema(description = "커뮤니티 타입 표시명", example = "DEBATE")
    private String roomTypeDisplay;

    @Schema(description = "비밀방 여부", example = "false")
    private Boolean isPrivate;

    @Schema(description = "방 생성 시간", example = "2025-09-22T13:30:00")
    private LocalDateTime createdAt;

    // 호스트 정보
    @Schema(description = "호스트 사용자 정보")
    private HostInfo hostInfo;

    // 토론방 전용 정보
    @Schema(description = "토론 정보 (토론방인 경우만)")
    private DebateInfo debateInfo;

    // 소개팅방 전용 정보
    @Schema(description = "소개팅 정보 (소개팅방인 경우만)")
    private DatingInfo datingInfo;

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @Schema(description = "호스트 정보")
    public static class HostInfo {
        @Schema(description = "호스트 사용자 ID", example = "1")
        private Long userId;

        @Schema(description = "호스트 닉네임", example = "김철수")
        private String nickname;

        @Schema(description = "호스트 프로필 이미지", example = "https://example.com/profile.jpg")
        private String imageUrl;

        @Schema(description = "호스트 몬스터 정보")
        private MonsterInfo monster;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @Schema(description = "몬스터 정보")
    public static class MonsterInfo {
        @Schema(description = "몬스터 ID", example = "2")
        private Long monsterIdx;

        @Schema(description = "몬스터 이름", example = "철수몬")
        private String monsterName;

        @Schema(description = "몬스터 타입", example = "1")
        private Integer monsterType;

        @Schema(description = "몬스터 레벨", example = "15")
        private Integer level;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @Schema(description = "토론 정보")
    public static class DebateInfo {
        @Schema(description = "토론 주제", example = "물복 VS 딱복")
        private String topicTitle;

        @Schema(description = "A 입장", example = "물복이 더 귀엽다")
        private String positionA;

        @Schema(description = "B 입장", example = "딱복이 더 귀엽다")
        private String positionB;

        @Schema(description = "호스트 입장", example = "A")
        private String hostPosition;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    @Schema(description = "소개팅 정보")
    public static class DatingInfo {
        @Schema(description = "만남 테마", example = "cafe")
        private String meetingTheme;

        @Schema(description = "캐릭터 프로필들 (키: 역할, 값: 프로필)")
        private Map<String, CharacterProfile> characterProfiles;
    }

}
