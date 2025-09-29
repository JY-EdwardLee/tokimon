package com.example.chatbotpet.backend.domain.community.dto.request;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(description = "방장용 방 정보 수정 요청 DTO")
public class RoomUpdateRequest {

    @Schema(description = "출전 몬스터 인덱스", example = "2")
//    @NotNull
    private Long hostMonstersIdx;

    @Schema(description = "채팅방 제목", example = "토론방 오픈!")
//    @NotBlank
    private String roomTitle;

    @Schema(description = "채팅방 설명", example = "자유로운 토론 환영합니다")
    private String roomDetail;

    @Schema(description = "비밀방 여부", example = "false")
    private Boolean isPrivate;

    @Schema(description = "비밀번호", example = "1234")
    private String password;

    // 토론방 전용
    @Schema(description = "토론방 방식 (MONSTER_FREE, USER_CHOICE)", example = "MONSTER_FREE")
    private String debateMode;

    @Schema(description = "주제 선택 방식 (DIRECT, RANDOM)", example = "DIRECT")
    private String topicSelectionType;

    @Schema(description = "주제 인덱스", example = "14")
    private Long debateTopicIdx;

    @Schema(description = "호스트 입장 위치 (A, B)", example = "A")
    private String hostPosition;

    // 소개팅방 전용
    @Schema(description = "소개팅 테마 인덱스", example = "3")
    private Long meetingThemeIdx;

    @Schema(description = "몬스터 페르소나 (소개팅)")
    private CharacterProfileRequest hostCharacterProfile;
}
