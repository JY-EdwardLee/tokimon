package com.example.chatbotpet.backend.domain.game.controller;
import com.example.chatbotpet.backend.domain.game.service.DebateGameService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.SendTo;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.util.Map;

/**
 * 게임 전용 WebSocket 컨트롤러
 */
@Controller
@RequiredArgsConstructor
@Slf4j
public class GameWebSocketController {

    private final DebateGameService debateGameService;

    private Long getUserIdFromPrincipal(Principal principal) {
        return Long.parseLong(principal.getName());
    }

    /**
     * 토론 게임 강제 종료 (관리자/방장용)
     */
    @MessageMapping("/game/debate/{roomId}/stop")
    @SendTo("/topic/game/debate/{roomId}")
    public Object handleDebateStop(@DestinationVariable Long roomId, Principal principal) {
        Long userId = getUserIdFromPrincipal(principal);
        log.info("🛑 토론 게임 강제 종료 요청 - 방 ID: {}, 사용자: {}", roomId, userId);

        // 강제 종료 로직 (필요 시 구현)
        return Map.of(
                "type", "DEBATE_STOPPED",
                "message", "게임이 강제 종료되었습니다.",
                "roomId", roomId
        );
    }
}
