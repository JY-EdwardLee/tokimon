package com.example.chatbotpet.backend.domain.community.dto.request;
import io.swagger.v3.oas.annotations.media.Schema;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

// 소개팅 방 추가정보
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(description = "소개팅방 추가 정보 DTO")
public class DateRoomDetailsRequest {

    @Schema(description = "소개팅 테마 인덱스", example = "3")
    @NotNull(message = "소개팅 테마는 필수입니다")
    private Long meetingThemeIdx;

    @Schema(description = "호스트 캐릭터 프로필 정보")
    @Valid
    @NotNull(message = "호스트 캐릭터 프로필은 필수입니다")
    private CharacterProfileRequest hostCharacterProfile;

}
