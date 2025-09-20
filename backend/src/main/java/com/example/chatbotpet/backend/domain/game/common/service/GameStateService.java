package com.example.chatbotpet.backend.domain.game.common.service;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.HashMap;
import java.util.Map;
/**
 * 게임 상태 관리 서비스
 * - Redis 기반 실시간 게임 상태 관리
 * - 모든 게임 타입에서 공통으로 사용
 */
@Slf4j
@Service
public class GameStateService {

    private final RedisTemplate<String, Object> redisTemplate;

    // 게임 상태 상수
    public static final String WAITING = "WAITING";
    public static final String IN_PROGRESS = "IN_PROGRESS";
    public static final String FINISHED = "FINISHED";

    // 게임 타입 상수
    public static final int DEBATE = 1;
    public static final int DATING = 2;
    public static final int GOSSIP = 3;

    // 🔥 모든 게임 통일 설정
    public static final int MAX_TURNS = 10;

    public GameStateService(RedisTemplate<String, Object> redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    /**
     * 게임방 상태 초기화
     */
    public void initializeGameRoom(Long roomId, Integer gameType, String roomTitle, Long hostUserId) {
        String key = generateGameKey(roomId, gameType);

        Map<String, Object> gameState = new HashMap<>();
        gameState.put("roomId", roomId);
        gameState.put("gameType", gameType);
        gameState.put("status", IN_PROGRESS);
        gameState.put("roomTitle", roomTitle);
        gameState.put("hostUserId", hostUserId);
        gameState.put("startedAt", System.currentTimeMillis());
        gameState.put("currentTurn", 0);
        gameState.put("maxTurns", MAX_TURNS);

        // 소개팅방만 점수 시스템
        if (gameType == DATING) {
            gameState.put("currentSpeaker", 0L);
        }

        redisTemplate.opsForHash().putAll(key, gameState);
        redisTemplate.expire(key, Duration.ofHours(2));

        log.info("게임방 상태 초기화 완료 - 방 ID: {}, 타입: {}", roomId, gameType);
    }

    /**
     * 게임 상태 업데이트
     */
    public void updateGameStatus(Long roomId, Integer gameType, String newStatus) {
        String key = generateGameKey(roomId, gameType);
        redisTemplate.opsForHash().put(key, "status", newStatus);
        log.info("게임 상태 업데이트 - 방 ID: {}, 상태: {}", roomId, newStatus);
    }

    /**
     * 현재 턴 업데이트 & 자동 종료 체크
     */
    public boolean updateCurrentTurn(Long roomId, Integer gameType, int turnNumber) {
        String key = generateGameKey(roomId, gameType);
        redisTemplate.opsForHash().put(key, "currentTurn", turnNumber);

        // 10턴 완료시 자동 종료
        boolean isGameFinished = (turnNumber >= MAX_TURNS);
        if (isGameFinished) {
            updateGameStatus(roomId, gameType, FINISHED);
            log.info("게임 자동 종료 - 방 ID: {}, 최종 턴: {}", roomId, turnNumber);
        } else {
            log.info("게임 턴 업데이트 - 방 ID: {}, 턴: {}/{}", roomId, turnNumber, MAX_TURNS);
        }

        return isGameFinished;
    }

    /**
     * 소개팅방 점수 업데이트
     */
    public void updateParticipantScore(Long roomId, Long monsterId, int scoreChange) {
        String key = generateGameKey(roomId, DATING);
        String scoreKey = "monster_" + monsterId + "_score";
        redisTemplate.opsForHash().increment(key, scoreKey, scoreChange);
        log.info("소개팅방 점수 업데이트 - 방 ID: {}, 몬스터: {}, 변화: {}", roomId, monsterId, scoreChange);
    }

    /**
     * 소개팅방 현재 발언자 변경
     */
    public void updateCurrentSpeaker(Long roomId, Long monsterId) {
        String key = generateGameKey(roomId, DATING);
        redisTemplate.opsForHash().put(key, "currentSpeaker", monsterId);
        log.info("소개팅방 발언자 변경 - 방 ID: {}, 발언자: {}", roomId, monsterId);
    }

    /**
     * 게임 진행 상태 조회
     */
    public Map<Object, Object> getGameState(Long roomId, Integer gameType) {
        String key = generateGameKey(roomId, gameType);
        return redisTemplate.opsForHash().entries(key);
    }

    /**
     * 소개팅방 참가자별 점수 조회
     */
    public Map<Long, Integer> getParticipantScores(Long roomId) {
        Map<Object, Object> gameState = getGameState(roomId, DATING);

        Map<Long, Integer> scores = new HashMap<>();
        gameState.forEach((k, v) -> {
            String keyStr = k.toString();
            if (keyStr.startsWith("monster_") && keyStr.endsWith("_score")) {
                String monsterIdStr = keyStr.replace("monster_", "").replace("_score", "");
                Long monsterId = Long.valueOf(monsterIdStr);
                scores.put(monsterId, Integer.valueOf(v.toString()));
            }
        });

        return scores;
    }

    /**
     * 게임방 정리
     */
    public void clearGameRoom(Long roomId, Integer gameType) {
        String key = generateGameKey(roomId, gameType);
        redisTemplate.delete(key);
        log.info("게임방 정리 완료 - 방 ID: {}, 타입: {}", roomId, gameType);
    }

    /**
     * Redis 키 생성
     */
    private String generateGameKey(Long roomId, Integer gameType) {
        String gameTypeName = switch (gameType) {
            case DEBATE -> "debate";
            case DATING -> "dating";
            case GOSSIP -> "gossip";
            default -> throw new IllegalArgumentException("알 수 없는 게임 타입: " + gameType);
        };
        return String.format("game:%s:%d", gameTypeName, roomId);
    }


}
