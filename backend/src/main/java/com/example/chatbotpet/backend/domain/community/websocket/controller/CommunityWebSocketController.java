package com.example.chatbotpet.backend.domain.community.websocket.controller;

import com.example.chatbotpet.backend.domain.community.websocket.service.CommunityWebSocketService;
import com.example.chatbotpet.backend.global.security.JwtTokenProvider;
import lombok.AllArgsConstructor;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.stereotype.Controller;

import java.util.Map;

/**
 * 커뮤니티 방 실시간 상태 관리 WebSocket 컨트롤러
 * - 방 입장/나가기, 준비상태 토글, 방 설정 변경 등 실시간 처리
 * - 게임 진행은 별도 GameWebSocketController에서 담당
 */
@Controller
@AllArgsConstructor
public class CommunityWebSocketController {

    private final CommunityWebSocketService communityWebSocketService;
    private final JwtTokenProvider jwtTokenProvider;

    /**
     * 준비 상태 토글 WebSocket 처리
     */
    @MessageMapping("/room/{roomId}/ready")
    @SendTo("/topic/room/{roomId}")
    public Object handleReadyToggle(@DestinationVariable Long roomId,
                                    @Payload Map<String, Object> message,
                                    SimpMessageHeaderAccessor headerAccessor) {

        //  WebSocket 연결 시 저장된 userId 추출
        Long userId = (Long) headerAccessor.getSessionAttributes().get("userId");

        // userId가 없으면 메시지에서 토큰 추출 (fallback)
        if (userId == null && message.containsKey("token")) {
            String token = (String) message.get("token");
            userId = jwtTokenProvider.getUserId(token);
        }

        if (userId == null) {
            throw new IllegalArgumentException("인증되지 않은 사용자입니다.");
        }

        return communityWebSocketService.processReadyToggle(roomId, userId, message);
    }

    /**
     * 🔥 참가자 정보 수정 WebSocket 처리
     */
    @MessageMapping("/room/{roomId}/participant/update")
    @SendTo("/topic/room/{roomId}")
    public Object handleParticipantUpdate(@DestinationVariable Long roomId,
                                          @Payload Map<String, Object> message,
                                          SimpMessageHeaderAccessor headerAccessor) {

        Long userId = (Long) headerAccessor.getSessionAttributes().get("userId");
        if (userId == null) {
            throw new IllegalArgumentException("인증되지 않은 사용자입니다.");
        }

        return communityWebSocketService.processParticipantUpdate(roomId, userId, message);
    }


}