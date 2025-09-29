package com.example.chatbotpet.backend.domain.user.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.*;

@Getter @Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@Schema(description = "닉네임(nickname) 중복 확인 응답 DTO")
public class NicknameCheckResponse {

    @Schema(description = "요청한 닉네임", example = "다예")
    private String nickname;

    @Schema(description = "사용 가능 여부 (true=사용 가능, false=이미 존재)", example = "true")
    private boolean available;
}
