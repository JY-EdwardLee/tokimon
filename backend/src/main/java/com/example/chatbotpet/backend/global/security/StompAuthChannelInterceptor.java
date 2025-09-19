package com.example.chatbotpet.backend.global.security;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.*;
import org.springframework.messaging.simp.stomp.*;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.Collections;

/**
 * STOMP CONNECT 프레임에서 Authorization: Bearer <JWT> 를 읽어
 * 이 WebSocket 세션의 사용자(Principal)를 심는 인터셉터
 */

// try-catch 문 추가 - 선호
@Component
@RequiredArgsConstructor
@Slf4j
public class StompAuthChannelInterceptor implements ChannelInterceptor {

    private final JwtTokenProvider jwtTokenProvider;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor acc = StompHeaderAccessor.wrap(message);

        if (StompCommand.CONNECT.equals(acc.getCommand())) {

            try {
                String bearer = acc.getFirstNativeHeader("Authorization");
                log.info("🔐 WebSocket Authorization header: {}", bearer);  // 🔥 로그 추가

                if (bearer == null || !bearer.startsWith("Bearer ")) {
                    log.warn("❌ Missing or invalid Authorization header");
                    throw new AccessDeniedException("Missing Authorization in STOMP CONNECT");
                }

                String token = bearer.substring(7);

                // 🔥 JWT 검증 (try-catch 추가)
                Long userId;
                try {
                    userId = jwtTokenProvider.getUserId(token);  // 메서드명 수정
                } catch (Exception e) {
                    log.error("❌ JWT validation failed: {}", e.getMessage());
                    throw new AccessDeniedException("Invalid JWT token");
                }

                var auth = new UsernamePasswordAuthenticationToken(
                        userId, null, Collections.emptyList());
                acc.setUser(auth);

                log.info("✅ WebSocket authentication success for user: {}", userId);

            } catch (Exception e) {
                log.error("❌ WebSocket authentication failed: {}", e.getMessage());
                throw e;
            }
        }
        return message;
    }
}
