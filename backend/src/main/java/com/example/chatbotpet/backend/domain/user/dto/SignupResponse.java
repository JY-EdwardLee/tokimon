package com.example.chatbotpet.backend.domain.user.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import lombok.Builder;

import java.time.LocalDateTime;

@Builder
@Schema(description = "회원가입 응답 DTO")
public record SignupResponse(

        @Schema(description = "사용자 고유 ID", example = "101")
        Long userId,

        @Schema(description = "로그인 아이디", example = "dayea123")
        String username,

        @Schema(description = "닉네임", example = "다예")
        String nickname,

        @Schema(description = "프로필 이미지 URL (Presigned)",
                example = "https://a401bucket.s3.ap-northeast-2.amazonaws.com/tokimon/profile/abcd-1234.png?X-Amz-Signature=...")
        String imageUrl,

        @Schema(description = "계정 생성 시각", example = "2025-09-12T14:00:00")
        LocalDateTime createdAt,

        @Schema(description = "액세스 토큰",
                example = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkYXllYSIsInR5cCI6ImFjY2VzcyIsImlhdCI6MTY5NDUyMzAwMCwiZXhwIjoxNjk0NTI2NjAwfQ...")
        String accessToken,

        @Schema(description = "리프레시 토큰",
                example = "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJkYXllYSIsInR5cCI6InJlZnJlc2giLCJpYXQiOjE2OTQ1MjMwMDAsImV4cCI6MTY5NDUyMzAwMH0...")
        String refreshToken,

        @Schema(description = "액세스 토큰 만료 시각", example = "2025-09-12T14:30:00")
        LocalDateTime accessTokenExpiresAt,

        @Schema(description = "리프레시 토큰 만료 시각", example = "2025-09-26T14:00:00")
        LocalDateTime refreshTokenExpiresAt,

        @Schema(description = "토큰 타입", example = "Bearer")
        String tokenType
) {
    public static SignupResponse of(
            Long userId,
            String username,
            String nickname,
            String imageUrl,
            LocalDateTime createdAt,
            String accessToken,
            String refreshToken,
            LocalDateTime accessTokenExpiresAt,
            LocalDateTime refreshTokenExpiresAt
    ) {
        return SignupResponse.builder()
                .userId(userId)
                .username(username)
                .nickname(nickname)
                .imageUrl(imageUrl)
                .createdAt(createdAt)
                .accessToken(accessToken)
                .refreshToken(refreshToken)
                .accessTokenExpiresAt(accessTokenExpiresAt)
                .refreshTokenExpiresAt(refreshTokenExpiresAt)
                .tokenType("Bearer")
                .build();
    }

    // ✅ 바디에서 refreshToken 제거할 때 사용
    public SignupResponse withoutRefresh() {
        return new SignupResponse(
                userId, username, nickname, imageUrl, createdAt,
                accessToken, null,                 // ← refreshToken만 null
                accessTokenExpiresAt, refreshTokenExpiresAt,
                tokenType
        );
    }
}
