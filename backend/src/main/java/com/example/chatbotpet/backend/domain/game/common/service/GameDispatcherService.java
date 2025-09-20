package com.example.chatbotpet.backend.domain.game.common.service;

import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.game.dating.DatingGameService;
import com.example.chatbotpet.backend.domain.game.debate.DebateGameService;
import com.example.chatbotpet.backend.domain.game.gossip.GossipGameService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;

/**
 * 게임 도메인 디스패처 서비스
 * - Community 도메인에서 Game 도메인으로의 연결점
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class GameDispatcherService {

    // 기존 Community Redis 서비스들 활용
    private final RedisGameSessionService redisGameSessionService;
    private final RedisRoomStatusService redisRoomStatusService;

    // 각 게임별 서비스들
    private final DebateGameService debateGameService;
    private final DatingGameService datingGameService;
    private final GossipGameService gossipGameService;

    private final RedisTemplate<String, Object> redisTemplate;

    // 게임 타입 상수
    private static final int DEBATE = 1;
    private static final int DATING = 2;
    private static final int GOSSIP = 3;

    /**
     * 🔥 Community에서 호출하는 메인 진입점
     */
    public void dispatchGameStart(Long roomId, Integer gameType, Long hostUserId) {
        try {
            log.info("게임 디스패치 시작 - 방 ID: {}, 타입: {}", roomId, gameType);

            // 게임 타입별 라우팅
            switch (gameType) {
                case DEBATE -> debateGameService.initializeFromCommunity(roomId, hostUserId);
                case DATING -> datingGameService.initializeFromCommunity(roomId, hostUserId);
                case GOSSIP -> gossipGameService.initializeFromCommunity(roomId, hostUserId);
                default -> throw new IllegalArgumentException("지원하지 않는 게임 타입: " + gameType);
            }

            log.info("게임 디스패치 완료 - 방 ID: {}, 타입: {}", roomId, gameType);

        } catch (Exception e) {
            log.error("게임 디스패치 실패 - 방 ID: {}, 타입: {}", roomId, gameType, e);

            // 실패 시 상태 롤백
            redisRoomStatusService.updateRoomStatus(roomId, "IN_PROGRESS", "WAITING");
            throw e;
        }
    }

    /**
     * Community Redis 데이터를 Game 도메인으로 단순 복사
     */
    private void migrateParticipantDataToGameDomain(Long roomId, Integer gameType) {
        Map<Object, Object> participants = redisGameSessionService.getParticipants(roomId);

        if (participants.isEmpty()) {
            throw new IllegalStateException("참가자가 없어서 게임을 시작할 수 없습니다.");
        }

        // 게임 타입별 Redis 키 생성 (심플)
        String gameTypeName = getGameTypeName(gameType);
        String gameKey = String.format("game:%s:%d", gameTypeName, roomId);

        Map<String, Object> gameData = new HashMap<>();
        gameData.put("status", "IN_PROGRESS");
        gameData.put("participants", participants);
        gameData.put("gameType", gameType);  // Integer 그대로 저장
        gameData.put("startedAt", System.currentTimeMillis());
        gameData.put("communityRoomId", roomId);

        redisTemplate.opsForHash().putAll(gameKey, gameData);
        redisTemplate.expire(gameKey, Duration.ofHours(3));

        log.info("참가자 데이터 마이그레이션 완료 - 방 ID: {}, 참가자 수: {}", roomId, participants.size());
    }

    /**
     * 게임 종료 후 Community 도메인 정리
     */
    public void onGameFinished(Long roomId, Integer gameType) {
        try {
            // Community Redis 상태 업데이트 (String 그대로)
            redisRoomStatusService.updateRoomStatus(roomId, "IN_PROGRESS", "FINISHED");

            // 게임 세션 정리
            redisGameSessionService.clearSessionData(roomId);

            log.info("게임 종료 후 Community 정리 완료 - 방 ID: {}, 타입: {}", roomId, gameType);

        } catch (Exception e) {
            log.error("게임 종료 후 정리 실패 - 방 ID: {}", roomId, e);
        }
    }

    /**
     * Integer gameType을 문자열로 변환 (Redis 키 생성용)
     */
    private String getGameTypeName(Integer gameType) {
        return switch (gameType) {
            case DEBATE -> "debate";
            case DATING -> "dating";
            case GOSSIP -> "gossip";
            default -> throw new IllegalArgumentException("알 수 없는 게임 타입: " + gameType);
        };
    }

}
