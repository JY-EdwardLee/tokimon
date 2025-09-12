package com.example.chatbotpet.backend.domain.user.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonFormat;
import io.swagger.v3.oas.annotations.media.Schema;
import jakarta.validation.constraints.*;

import java.time.LocalDate;

@JsonIgnoreProperties(ignoreUnknown = true)
@Schema(description = "회원가입 요청 DTO")
public record SignupRequest(

        @Schema(description = "아이디 (6~15자, 영문/숫자/._-만 허용)", example = "dayea123")
        @NotBlank
        @Size(min = 6, max = 15, message = "아이디는 6~15자여야 합니다.")
        @Pattern(regexp = "^[A-Za-z0-9._-]+$", message = "아이디는 영문/숫자/._-만 허용합니다.")
        String username,

        @Schema(description = "비밀번호 (8~20자)", example = "P@ssw0rd!")
        @NotBlank
        @Size(min = 8, max = 20, message = "비밀번호는 8~20자여야 합니다.")
        String password,

        @Schema(description = "닉네임 (2~10자, 영문/숫자/한글만 허용)", example = "다예")
        @NotBlank
        @Size(min = 2, max = 10, message = "닉네임은 2~10자여야 합니다.")
        @Pattern(regexp = "^[A-Za-z0-9가-힣]+$", message = "닉네임은 영문/숫자/한글만 허용합니다.")
        String nickname,

        @Schema(description = "생년월일 (yyyy-MM-dd, 과거 날짜만 허용)", example = "2000-01-01", type = "string", format = "date")
        @NotNull
        @Past(message = "생년월일은 과거 날짜여야 합니다.")
        @JsonFormat(pattern = "yyyy-MM-dd")
        LocalDate birth,

        @Schema(description = "성별 (0=남성, 1=여성)", example = "1")
        @NotNull
        @Min(0) @Max(1)
        Integer gender

) {}
