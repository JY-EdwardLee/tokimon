package com.example.chatbotpet.backend.domain.user.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.*;

@Getter @Setter
@NoArgsConstructor
@AllArgsConstructor
@Schema(description = "아이디(username) 중복 확인 요청 DTO")
public class UsernameCheckRequest {

    @NotBlank(message = "아이디는 필수입니다.")
    @Size(min = 6, max = 15, message = "아이디는 6~15자여야 합니다.")
    @Pattern(regexp = "^[A-Za-z0-9._-]+$", message = "아이디는 영문/숫자/._-만 허용합니다.")
    @Schema(description = "아이디 (6~15자, 영문/숫자/._-만 허용)", example = "dayea123")
    private String username;
}