package com.example.chatbotpet.backend.global.security;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.Message;
import org.springframework.messaging.support.MessageBuilder;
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

        // 공통 디버그 로그 (모든 프레임)
        String sid = acc.getSessionId();                      // STOMP session id
        Object simpSid = acc.getMessageHeaders().get("simpSessionId");
        Object simpUser = acc.getUser();
        Object nativeHeaders = acc.getMessageHeaders().get("nativeHeaders");
        log.debug("[WS][{}] preSend: sessionId={}, simpSessionId={}, simpUser={}, nativeHeaders={}",
                cmd, sid, simpSid, simpUser, nativeHeaders);

        if (cmd == null) return message; // heartbeat 등

        if (cmd == StompCommand.CONNECT) {
            if (acc.getUser() != null) {
                log.info("[WS][CONNECT] already has user: {}", acc.getUser());
                return message;
            }

            String bearer = firstNonEmpty(
                    acc.getFirstNativeHeader("Authorization"),
                    acc.getFirstNativeHeader("authorization")
            );
            String tokenHeader = firstNonEmpty(
                    acc.getFirstNativeHeader("token"),
                    acc.getFirstNativeHeader("Token")
            );

            String token = null;
            if (bearer != null) token = normalizeBearer(bearer);
            if (token == null && tokenHeader != null) token = tokenHeader.trim();

            if (token == null) {
                log.warn("[WS][CONNECT] Missing token");
                throw new AccessDeniedException("Missing token for STOMP CONNECT");
            }
            log.info("[WS][CONNECT] Extracted token(len={}): ****", token.length());

            if (!jwtTokenProvider.validateAccessToken(token)) {
                log.warn("❌ [WS][CONNECT] invalid access token");
                throw new AccessDeniedException("Invalid access token");
            }

            Long userId = jwtTokenProvider.getUserId(token);

            var auth = new UsernamePasswordAuthenticationToken(
                    String.valueOf(userId), null, Collections.emptyList()
            );

            // 🔥 중요: setUser 후 leaveMutable 지정
            acc.setUser(auth);
            acc.setLeaveMutable(true);

            log.info("✅ [WS][CONNECT] setUser done: userId={}, acc.user={}", userId, acc.getUser());

            // 변경 헤더 반영
            return MessageBuilder.createMessage(message.getPayload(), acc.getMessageHeaders());
        }

        // CONNECT 이외 프레임에선 관찰 로그만
        log.debug("[WS][{}] current simpUser={}", cmd, acc.getUser());
        return message;
    }

    private static String firstNonEmpty(String... vals) {
        if (vals == null) return null;
        for (String v : vals) if (v != null && !v.isBlank()) return v.trim();
        return null;
    }
    private static String normalizeBearer(String header) {
        if (header == null) return null;
        String h = header.trim();
        if (h.regionMatches(true, 0, "Bearer ", 0, 7)) return h.substring(7).trim();
        return null;
    }
}
