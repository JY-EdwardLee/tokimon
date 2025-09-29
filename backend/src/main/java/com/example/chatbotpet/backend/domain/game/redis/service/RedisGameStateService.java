package com.example.chatbotpet.backend.domain.game.redis.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Redis를 사용한 게임 진행 상태 관리
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class RedisGameStateService {

    private final RedisTemplate<String, Object> redisTemplate;
    private final ObjectMapper objectMapper;

    // 토론 게임 상태 저장
    public void saveDebateState(Long roomId, Long sessionId1, Long sessionId2,
                                Long monster1Id, Long monster2Id, String topic,
                                String position1, String position2) {
        String key = "debate:room:" + roomId;
        Map<String, Object> debateState = Map.ofEntries(
                Map.entry("sessionId1", sessionId1),
                Map.entry("sessionId2", sessionId2),
                Map.entry("monster1Id", monster1Id),
                Map.entry("monster2Id", monster2Id),
                Map.entry("topic", topic),
                Map.entry("position1", position1),
                Map.entry("position2", position2),
                Map.entry("currentTurn", 1),
                Map.entry("maxTurns", 20),
                Map.entry("status", "IN_PROGRESS"),
                Map.entry("messages", List.of())
        );

        redisTemplate.opsForHash().putAll(key, debateState);
        redisTemplate.expire(key, Duration.ofHours(2));

        log.info("토론 게임 상태 저장 - 방: {}", roomId);
    }

    // 토론 턴 증가
    public void incrementTurn(Long roomId) {
        String key = "debate:room:" + roomId;
        redisTemplate.opsForHash().increment(key, "currentTurn", 1);
    }

    // 현재 턴 조회
    public Integer getCurrentTurn(Long roomId) {
        String key = "debate:room:" + roomId;
        Object turn = redisTemplate.opsForHash().get(key, "currentTurn");
        return turn != null ? Integer.parseInt(turn.toString()) : 1;
    }

    // 토론 메시지 추가
    public void addDebateMessage(Long roomId, String message, Long monsterIdx, Integer turnNumber) {
        String key = "debate:room:" + roomId + ":messages";
        Map<String, Object> messageData = Map.of(
                "content", message,
                "monsterIdx", monsterIdx,
                "turnNumber", turnNumber,
                "timestamp", System.currentTimeMillis()
        );

        try {
            String messageJson = objectMapper.writeValueAsString(messageData);
            redisTemplate.opsForList().rightPush(key, messageJson);
            redisTemplate.expire(key, Duration.ofHours(2));
            // 저장된 메시지 로그 출력 (정보 레벨)
            log.info("토론 메시지 저장 - 방: {}, 턴: {}, 몬스터: {}, 내용: {}", roomId, turnNumber, monsterIdx, message);
            // 현재 리스트 길이 로그 (디버그 레벨)
            Long size = redisTemplate.opsForList().size(key);
            log.debug("현재 메시지 개수 - 키: {}, 개수: {}", key, size);
        } catch (JsonProcessingException e) {
            log.error("토론 메시지 저장 실패", e);
        }
    }

    // 토론 메시지 전체 조회 (LRANGE 0 -1)
    public List<Object> getDebateMessages(Long roomId) {
        String key = "debate:room:" + roomId + ":messages";
        return redisTemplate.opsForList().range(key, 0, -1);
    }

    // 토론 메시지 구간 조회 (LRANGE start end)
    public List<Object> getDebateMessages(Long roomId, long start, long end) {
        String key = "debate:room:" + roomId + ":messages";
        return redisTemplate.opsForList().range(key, start, end);
    }

    // 토론 상태 조회
    public Map<Object, Object> getDebateState(Long roomId) {
        String key = "debate:room:" + roomId;
        return redisTemplate.opsForHash().entries(key);
    }

    // 게임 완료 처리
    public void finishGame(Long roomId) {
        String key = "debate:room:" + roomId;
        redisTemplate.opsForHash().put(key, "status", "FINISHED");
    }

    // 게임 상태 정리
    public void clearGameState(Long roomId) {
        String debateKey = "debate:room:" + roomId;
        String messagesKey = "debate:room:" + roomId + ":messages";

        redisTemplate.delete(debateKey);
        redisTemplate.delete(messagesKey);

        log.info("게임 상태 정리 완료 - 방: {}", roomId);
    }
}
