package com.example.chatbotpet.backend.domain.community.redis.service;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;

/**
 * Redis 기반 게임 세션 관리 서비스 (참가자, 준비상태, 세션)
 */

@Service
@Slf4j
public class RedisGameSessionService {

    private final RedisTemplate<String, Object> redisTemplate;

    public RedisGameSessionService(RedisTemplate<String, Object> redisTemplate) {
        this.redisTemplate = redisTemplate;
    }
    
    // --
    // 참가자 관리
    // --

    // 참가자 추가
    public void addParticipant(Long roomId, Long userId, Map<String, Object> participantData) {
        String key = "room:" + roomId + ":participants";
        redisTemplate.opsForHash().put(key, userId.toString(), participantData);
        redisTemplate.expire(key, Duration.ofHours(24));

        log.info("참가자 추가 - 방 ID: {}, 사용자 ID: {}", roomId, userId);
    }

    //참가자 제거
    public void removeParticipant(Long roomId, Long userId) {
        String participantsKey = "room:" + roomId + ":participants";
        String readyKey = "room:" + roomId + ":ready";

        redisTemplate.opsForHash().delete(participantsKey, userId.toString());
        redisTemplate.opsForHash().delete(readyKey, userId.toString());

        log.info("참가자 제거 - 방 ID: {}, 사용자 ID: {}", roomId, userId);
    }

    // 참가자 목록 조회
    public Map<Object, Object> getParticipants(Long roomId) {
        String key = "room:" + roomId + ":participants";
        return redisTemplate.opsForHash().entries(key);
    }

    // 참가자 수 조회
    public Long getParticipantCount(Long roomId) {
        String key = "room:" + roomId + ":participants";
        return redisTemplate.opsForHash().size(key);
    }

    // 참가자 존재 확인
    public Boolean isParticipant(Long roomId, Long userId) {
        String key = "room:" + roomId + ":participants";
        return redisTemplate.opsForHash().hasKey(key, userId.toString());
    }


    // --
    // 준비 상태 확인
    // --
    
    // 준비 상태 설정
    public void setReady(Long roomId, Long userId, Boolean ready) {
        String key = "room:" + roomId + ":ready";
        redisTemplate.opsForHash().put(key, userId.toString(), ready);
        redisTemplate.expire(key, Duration.ofHours(24));

        log.info("준비 상태 변경 - 방 ID: {}, 사용자 ID: {}, 준비: {}", roomId, userId, ready);
    }
    
    // 사용자 준비 상태 조회
    public Boolean isReady(Long roomId, Long userId) {
        String key = "room:" + roomId + ":ready";
        Object ready = redisTemplate.opsForHash().get(key, userId.toString());
        return ready != null && Boolean.parseBoolean(ready.toString());
    }
    
    // 모든 참가자 준비 완료 확인
    public Boolean isAllReady(Long roomId) {
        String readyKey = "room:" + roomId + ":ready";
        String participantsKey = "room:" + roomId + ":participants";

        Long participantCount = redisTemplate.opsForHash().size(participantsKey);
        if (participantCount == 0) return false;

        Map<Object, Object> readyStates = redisTemplate.opsForHash().entries(readyKey);
        long readyCount = readyStates.values().stream()
                .mapToLong(ready -> Boolean.parseBoolean(ready.toString()) ? 1 : 0)
                .sum();

        return participantCount == readyCount && readyCount >= 2;
    }


    // --
    // 게임 세션 관리
    // --

    // 게임 세션 시작
    public void startGameSession(Long roomId, Integer gameType) {
        String key = "room:" + roomId + ":session";
        Map<String, Object> sessionData = Map.of(
                "gameType", gameType,
                "startedAt", LocalDateTime.now().toString(),
                "gameData", new HashMap<>()
        );

        redisTemplate.opsForHash().putAll(key, sessionData);
        redisTemplate.expire(key, Duration.ofHours(24));

        log.info("게임 세션 시작 - 방 ID: {}, 타입: {}", roomId, gameType);
    }

    // 방 관련 모든 세션 데이터 정리
    public void clearSessionData(Long roomId) {
        Set<String> keys = redisTemplate.keys("room:" + roomId + ":*");
        if (keys != null && !keys.isEmpty()) {
            redisTemplate.delete(keys);
        }
        log.info("방 세션 데이터 정리 완료 - 방 ID: {}", roomId);
    }



}
