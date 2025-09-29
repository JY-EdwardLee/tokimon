package com.example.chatbotpet.backend.domain.notification.event;

import com.example.chatbotpet.backend.domain.notification.entity.Notification;
import com.example.chatbotpet.backend.domain.notification.dto.NotificationMessage;
import com.example.chatbotpet.backend.domain.notification.dto.NotificationType;
import com.example.chatbotpet.backend.domain.notification.repository.NotificationRepository;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.messaging.MessageHeaders;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.messaging.simp.user.SimpUserRegistry;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.messaging.SessionSubscribeEvent;

import java.time.OffsetDateTime;
import java.util.List;

@Slf4j
@Component
@RequiredArgsConstructor
public class NotificationSubscribeListener {

    private final NotificationRepository notificationRepository;
    private final SimpMessagingTemplate messagingTemplate;
    private final ObjectMapper objectMapper;

    @EventListener
    public void onSubscribe(SessionSubscribeEvent event) {
        StompHeaderAccessor acc = MessageHeaderAccessor.getAccessor(event.getMessage(), StompHeaderAccessor.class);
        if (acc == null || acc.getCommand() != StompCommand.SUBSCRIBE) {
            return;
        }
        String dest = acc.getDestination();
        if (dest == null) return;

        // Only act on user notification queue
        if (!dest.startsWith("/queue/user/") || !dest.endsWith("/notification")) {
            return;
        }
        try {
            String rest = dest.substring("/queue/user/".length(), dest.length() - "/notification".length());
            if (rest.endsWith("/")) rest = rest.substring(0, rest.length() - 1);
            Long pathUserId = Long.valueOf(rest);

            // Load unread notifications and push
            List<Notification> unread = notificationRepository.findTop50ByUserIdAndReadOrderByCreatedAtAsc(pathUserId, false);
            if (unread.isEmpty()) return;

            for (Notification n : unread) {
                NotificationType type;
                try {
                    type = NotificationType.valueOf(n.getType());
                } catch (Exception e) {
                    log.warn("[NOTI] Unknown type in DB: {} (id={})", n.getType(), n.getId());
                    continue;
                }
                JsonNode payloadNode = null;
                try {
                    payloadNode = objectMapper.readTree(n.getPayload());
                } catch (Exception e) {
                    log.warn("[NOTI] Invalid payload JSON: id={} err={}", n.getId(), e.toString());
                    continue;
                }
                NotificationMessage<JsonNode> msg = NotificationMessage.<JsonNode>builder()
                        .notificationIdx(n.getId())
                        .type(type)
                        .userId(n.getUserId())
                        .timestamp(n.getCreatedAt() != null ? n.getCreatedAt().toString() : OffsetDateTime.now().toString())
                        .payload(payloadNode)
                        .build();
                messagingTemplate.convertAndSend(dest, msg);
            }
            log.info("[NOTI] Replayed {} unread notifications to {}", unread.size(), dest);
        } catch (Exception e) {
            log.warn("[NOTI] Failed to replay unread on subscribe: dest={} err={}", dest, e.toString());
        }
    }
}
