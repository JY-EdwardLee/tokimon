package com.example.chatbotpet.backend.domain.game.debate.controller;

import com.example.chatbotpet.backend.domain.game.debate.DebateGameService;
import com.example.chatbotpet.backend.domain.game.debate.DebateStartRequest;
import com.example.chatbotpet.backend.global.security.JwtTokenProvider;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.stereotype.Controller;

/**
 * 토론 게임 WebSocket 컨트롤러
 */
@Slf4j
@Controller
@RequiredArgsConstructor
public class DebateGameWebSocketController {

    private final DebateGameService debateGameService;
    private final JwtTokenProvider jwtTokenProvider;

    /**
     * 토론 게임 시작 (방장만 가능)
     * 경로: /app/game/debate/{roomId}/start
     * 구독: /topic/game/debate/{roomId}
     */
    @MessageMapping("/game/debate/{roomId}/start")
    public void startDebateGame(@DestinationVariable Long roomId,
                                @Payload DebateStartRequest request,
                                @Header("Authorization") String authHeader) {
        try {
            log.info("토론 게임 시작 요청 - 방 ID: {}", roomId);
            Long userId = extractUserIdFromToken(authHeader);
            debateGameService.startDebateGame(roomId, userId);
        } catch (Exception e) {
            log.error("토론 게임 시작 실패 - 방 ID: {}", roomId, e);
        }
    }

    /**
     * 토론 게임 강제 종료
     * 경로: /app/game/debate/{roomId}/stop
     */
    @MessageMapping("/game/debate/{roomId}/stop")
    public void stopDebateGame(@DestinationVariable Long roomId,
                               @Header("Authorization") String authHeader) {
        try {
            log.info("토론 게임 종료 요청 - 방 ID: {}", roomId);
            Long userId = extractUserIdFromToken(authHeader);
            debateGameService.stopDebateGame(roomId, userId);
        } catch (Exception e) {
            log.error("토론 게임 종료 실패 - 방 ID: {}", roomId, e);
        }
    }

    /**
     * 토론 상태 조회
     * 경로: /app/game/debate/{roomId}/status
     */
    @MessageMapping("/game/debate/{roomId}/status")
    public void getDebateStatus(@DestinationVariable Long roomId,
                                @Header("Authorization") String authHeader) {
        try {
            Long userId = extractUserIdFromToken(authHeader);
            debateGameService.sendDebateStatus(roomId, userId);
        } catch (Exception e) {
            log.error("토론 상태 조회 실패 - 방 ID: {}", roomId, e);
        }
    }

    private Long extractUserIdFromToken(String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            throw new IllegalArgumentException("인증 토큰이 없습니다.");
        }
        String token = authHeader.replace("Bearer ", "");
        return jwtTokenProvider.getUserId(token);
    }
}
