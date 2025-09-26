package com.example.chatbotpet.backend.global.security;

import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.*;
import org.springframework.messaging.simp.stomp.*;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

@Component
@Slf4j // 로그 확인용
@RequiredArgsConstructor
public class SubscribeGuardInterceptor implements ChannelInterceptor {

    // 🔥 커뮤니티 방 참가자 확인을 위해 추가
    private final RedisGameSessionService redisGameSessionService;


    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        var acc = StompHeaderAccessor.wrap(message);
        if (StompCommand.SUBSCRIBE.equals(acc.getCommand())) {
            Authentication auth = (Authentication) acc.getUser();
            String dest = acc.getDestination(); // /queue/chat/self/user/{id}
            if (auth != null && dest != null) {
                Long userId = null;
                try {
                    Object p = auth.getPrincipal();
                    if (p instanceof Long l) {
                        userId = l;
                    } else if (p instanceof String s) {
                        userId = Long.valueOf(s);
                    } else {
                        // fallback to name
                        userId = Long.valueOf(auth.getName());
                    }
                } catch (Exception e) {
                    log.warn("[SUB GUARD] Failed to parse userId from principal: class={} value={} name={}", 
                            auth.getPrincipal() != null ? auth.getPrincipal().getClass().getName() : "null",
                            auth.getPrincipal(), auth.getName());
                    throw new AccessDeniedException("Invalid authentication principal");
                }

                // === dayae 코드 (그대로 유지) ===
                if (dest.startsWith("/queue/chat/self/user/")) {
                    Long pathId = Long.valueOf(dest.substring("/queue/chat/self/user/".length()));
                    if (!userId.equals(pathId)) {
                        throw new AccessDeniedException("Not your personal queue");
                    }
                }

                if (dest.startsWith("/queue/chat/friend/")) {
                    // 친구 챗봇 구독은 세션을 생성한 사용자 본인만 시도하므로 별도 검증 없이 통과시킵니다.
                    return message;
                }


                // === 커뮤니티 방 권한 체크 (새로 추가) ===
                if (dest.startsWith("/topic/room/")) {
                    try {
                        Long roomId = Long.valueOf(dest.substring("/topic/room/".length()));

                        // 방 참가자인지 확인
                        boolean isParticipant = redisGameSessionService.isParticipant(roomId, userId);
                        if (!isParticipant) {
                            log.warn("❌ 사용자 {}가 참가하지 않은 방 {} 구독 시도", userId, roomId);
                            throw new AccessDeniedException("You are not a participant of this room");
                        }

                        log.info("✅ 사용자 {}가 방 {} 구독 허용", userId, roomId);

                    } catch (NumberFormatException e) {
                        log.warn("❌ 잘못된 방 ID 형식: {}", dest);
                        throw new AccessDeniedException("Invalid room ID format");
                    }
                }

                // === 개인 알림 큐 권한 체크 (새로 추가) ===
                if (dest.startsWith("/queue/user/")) {
                    try {
                        String rest = dest.substring("/queue/user/".length()); // e.g. "123" or "123/notification"
                        if (rest.endsWith("/notification")) {
                            rest = rest.substring(0, rest.length() - "/notification".length());
                            if (rest.endsWith("/")) rest = rest.substring(0, rest.length() - 1);
                        }
                        Long pathUserId = Long.valueOf(rest);
                        if (!userId.equals(pathUserId)) {
                            log.warn("❌ 사용자 {}가 다른 사용자 {} 개인 큐 구독 시도", userId, pathUserId);
                            throw new AccessDeniedException("Not your personal notification queue");
                        }
                    } catch (Exception e) {
                        log.warn("❌ 잘못된 사용자 큐 경로: {}", dest);
                        throw new AccessDeniedException("Invalid user notification path");
                    }
                }
            }
        }
        return message;
    }
}
