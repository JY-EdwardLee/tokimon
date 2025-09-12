// com.example.chatbotpet.backend.domain.user.dto.TokenPair
package com.example.chatbotpet.backend.domain.user.dto;

import java.time.LocalDateTime;

public record TokenPair(
        String tokenType,                    // "Bearer"
        String accessToken,
        LocalDateTime accessTokenExpiresAt,
        String refreshToken,
        LocalDateTime refreshTokenExpiresAt
) {
    public static TokenPair of(
            String accessToken,
            LocalDateTime accessExp,
            String refreshToken,
            LocalDateTime refreshExp
    ) {
        return new TokenPair("Bearer", accessToken, accessExp, refreshToken, refreshExp);
    }
}
