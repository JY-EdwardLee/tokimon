package com.example.chatbotpet.backend.common.websocket.service;
// 전역 알림 서비스

import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;

/**
 * 전역 WebSocket 알림 서비스
 * - 모든 도메인에서 공통으로 사용
 * - 방별 브로드캐스트, 개인 알림 등 담당
 */

//@Service
public class GlobalWebSocketService {
    private final SimpMessagingTemplate messagingTemplate;

    public GlobalWebSocketService(SimpMessagingTemplate messagingTemplate) {
        this.messagingTemplate = messagingTemplate;
    }

    /**
     * 특정 방 전체에게 메시지 브로드캐스트
     * @param roomId 방 ID
     * @param message 전송할 메시지 객체
     */
    public void broadcastToRoom(Long roomId, Object message) {
        String destination = "/topic/room/" + roomId;
        messagingTemplate.convertAndSend(destination, message);
    }

    /**
     * 특정 방의 게임 진행 채널로 메시지 전송
     * @param roomId 방 ID
     * @param gameMessage 게임 메시지
     */
    public void broadcastGameEvent(Long roomId, Object gameMessage) {
        String destination = "/topic/room/" + roomId + "/game";
        messagingTemplate.convertAndSend(destination, gameMessage);
    }

    /**
     * 개인에게 직접 메시지 전송 (친구 요청, 개인 알림 등)
     * @param userId 사용자 ID
     * @param notification 알림 메시지
     */
    public void sendPersonalNotification(Long userId, Object notification) {
        String destination = "/queue/user/" + userId;
        messagingTemplate.convertAndSend(destination, notification);
    }

    /**
     * 전체 사용자에게 공지사항 브로드캐스트
     * @param announcement 공지사항
     */
    public void broadcastGlobalAnnouncement(Object announcement) {
        messagingTemplate.convertAndSend("/topic/global", announcement);
    }


}
