package com.example.chatbotpet.backend.domain.user.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter @Setter
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "닉네임 중복 확인 요청 DTO")
public class NicknameCheckRequest {

    @NotBlank(message = "닉네임은 필수입니다.")
    @Size(min = 2, max = 10, message = "닉네임은 2~10자여야 합니다.")
    @Pattern(regexp = "^[A-Za-z0-9가-힣]+$", message = "닉네임은 영문/숫자/한글만 허용합니다.")
    @Schema(description = "닉네임 (2~10자, 영문/숫자/한글만 허용)", example = "다예")
    private String nickname;
}
