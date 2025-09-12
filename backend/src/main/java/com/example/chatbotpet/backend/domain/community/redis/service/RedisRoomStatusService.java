package com.example.chatbotpet.backend.domain.community.redis.service;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Redis를 사용한 방 상태 관리 서비스(하이브리드 구조)
 */
@Service
@Slf4j
public class RedisRoomStatusService {

    private final RedisTemplate<String, Object> redisTemplate;

    public RedisRoomStatusService(RedisTemplate<String, Object> redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    /**
     * 방 상태 변경 (하이브리드: 개별 + 목록 둘 다 업데이트)
     */
    public void updateRoomStatus(Long roomId, String previousStatus, String newStatus) {
        String roomIdStr = roomId.toString();

        // 1. 개별 방 상태 저장 (새로 추가)
        String statusKey = "room:" + roomId + ":status";
        redisTemplate.opsForValue().set(statusKey, newStatus, Duration.ofHours(24));

        // 2. 상태별 방 목록 관리 (기존 로직)
        if (previousStatus != null) {
            redisTemplate.opsForSet().remove("rooms:status:" + previousStatus, roomIdStr);
        }
        redisTemplate.opsForSet().add("rooms:status:" + newStatus, roomIdStr);
        redisTemplate.expire("rooms:status:" + newStatus, Duration.ofHours(24));

        log.info("방 상태 변경: 방 ID {} - {} → {}", roomId, previousStatus, newStatus);
    }

    /**
     * 특정 상태의 방 ID 목록 조회 (기존 로직 유지)
     */
    public Set<String> getRoomIdsByStatus(String status) {
        Set<Object> objectSet = redisTemplate.opsForSet().members("rooms:status:" + status);

        return objectSet != null ?
                objectSet.stream()
                        .filter(Objects::nonNull)
                        .map(Object::toString)
                        .collect(Collectors.toSet()) :
                Set.of();
    }

    /**
     * 방 생성 시 WAITING 상태로 등록 (기존 로직 유지)
     */
    public void registerNewRoom(Long roomId) {
        updateRoomStatus(roomId, null, "WAITING");
    }

    /**
     * 방의 현재 상태 조회 (최적화: 개별 키에서 바로 조회)
     */
    public String getCurrentRoomStatus(Long roomId) {
        String statusKey = "room:" + roomId + ":status";
        Object status = redisTemplate.opsForValue().get(statusKey);
        return status != null ? status.toString() : "WAITING";
    }

    /**
     * 방 삭제 시 모든 Redis 데이터 정리 (새로 추가)
     */
    public void clearRoomStatusData(Long roomId) {
        String roomIdStr = roomId.toString();

        // 개별 상태 키 삭제
        String statusKey = "room:" + roomId + ":status";
        redisTemplate.delete(statusKey);

        // 상태별 목록에서도 제거
        redisTemplate.opsForSet().remove("rooms:status:WAITING", roomIdStr);
        redisTemplate.opsForSet().remove("rooms:status:IN_PROGRESS", roomIdStr);
        redisTemplate.opsForSet().remove("rooms:status:FINISHED", roomIdStr);

        log.info("방 상태 데이터 정리 완료 - 방 ID: {}", roomId);
    }


}
