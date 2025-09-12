package com.example.chatbotpet.backend.domain.user.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;

@Schema(description = "로그인 요청 DTO")
public record LoginRequest(

        @Schema(description = "사용자 아이디", example = "dayea")
        @NotBlank
        String username,

        @Schema(description = "비밀번호", example = "P@ssw0rd!")
        @NotBlank
        String password
) {}
