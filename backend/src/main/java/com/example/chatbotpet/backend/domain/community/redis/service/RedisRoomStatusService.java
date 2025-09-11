package com.example.chatbotpet.backend.domain.community.redis.service;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Redis를 사용한 방 상태 관리 서비스
 */
@Service
@Slf4j
public class RedisRoomStatusService {

    private final RedisTemplate<String, Object> redisTemplate;

    public RedisRoomStatusService(RedisTemplate<String, Object> redisTemplate) {
        this.redisTemplate = redisTemplate;
    }

    /**
     * 방 상태 변경
     */
    public void updateRoomStatus(Long roomId, String previousStatus, String newStatus) {
        String roomIdStr = roomId.toString();

        // 이전 상태에서 제거
        if (previousStatus != null) {
            redisTemplate.opsForSet().remove("rooms:status:" + previousStatus, roomIdStr);
        }

        // 새로운 상태에 추가
        redisTemplate.opsForSet().add("rooms:status:" + newStatus, roomIdStr);

        log.info("방 상태 변경: 방 ID {} - {} → {}", roomId, previousStatus, newStatus);
    }

    /**
     * 특정 상태의 방 ID 목록 조회 (타입 변환 포함)
     */
    public Set<String> getRoomIdsByStatus(String status) {
        Set<Object> objectSet = redisTemplate.opsForSet().members("rooms:status:" + status);

        // Object를 String으로 변환
        return objectSet != null ?
                objectSet.stream()
                        .filter(Objects::nonNull)
                        .map(Object::toString)
                        .collect(Collectors.toSet()) :
                Set.of();
    }

    /**
     * 방 생성 시 WAITING 상태로 등록
     */
    public void registerNewRoom(Long roomId) {
        updateRoomStatus(roomId, null, "WAITING");
    }

    /**
     * 방의 현재 상태 조회
     */
    public String getCurrentRoomStatus(Long roomId) {
        String roomIdStr = roomId.toString();

        if (getRoomIdsByStatus("WAITING").contains(roomIdStr)) {
            return "WAITING";
        } else if (getRoomIdsByStatus("IN_PROGRESS").contains(roomIdStr)) {
            return "IN_PROGRESS";
        } else if (getRoomIdsByStatus("FINISHED").contains(roomIdStr)) {
            return "FINISHED";
        }

        return "WAITING"; // 기본값
    }
}
