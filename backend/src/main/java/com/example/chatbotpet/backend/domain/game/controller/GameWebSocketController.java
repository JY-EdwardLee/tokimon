package com.example.chatbotpet.backend.domain.game.controller;
import com.example.chatbotpet.backend.domain.game.dto.request.AdviceRequest;
import com.example.chatbotpet.backend.domain.game.dto.request.ScoreRequest;
import com.example.chatbotpet.backend.domain.game.redis.service.RedisDatingStateService;
import com.example.chatbotpet.backend.domain.game.service.DatingGameService;
import com.example.chatbotpet.backend.domain.game.service.DebateGameService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.DestinationVariable;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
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

//    private Long getUserIdFromPrincipal(Principal principal) {
//        return Long.parseLong(principal.getName());
//    }
    private final DatingGameService datingGameService; // 🔥 추가
    private final RedisDatingStateService redisDatingStateService;

    /**
     * 토론 게임 강제 종료 (관리자/방장용)
     */
    @MessageMapping("/game/debate/{roomId}/stop")
    @SendTo("/topic/game/debate/{roomId}")
    public Object handleDebateStop(@DestinationVariable Long roomId, Principal principal) {
        Long userId = getUserIdFromPrincipal(principal);
        log.info("토론 게임 강제 종료 요청 - 방 ID: {}, 사용자: {}", roomId, userId);

        // 강제 종료 로직 (필요 시 구현)
        return Map.of(
                "type", "DEBATE_STOPPED",
                "message", "게임이 강제 종료되었습니다.",
                "roomId", roomId
        );
    }

    /**
     * 소개팅 점수 평가 (+25 or -25)
     */
    @MessageMapping("/game/dating/{roomId}/score")
    @SendTo("/topic/game/dating/{roomId}")
    public Object handleDatingScore(@DestinationVariable Long roomId,
                                    @Payload ScoreRequest request, 
                                    Principal principal) {
        Long userId = getUserIdFromPrincipal(principal);
        request.setUserId(userId);
        request.setRoomId(roomId);

        log.info("소개팅 점수 평가 - 방: {}, 사용자: {}, 점수: {}",
                roomId, userId, request.getScore());

        // 턴번호 기반으로 해당 턴의 발화자에 대응하는 '상대 몬스터'를 찾아 점수 반영
        Long partnerMonsterId = getPartnerMonsterIdByTurn(roomId, request.getTurnNumber());
        if (partnerMonsterId != null) {
            redisDatingStateService.updateScore(roomId, partnerMonsterId, request.getScore());
        } else {
            log.warn("파트너 몬스터를 찾지 못해 점수를 반영하지 못했습니다. roomId={}, turnNumber={}", roomId, request.getTurnNumber());
        }

        return Map.of(
                "type", "SCORE_UPDATED",
                "message", request.getScore() > 0 ? "좋아요! +25" : "별로예요... -25",
                "turnNumber", request.getTurnNumber()
        );
    }

    /**
     * 소개팅 조언 전송 (4턴 후)
     */
    @MessageMapping("/game/dating/{roomId}/advice")
    @SendTo("/topic/game/dating/{roomId}")
    public Object handleDatingAdvice(@DestinationVariable Long roomId,
                                     @Payload AdviceRequest request, Principal principal) {
        Long userId = getUserIdFromPrincipal(principal);

        log.info(" 소개팅 조언 전송 - 방: {}, 사용자: {}, 조언: {}",
                roomId, userId, request.getAdvice());

        // Redis에 조언 저장
        redisDatingStateService.saveAdvice(roomId, userId, request.getAdvice());

        return Map.of(
                "type", "ADVICE_RECEIVED",
                "message", "조언이 전달되었습니다!",
                "userId", userId
        );
    }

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

    // 턴 번호를 기준으로 해당 턴의 발화자에 대응하는 '상대 몬스터' ID를 반환
    // 홀수턴: 몬스터 A 발화 -> 상대는 몬스터 B
    // 짝수턴: 몬스터 B 발화 -> 상대는 몬스터 A
    private Long getPartnerMonsterIdByTurn(Long roomId, Integer turnNumber) {
        try {
            if (turnNumber == null) return null;
            Map<Object, Object> state = redisDatingStateService.getDatingState(roomId);
            if (state == null || state.isEmpty()) return null;
            Long monster1Id = Long.parseLong(String.valueOf(state.get("monster1Id")));
            Long monster2Id = Long.parseLong(String.valueOf(state.get("monster2Id")));
            boolean isMonster1Turn = (turnNumber % 2 == 1);
            return isMonster1Turn ? monster2Id : monster1Id;
        } catch (Exception e) {
            log.error("getPartnerMonsterIdByTurn 실패 - roomId: {}, turnNumber: {}, err: {}", roomId, turnNumber, e.getMessage());
            return null;
        }
    }

    /**
     * 상대방 몬스터 ID 조회 헬퍼 메서드
     */
    private Long getCurrentPartnerMonsterId(Long roomId, Long userId) {
        try {
            Map<Object, Object> gameState = redisDatingStateService.getDatingState(roomId);
            Integer currentTurn = Integer.parseInt(gameState.get("currentTurn").toString());

            // 홀수턴: monster1, 짝수턴: monster2
            boolean isMonster1Turn = (currentTurn % 2 == 1);
            String monsterField = isMonster1Turn ? "monster1Id" : "monster2Id";

            return Long.parseLong(gameState.get(monsterField).toString());
        } catch (Exception e) {
            log.error("현재 발언 몬스터 조회 실패", e);
            return null;
        }
    }
}
