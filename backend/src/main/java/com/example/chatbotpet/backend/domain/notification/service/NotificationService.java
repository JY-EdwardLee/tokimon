package com.example.chatbotpet.backend.domain.notification.service;

import com.example.chatbotpet.backend.domain.notification.dto.*;
import com.example.chatbotpet.backend.domain.notification.entity.Notification;
import com.example.chatbotpet.backend.domain.notification.repository.NotificationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

import java.time.OffsetDateTime;
import com.fasterxml.jackson.databind.ObjectMapper;

@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationService {

    private final SimpMessagingTemplate messagingTemplate;
    private final NotificationRepository notificationRepository;
    private final ObjectMapper objectMapper;

    private String userDestination(Long userId) {
        return "/queue/user/" + userId + "/notification";
    }

    private Notification persistNotification(Long userId, NotificationType type, Object payloadDto) {
        try {
            String json = objectMapper.writeValueAsString(payloadDto);
            Notification n = Notification.builder()
                    .userId(userId)
                    .type(type.name())
                    .payload(json)
                    .read(false)
                    .build();
            return notificationRepository.save(n);
        } catch (Exception e) {
            log.warn("[NOTI] DB 저장 실패: type={} userId={} err={}", type, userId, e.toString());
            return null;
        }
    }

    // 친구 요청 수신: 수신자(toUserId)의 유저 큐로 전송
    public void notifyFriendRequestReceived(Long toUserId, Long fromUserId, String fromNickname) {
        var payload = FriendRequestReceivedPayload.builder()
                .fromUserId(fromUserId)
                .fromNickname(fromNickname)
                .build();
        var msg = NotificationMessage.<FriendRequestReceivedPayload>builder()
                .type(NotificationType.FRIEND_REQUEST_RECEIVED)
                .userId(toUserId)
                .timestamp(OffsetDateTime.now().toString())
                .payload(payload)
                .build();
        // DB 저장 및 메시지에 PK 포함
        Notification saved = persistNotification(toUserId, NotificationType.FRIEND_REQUEST_RECEIVED, payload);
        if (saved != null) {
            msg.setNotificationIdx(saved.getId());
        }
        String dest = userDestination(toUserId);
        messagingTemplate.convertAndSend(dest, msg);
        log.info("[NOTI] FRIEND_REQUEST_RECEIVED -> {} (fromUserId={}, fromNickname={})", dest, fromUserId, fromNickname);
    }

    // 친구 요청 수락/거절: 요청 보낸 사람(fromUserId)의 유저 큐로 전송
    public void notifyFriendRequestDecision(Long fromUserId, Long toUserId, String toNickname, boolean accepted) {
        var payload = FriendRequestDecisionPayload.builder()
                .toUserId(toUserId)
                .toNickname(toNickname)
                .build();
        var type = accepted ? NotificationType.FRIEND_REQUEST_ACCEPTED : NotificationType.FRIEND_REQUEST_REJECTED;
        var msg = NotificationMessage.<FriendRequestDecisionPayload>builder()
                .type(type)
                .userId(fromUserId)
                .timestamp(OffsetDateTime.now().toString())
                .payload(payload)
                .build();
        // DB 저장 및 메시지에 PK 포함
        Notification saved = persistNotification(fromUserId, type, payload);
        if (saved != null) {
            msg.setNotificationIdx(saved.getId());
        }
        String dest = userDestination(fromUserId);
        messagingTemplate.convertAndSend(dest, msg);
        log.info("[NOTI] {} -> {} (toUserId={}, toNickname={})", type, dest, toUserId, toNickname);
    }

    // 몬스터 진화: 소유자(ownerUserId)의 유저 큐로 전송
    public void notifyMonsterEvolved(Long ownerUserId, Long monsterId, Integer type, Integer level, String monsterName) {
        var payload = MonsterEvolvedPayload.builder()
                .monsterId(monsterId)
                .type(type)
                .level(level)
                .monsterName(monsterName)
                .build();
        var msg = NotificationMessage.<MonsterEvolvedPayload>builder()
                .type(NotificationType.MONSTER_EVOLVED)
                .userId(ownerUserId)
                .timestamp(OffsetDateTime.now().toString())
                .payload(payload)
                .build();
        // DB 저장 및 메시지에 PK 포함
        Notification saved = persistNotification(ownerUserId, NotificationType.MONSTER_EVOLVED, payload);
        if (saved != null) {
            msg.setNotificationIdx(saved.getId());
        }
        String dest = userDestination(ownerUserId);
        messagingTemplate.convertAndSend(dest, msg);
        log.info("[NOTI] MONSTER_EVOLVED -> {} (monsterId={}, type={}, level={})", dest, monsterId, type, level);
    }

    // 읽음 처리: 내 알림들 중 지정한 id들을 읽음으로 표시
    public int markAsRead(Long userId, java.util.List<Long> ids) {
        if (ids == null || ids.isEmpty()) return 0;
        var list = notificationRepository.findAllById(ids);
        int cnt = 0;
        for (var n : list) {
            if (n.getUserId() != null && n.getUserId().equals(userId) && !n.isRead()) {
                n.setRead(true);
                cnt++;
            }
        }
        if (cnt > 0) notificationRepository.saveAll(list);
        return cnt;
    }
}
