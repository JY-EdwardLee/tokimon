package com.example.chatbotpet.backend.domain.user.dto;

public record TokenPair(
        String accessToken,
        String refreshToken
) {}
