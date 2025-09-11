package com.example.chatbotpet.backend.domain.user.dto;

import lombok.Builder;
import java.time.LocalDateTime;

@Builder
public record SignupResponse(
        Long userId,
        String username,
        String nickname,
        String imageUrl,
        LocalDateTime createdAt,
        String accessToken,
        String refreshToken,
        LocalDateTime accessTokenExpiresAt,
        LocalDateTime refreshTokenExpiresAt,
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
