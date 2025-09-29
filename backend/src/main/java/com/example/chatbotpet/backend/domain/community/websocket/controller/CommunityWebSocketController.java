package com.example.chatbotpet.backend.domain.community.websocket.controller;

import com.example.chatbotpet.backend.domain.community.repository.RoomDebateRepository;
import com.example.chatbotpet.backend.domain.community.repository.RoomMeetingRepository;
import com.example.chatbotpet.backend.domain.community.websocket.service.CommunityWebSocketService;
import com.example.chatbotpet.backend.global.security.JwtTokenProvider;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.messaging.simp.SimpMessageHeaderAccessor;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.util.Map;

/**
 * 커뮤니티 방 실시간 상태 관리 WebSocket 컨트롤러
 * - 방 입장/나가기, 준비상태 토글, 방 설정 변경 등 실시간 처리
 * - 게임 진행은 별도 GameWebSocketController에서 담당
 */
@Controller
@Slf4j
@AllArgsConstructor
public class CommunityWebSocketController {

    private final CommunityWebSocketService communityWebSocketService;
    private final RoomDebateRepository roomDebateRepository; // 추가
    private final RoomMeetingRepository roomMeetingRepository;

    // ✅ 준비 상태 토글
    @MessageMapping("/room/{roomId}/ready")
    @SendTo("/topic/room/{roomId}")
    public Object handleReadyToggle(@DestinationVariable Long roomId, Principal principal) {
        Long userId = getUserIdFromPrincipal(principal);
        return communityWebSocketService.processReadyToggle(roomId, userId);
    }

    // ✅ 게임 시작
    @MessageMapping("/room/{roomId}/start")
    @SendTo("/topic/room/{roomId}")
    public Object handleGameStart(@DestinationVariable Long roomId, Principal principal) {
        Long userId = getUserIdFromPrincipal(principal);
        return communityWebSocketService.processGameStart(roomId, userId);
    }

    // ✅ 방 설정 수정
    @MessageMapping("/room/{roomId}/settings/update")
    @SendTo("/topic/room/{roomId}")
    public Object handleRoomSettingsUpdate(@DestinationVariable Long roomId,
                                           @Payload Map<String, Object> updateData,
                                           Principal principal) {
        Long userId = getUserIdFromPrincipal(principal);
        return communityWebSocketService.processRoomSettingsUpdate(roomId, userId, updateData);
    }

    // ✅ 참가자 정보 수정
    @MessageMapping("/room/{roomId}/participant/update")
    @SendTo("/topic/room/{roomId}")
    public Object handleParticipantUpdate(@DestinationVariable Long roomId,
                                          @Payload Map<String, Object> updateData,
                                          Principal principal) {
        Long userId = getUserIdFromPrincipal(principal);
        log.info("참가자 정보 수정 요청 - 방: {}, 사용자: {}, 데이터: {}",
                roomId, userId, updateData);
        return communityWebSocketService.processParticipantUpdate(roomId, userId, updateData);
    }

    // 🔥 방 나가기 (새로 추가)
    @MessageMapping("/room/{roomId}/leave")
    @SendTo("/topic/room/{roomId}")
    public Object handleRoomLeave(@DestinationVariable Long roomId, Principal principal) {
        Long userId = getUserIdFromPrincipal(principal);
        return communityWebSocketService.processRoomLeave(roomId, userId);
    }

    // 🔥 방 삭제 (새로 추가)
    @MessageMapping("/room/{roomId}/delete")
    @SendTo("/topic/room/{roomId}")
    public Object handleRoomDelete(@DestinationVariable Long roomId, Principal principal) {
        Long userId = getUserIdFromPrincipal(principal);
        return communityWebSocketService.processRoomDelete(roomId, userId);
    }

//    private Long getUserIdFromPrincipal(Principal principal) {
//        if (principal instanceof Authentication auth) {
//            Object principalObj = auth.getPrincipal();
//            if (principalObj instanceof Long) {
//                return (Long) principalObj;
//            }
//        }
//        throw new IllegalArgumentException("인증되지 않은 사용자입니다.");
//    }

    private Long getUserIdFromPrincipal(Principal principal) {
        log.info("Principal :{} (class={})", principal, principal != null ? principal.getClass().getName() : "null");
        if (principal == null) return null;
        try {
            // UsernamePasswordAuthenticationToken.getName()은 principal의 문자열 표현을 반환
            String name = principal.getName();
            log.info("getName 이름 :{}", name);
            if (name == null) return null;
            return Long.parseLong(name);
        } catch (Exception e) {
            // 혹시 principal이 Long인 경우 등 다양한 케이스 대비
            try {
                Object raw = (principal instanceof org.springframework.security.core.Authentication)
                        ? ((org.springframework.security.core.Authentication) principal).getPrincipal()
                        : null;
                if (raw instanceof Long) return (Long) raw;
                if (raw instanceof String) return Long.parseLong((String) raw);
            } catch (Exception ignore) {}
            log.warn("⚠️ principal에서 userId 변환 실패: principal={}", principal, e);

            return null;
        }
    }

}