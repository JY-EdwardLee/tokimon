package com.example.chatbotpet.backend.global.security;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.Collections;

@Component
@RequiredArgsConstructor
@Slf4j
public class StompAuthChannelInterceptor implements ChannelInterceptor {

    private final JwtTokenProvider jwtTokenProvider;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor acc = StompHeaderAccessor.wrap(message);
        StompCommand cmd = acc.getCommand();
        if (cmd == null) {
            // heartbeat 등 메타 프레임
            return message;
        }

        // CONNECT, SUBSCRIBE, SEND 모두에서 인증 보강
        if (cmd == StompCommand.CONNECT || cmd == StompCommand.SUBSCRIBE || cmd == StompCommand.SEND) {

            // 이미 사용자 세팅되어 있으면 재인증 불필요
            if (acc.getUser() != null) {
                return message;
            }

            // 1) 토큰 소스 우선순위: Authorization 헤더 -> token 헤더 -> 핸드쉐이크 세션 속성(jwt_token)
            String bearer = firstNonEmpty(
                    acc.getFirstNativeHeader("Authorization"),
                    acc.getFirstNativeHeader("authorization")
            );
            String tokenHeader = firstNonEmpty(
                    acc.getFirstNativeHeader("token"),
                    acc.getFirstNativeHeader("Token")
            );
            log.debug("[WS][{}] Authorization header: {} · token header: {}", cmd, bearer, tokenHeader);

            String token = null;
            if (bearer != null) {
                token = normalizeBearer(bearer);
            }
            if (token == null && tokenHeader != null) {
                token = tokenHeader.trim();
            }
            if (token == null && acc.getSessionAttributes() != null) {
                Object attrToken = acc.getSessionAttributes().get("jwt_token");
                if (attrToken instanceof String s && !s.isBlank()) {
                    token = s.trim();
                    log.info("[WS][{}] Using token from handshake attributes", cmd);
                }
            }

            if (token == null) {
                // CONNECT는 바로 차단, SUB/SEND는 컨트롤러에서 principal null로 처리 가능
                if (cmd == StompCommand.CONNECT) {
                    throw new AccessDeniedException("Missing token for STOMP CONNECT");
                }
                return message;
            }
            log.info("[WS][{}] Extracted token(len={}): ****", cmd, token.length());

            try {
                // 1. access 토큰인지, 유효한지 검증
                if (!jwtTokenProvider.validateAccessToken(token)) {
                    log.warn("❌ [WS][{}] validateAccessToken=false (typ!=access, 만료, 시그니처 불일치 등)", cmd);
                    if (cmd == StompCommand.CONNECT) {
                        throw new AccessDeniedException("Invalid access token");
                    }
                    return message;
                }

                // 2. 검증된 토큰에서 userId 추출
                Long userId = jwtTokenProvider.getUserId(token);

                // 3. principal 설정
                var auth = new UsernamePasswordAuthenticationToken(
                        String.valueOf(userId),
                        null,
                        Collections.emptyList()
                );
                acc.setUser(auth);
                log.info("✅ [WS][{}] authenticated userId={}", cmd, userId);

            } catch (Exception e) {
                log.warn("❌ [WS][{}] JWT validation failed: {}", cmd, e.getMessage());
                if (cmd == StompCommand.CONNECT) {
                    throw new AccessDeniedException("Invalid JWT token");
                }
                // SUB/SEND는 컨트롤러에서 principal null 처리되도록 통과
            }
        }

        return message;
    }

    private static String firstNonEmpty(String... vals) {
        if (vals == null) return null;
        for (String v : vals) {
            if (v != null && !v.isBlank()) return v.trim();
        }
        return null;
    }

    private static String normalizeBearer(String header) {
        if (header == null) return null;
        String h = header.trim();
        // 대소문자/공백 방어
        if (h.regionMatches(true, 0, "Bearer ", 0, 7)) {
            return h.substring(7).trim();
        }
        return null;
    }
}