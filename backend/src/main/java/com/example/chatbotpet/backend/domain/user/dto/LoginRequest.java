package com.example.chatbotpet.backend.domain.user.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

@Schema(description = "로그인 요청 DTO")
public record LoginRequest(

        @NotBlank(message = "username은 필수입니다")
        @Schema(description = "사용자 아이디", example = "dayea")
        String username,

        @NotBlank(message = "password는 필수입니다")
        @Schema(description = "비밀번호", example = "P@ssw0rd!")
        String password
) {}
