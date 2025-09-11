package com.example.chatbotpet.backend.domain.community.dto.request;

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
public class DateRoomDetailsRequest {

    @NotNull(message = "소개팅 테마는 필수입니다")
    private Long meetingThemeIdx;

    @Valid
    @NotNull(message = "호스트 캐릭터 프로필은 필수입니다")
    private CharacterProfileRequest hostCharacterProfile;

}
