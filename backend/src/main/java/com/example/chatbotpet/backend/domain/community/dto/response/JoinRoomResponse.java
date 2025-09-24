package com.example.chatbotpet.backend.domain.community.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;
import io.swagger.v3.oas.annotations.media.Schema;


@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(description = "방 참가 결과 응답 DTO")
public class JoinRoomResponse {
    @Schema(description = "참가 성공 여부", example = "true")
    private Boolean success;        // 참가 성공 여부
    @Schema(description = "응답 메시지", example = "방 참가가 완료되었습니다.")
    private String message;         // 성공/실패 메시지
    @Schema(description = "참가한 방 ID", example = "10")
    private Long roomIdx;          // 참가한 방 ID
    @Schema(description = "참가자 ID (선택)", example = "3")
    private Long participantId;    // 참가자 ID (선택사항)
    @Schema(description = "참가 시간")
    private LocalDateTime joinedAt;         // 참가 시간
    @Schema(description = "현재 게임 상태", example = "WAITING")
    private String gameStatus;              // 현재 게임 상태
    @Schema(description = "현재 참가자 수", example = "2")
    private Integer currentPlayers;         // 현재 참가자 수
    @Schema(description = "최대 참가자 수", example = "2")
    private Integer maxPlayers;             // 최대 참가자 수
    @Schema(description = "게임 시작 가능 여부", example = "false")
    private Boolean canStart;               // 게임 시작 가능 여부

    // 새로 추가할 필드들
    @Schema(description = "방 제목", example = "즐거운 토론방")
    private String roomTitle;

    @Schema(description = "커뮤니티 타입", example = "DEBATE")
    private String roomType;

    // 토론방 정보
    @Schema(description = "토론방 주제 제목 (토론방만)", example = "물복 VS 딱복")
    private String topicTitle;

    @Schema(description = "토론방 A 입장 (토론방만)", example = "물복")
    private String positionA;

    @Schema(description = "토론방 B 입장 (토론방만)", example = "딱복")
    private String positionB;

    @Schema(description = "호스트 선택 입장 (토론방만)", example = "A")
    private String hostPosition;

    // 소개팅방 정보
    @Schema(description = "소개팅 테마명 (소개팅방만)", example = "카페")
    private String meetingTheme;

    // 호스트(방장) 정보 - 즉시 렌더링용
    @Schema(description = "호스트 사용자 ID", example = "12")
    private Long hostUserId;

    @Schema(description = "호스트 닉네임", example = "방장닉")
    private String hostNickname;

    @Schema(description = "호스트 몬스터 ID", example = "7")
    private Long hostMonsterId;

    @Schema(description = "호스트 몬스터 이름", example = "뽀삐")
    private String hostMonsterName;

    @Schema(description = "호스트 몬스터 타입", example = "2")
    private Integer hostType;

    @Schema(description = "호스트 몬스터 레벨", example = "5")
    private Integer hostLevel;

    @Schema(description = "호스트 소개팅 페르소나 (소개팅방만)")
    private java.util.Map<String, Object> hostCharacterProfile;

}
