package com.example.chatbotpet.backend.domain.notification.controller;

import com.example.chatbotpet.backend.domain.notification.service.NotificationService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.util.List;

@Slf4j
@Controller
@RequiredArgsConstructor
public class NotificationSocketController {

    private final NotificationService notificationService;

    public static class MarkReadRequest {
        // 단일 값만 수신
        private Long notificationIdx;

        public Long getNotificationIdx() { return notificationIdx; }
        public void setNotificationIdx(Long notificationIdx) { this.notificationIdx = notificationIdx; }
    }
    
    @MessageMapping("/notification.read")
    public void markRead(@Payload MarkReadRequest req, Principal principal) {
        List<Long> targetIds = (req == null || req.getNotificationIdx() == null)
                ? java.util.Collections.emptyList()
                : java.util.List.of(req.getNotificationIdx());
        if (targetIds.isEmpty()) {
            log.warn("[NOTI] markRead invalid payload: {}", req);
            return;
        }
        Long userId = extractUserId(principal);
        if (userId == null) {
            log.warn("[NOTI] markRead unauthorized: principal={}", principal);
            return;
        }
        int updated = notificationService.markAsRead(userId, targetIds);
        log.info("[NOTI] markRead updated={} by userId={}", updated, userId);
    }

    private Long extractUserId(Principal principal) {
        if (principal == null) return null;
        try {
            String name = principal.getName();
            if (name != null) return Long.parseLong(name);
        } catch (Exception ignore) {}
        try {
            Authentication auth = SecurityContextHolder.getContext().getAuthentication();
            if (auth != null) {
                Object p = auth.getPrincipal();
                if (p instanceof Long l) return l;
                if (p instanceof String s) return Long.parseLong(s);
            }
        } catch (Exception ignore) {}
        return null;
    }
}
