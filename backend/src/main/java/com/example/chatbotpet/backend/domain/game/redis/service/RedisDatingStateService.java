package com.example.chatbotpet.backend.domain.game.redis.service;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.List;
import java.util.Map;
import java.util.Set;

// RedisDatingStateService.java - 소개팅 전용 Redis 관리

@Service
@RequiredArgsConstructor
@Slf4j
public class RedisDatingStateService {

    private final RedisTemplate<String, Object> redisTemplate;
    private final ObjectMapper objectMapper;

    // 턴 증가
    public void incrementTurn(Long roomId) {
        String key = "dating:room:" + roomId;
        redisTemplate.opsForHash().increment(key, "currentTurn", 1);
        log.debug("턴 증가 - 방: {}", roomId);
    }
    /**
     * 소개팅 게임 상태 저장
     */
    public void saveDatingState(Long roomId, Long sessionId1, Long sessionId2,
                                Long monster1Id, Long monster2Id, String theme) {
        String key = "dating:room:" + roomId;
        Map<String, Object> datingState = Map.ofEntries(
                Map.entry("sessionId1", sessionId1),
                Map.entry("sessionId2", sessionId2),
                Map.entry("monster1Id", monster1Id),
                Map.entry("monster2Id", monster2Id),
                Map.entry("theme", theme),
                Map.entry("currentTurn", 1),
                Map.entry("maxTurns", 8),
                Map.entry("isAdviceTime", false), // 5~6턴 조언 타임(플래그는 참고용)
                Map.entry("monster1Score", 0),    // 누적 점수
                Map.entry("monster2Score", 0),
                Map.entry("status", "IN_PROGRESS")
        );

        redisTemplate.opsForHash().putAll(key, datingState);
        redisTemplate.expire(key, Duration.ofHours(2));

        log.info("소개팅 게임 상태 저장 - 방: {}, 테마: {}", roomId, theme);
    }

    /**
     * 점수 업데이트 (+25 or -25)
     */
    public void updateScore(Long roomId, Long monsterId, Integer score) {
        String key = "dating:room:" + roomId;
        Map<Object, Object> state = redisTemplate.opsForHash().entries(key);

        Long monster1Id = Long.parseLong(state.get("monster1Id").toString());
        String scoreField = monsterId.equals(monster1Id) ? "monster1Score" : "monster2Score";

        redisTemplate.opsForHash().increment(key, scoreField, score);

        log.info("점수 업데이트 - 방: {}, 몬스터: {}, 점수: {}", roomId, monsterId, score);
    }

    /**
     * 조언 저장 (4턴 후)
     */
    public void saveAdvice(Long roomId, Long userId, String advice) {
        String key = "dating:room:" + roomId + ":advice:" + userId;
        redisTemplate.opsForValue().set(key, advice, Duration.ofHours(2));

        // 조언 타임 플래그 설정
        String stateKey = "dating:room:" + roomId;
        redisTemplate.opsForHash().put(stateKey, "isAdviceTime", true);

        log.info("조언 저장 - 방: {}, 사용자: {}, 조언: {}", roomId, userId, advice);
    }

    /**
     * 조언 조회
     */
    public String getAdvice(Long roomId, Long userId) {
        String key = "dating:room:" + roomId + ":advice:" + userId;
        Object advice = redisTemplate.opsForValue().get(key);
        return advice != null ? advice.toString() : null;
    }

    /**
     * 소개팅 메시지 임시 저장 (Redis에만)
     */
    public void addDatingMessage(Long roomId, String message, Long monsterId, Integer turnNumber) {
        String key = "dating:room:" + roomId + ":messages";
        Map<String, Object> messageData = Map.of(
                "content", message,
                "monsterId", monsterId,
                "turnNumber", turnNumber,
                "timestamp", System.currentTimeMillis()
        );

        try {
            String messageJson = objectMapper.writeValueAsString(messageData);
            redisTemplate.opsForList().rightPush(key, messageJson);
            redisTemplate.expire(key, Duration.ofHours(2));
            Long size = redisTemplate.opsForList().size(key);
            String preview = message == null ? "null" : (message.length() > 50 ? message.substring(0, 50) + "..." : message);
            log.info("소개팅 메시지 저장 - 방: {}, 턴: {}, 몬스터: {}, 내용 미리보기: {}", roomId, turnNumber, monsterId, preview);
            log.info("소개팅 메시지 리스트 크기 - 키: {}, 크기: {}", key, size);
        } catch (JsonProcessingException e) {
            log.error("소개팅 메시지 저장 실패", e);
        }
    }

    /**
     * 소개팅 상태 조회
     */
    public Map<Object, Object> getDatingState(Long roomId) {
        String key = "dating:room:" + roomId;
        return redisTemplate.opsForHash().entries(key);
    }

    /**
     * 최종 점수 조회
     */
    public Map<String, Integer> getFinalScores(Long roomId) {
        String key = "dating:room:" + roomId;
        Map<Object, Object> state = redisTemplate.opsForHash().entries(key);

        return Map.of(
                "monster1Score", Integer.parseInt(state.get("monster1Score").toString()),
                "monster2Score", Integer.parseInt(state.get("monster2Score").toString())
        );
    }

    /**
     * 게임 상태 정리
     */
    public void clearDatingState(Long roomId) {
        String stateKey = "dating:room:" + roomId;
        String messagesKey = "dating:room:" + roomId + ":messages";

        redisTemplate.delete(stateKey);
        redisTemplate.delete(messagesKey);

        try {
            String advicePattern = "dating:room:" + roomId + ":advice:*";
            Set<String> adviceKeys = redisTemplate.keys(advicePattern);
            if (adviceKeys != null && !adviceKeys.isEmpty()) {
                redisTemplate.delete(adviceKeys);
                log.info("조언 키 {} 개 삭제됨", adviceKeys.size());
            }
        } catch (Exception e) {
            log.warn("조언 키 삭제 실패", e);
        }

        log.info("소개팅 상태 정리 완료 - 방: {}", roomId);
    }


}
