package com.example.chatbotpet.backend.domain.community.dto.response;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import io.swagger.v3.oas.annotations.media.Schema;

/**
 * 방 생성 성공 시 반환할 응답 DTO
 * 생성된 방의 기본 정보를 담음
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(description = "방 생성 응답 DTO")
public class CreateRoomResponse {
    @Schema(description = "생성된 방 ID", example = "10")
    private Long roomIdx;       // 생성된 방 ID

    @Schema(description = "방 타입(DEBATE, DATE, GOSSIP)", example = "DEBATE")
    private String roomType;    // "DEBATE", "DATE", "GOSSIP"

    @Schema(description = "응답 메시지", example = "방이 성공적으로 생성되었습니다.")
    private String message;     // 성공 메시지

    // 공동 필드 추가
    @Schema(description = "방 제목", example = "즐거운 토론방")
    private String roomTitle;

    // 타입별 추가 정보
    @Schema(description = "토론방인 경우 debateRoomIdx", example = "25")
    private Long debateRoomIdx;  // 토론방인 경우 추가
    @Schema(description = "소개팅방인 경우 meetingRoomIdx", example = "44")
    private Long meetingRoomIdx; // 소개팅방인 경우 추가

    // 토론 정보 추가
    @Schema(description = "토론방 주제 제목 (토론방만)", example = "물복 VS 딱복")
    private String topicTitle;

    @Schema(description = "토론방 A 입장 (토론방만)", example = "물복")
    private String positionA;

    @Schema(description = "토론방 B 입장 (토론방만)", example = "딱복")
    private String positionB;

    @Schema(description = "호스트 선택 입장 (토론방만)", example = "A")
    private String hostPosition;

    //  소개팅방 테마 정보 추가
    @Schema(description = "소개팅 테마명 (소개팅방만)", example = "카페")
    private String meetingTheme;
}
