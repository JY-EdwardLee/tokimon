package com.example.chatbotpet.backend.global.security;

import lombok.RequiredArgsConstructor;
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
@Component
@RequiredArgsConstructor
public class StompAuthChannelInterceptor implements ChannelInterceptor {

    private final JwtTokenProvider jwtTokenProvider;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor acc = StompHeaderAccessor.wrap(message);

        if (StompCommand.CONNECT.equals(acc.getCommand())) {
            String bearer = acc.getFirstNativeHeader("Authorization"); // STOMP 헤더에서 읽음
            if (bearer == null || !bearer.startsWith("Bearer ")) {
                throw new AccessDeniedException("Missing Authorization in STOMP CONNECT");
            }
            String token = bearer.substring(7);

            // JWT 검증 + 사용자 식별자 추출
            Long userId = jwtTokenProvider.getUserId(token);

            // 이 세션의 주인을 심기 (Principal)
            var auth = new UsernamePasswordAuthenticationToken(
                    userId,                       // principal: 이후 컨트롤러에서 바로 꺼낼 값
                    null,                         // credentials
                    Collections.emptyList()       // 권한 필요하면 넣기
            );
//          // 이 세션의 주인 설정
            acc.setUser(auth);
        }
        return message;
    }
}
