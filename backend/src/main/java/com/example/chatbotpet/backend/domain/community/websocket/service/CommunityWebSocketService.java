package com.example.chatbotpet.backend.domain.community.websocket.service;

import com.example.chatbotpet.backend.common.websocket.service.GlobalWebSocketService;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import com.example.chatbotpet.backend.domain.community.websocket.dto.RoomStatusMessage;
import com.example.chatbotpet.backend.domain.user.service.UserService;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.event.EventListener;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Map;

/**
 * 커뮤니티 WebSocket 실시간 처리 서비스
 * - Redis Pub/Sub 메시지 구독 및 처리
 * - WebSocket 메시지 생성 및 전송
 * - 서버 간 실시간 동기화 담당
 */
@Service
@Slf4j
public class CommunityWebSocketService {

    private final RedisGameSessionService redisGameSessionService;
    private final RedisRoomStatusService redisRoomStatusService;
    private final RedisCharacterProfileService redisCharacterProfileService;
    private final CommunityRoomRepository communityRoomRepository;
    private final RedisTemplate<String, Object> webSocketRedisTemplate;
    private final UserService userService;
    private final GlobalWebSocketService globalWebSocketService;

    public CommunityWebSocketService(
            RedisGameSessionService redisGameSessionService,
            RedisRoomStatusService redisRoomStatusService,
            RedisCharacterProfileService redisCharacterProfileService,
            CommunityRoomRepository communityRoomRepository,
            @Qualifier("webSocketRedisTemplate") RedisTemplate<String, Object> webSocketRedisTemplate,
            UserService userService,
            GlobalWebSocketService globalWebSocketService) {

        this.redisGameSessionService = redisGameSessionService;
        this.redisRoomStatusService = redisRoomStatusService;
        this.redisCharacterProfileService = redisCharacterProfileService;
        this.communityRoomRepository = communityRoomRepository;
        this.webSocketRedisTemplate = webSocketRedisTemplate;
        this.userService = userService;
        this.globalWebSocketService = globalWebSocketService;
    }

    /**
     * UserService를 통한 닉네임 조회
     */
    private String getNickname(Long userId) {
        return userService.getNickname(userId);
    }

    // ============================================
    // 🔥 Redis Pub/Sub 메시지 구독자들 (EventListener)
    // ============================================

    /**
     * 🔥 Redis Pub/Sub 구독자 - 준비 상태 변경 메시지 처리
     */
    @EventListener
    public void handleReadyToggleMessage(Map<String, Object> message) {
        String type = (String) message.get("type");
        if ("READY_TOGGLED".equals(type)) {
            Long roomId = Long.valueOf(message.get("roomId").toString());
            Long userId = Long.valueOf(message.get("userId").toString());
            Boolean ready = (Boolean) message.get("ready");
            Boolean canStart = (Boolean) message.get("canStart");

            log.info("Redis 준비 상태 메시지 수신 - 방 ID: {}, 사용자 ID: {}, 준비: {}", roomId, userId, ready);

            // WebSocket 메시지 생성 및 전송
            RoomStatusMessage readyMessage = RoomStatusMessage.readyToggled(
                    roomId, userId, ready, canStart
            );
            globalWebSocketService.broadcastToRoom(roomId, readyMessage);
        }
    }

    /**
     * 🔥 Redis Pub/Sub 구독자 - 방 참가 메시지 처리
     */
    @EventListener
    public void handleRoomJoinMessage(Map<String, Object> message) {
        String type = (String) message.get("type");
        if ("PARTICIPANT_JOINED".equals(type)) {
            Long roomId = Long.valueOf(message.get("roomId").toString());
            Long userId = Long.valueOf(message.get("userId").toString());
            Integer currentPlayers = (Integer) message.get("currentPlayers");

            log.info("Redis 참가자 입장 메시지 수신 - 방 ID: {}, 사용자 ID: {}", roomId, userId);

            String nickname = getNickname(userId);
            RoomStatusMessage joinMessage = RoomStatusMessage.participantJoined(
                    roomId, userId, nickname, currentPlayers
            );
            globalWebSocketService.broadcastToRoom(roomId, joinMessage);
        }
    }

    /**
     * 🔥 Redis Pub/Sub 구독자 - 방 나가기 메시지 처리
     */
    @EventListener
    public void handleRoomLeaveMessage(Map<String, Object> message) {
        String type = (String) message.get("type");
        if ("PARTICIPANT_LEFT".equals(type)) {
            Long roomId = Long.valueOf(message.get("roomId").toString());
            Long userId = Long.valueOf(message.get("userId").toString());
            Integer remainingPlayers = (Integer) message.get("remainingPlayers");
            String newStatus = (String) message.get("newStatus");

            log.info("Redis 참가자 퇴장 메시지 수신 - 방 ID: {}, 사용자 ID: {}", roomId, userId);

            String nickname = getNickname(userId);
            RoomStatusMessage leaveMessage = RoomStatusMessage.participantLeft(
                    roomId, userId, nickname, remainingPlayers, newStatus
            );
            globalWebSocketService.broadcastToRoom(roomId, leaveMessage);
        }
    }

    /**
     * 🔥 Redis Pub/Sub 구독자 - 게임 시작 메시지 처리
     */
    @EventListener
    public void handleGameStartMessage(Map<String, Object> message) {
        String type = (String) message.get("type");
        if ("GAME_STARTED".equals(type)) {
            Long roomId = Long.valueOf(message.get("roomId").toString());
            Long userId = Long.valueOf(message.get("userId").toString());
            Integer gameType = (Integer) message.get("gameType");

            log.info("Redis 게임 시작 메시지 수신 - 방 ID: {}, 사용자 ID: {}", roomId, userId);

            RoomStatusMessage gameStartMessage = RoomStatusMessage.gameStarted(
                    roomId, userId, gameType
            );
            globalWebSocketService.broadcastToRoom(roomId, gameStartMessage);
        }
    }

    /**
     * 🔥 Redis Pub/Sub 구독자 - 참가자 정보 수정 메시지 처리
     */
    @EventListener
    public void handleParticipantUpdateMessage(Map<String, Object> message) {
        String type = (String) message.get("type");
        if ("PARTICIPANT_UPDATED".equals(type)) {
            Long roomId = Long.valueOf(message.get("roomId").toString());
            Long userId = Long.valueOf(message.get("userId").toString());
            Object updateData = message.get("updateData");

            log.info("Redis 참가자 정보 수정 메시지 수신 - 방 ID: {}, 사용자 ID: {}", roomId, userId);

            RoomStatusMessage updateMessage = RoomStatusMessage.participantUpdated(
                    roomId, userId, updateData
            );
            globalWebSocketService.broadcastToRoom(roomId, updateMessage);
        }
    }

    // ============================================
    // 🔥 WebSocket Controller에서 직접 호출되는 메서드들
    // ============================================

    /**
     * 방 입장 처리 및 실시간 알림 데이터 생성
     * 🔥 WebSocket Controller 또는 다른 서비스에서 직접 호출
     */
    public Object processRoomJoin(Long roomId, Long userId, Object joinData) {
        log.info("방 입장 처리 - 방 ID: {}, 사용자 ID: {}", roomId, userId);

        // Redis 상태 확인
        Long currentPlayers = redisGameSessionService.getParticipantCount(roomId);
        String roomStatus = redisRoomStatusService.getCurrentRoomStatus(roomId);

        // 닉네임 조회
        String nickname = getNickname(userId);

        // 🔥 Redis Pub/Sub로 다른 서버에도 알림
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "PARTICIPANT_JOINED",
                        "roomId", roomId,
                        "userId", userId,
                        "currentPlayers", currentPlayers.intValue()
                )
        );

        // WebSocket 응답 메시지 생성
        return RoomStatusMessage.participantJoined(
                roomId, userId, nickname, currentPlayers.intValue()
        );
    }

    /**
     * 준비 상태 토글 처리
     * 🔥 WebSocket Controller에서 직접 호출
     */
    public Object processReadyToggle(Long roomId, Long userId, Object readyData) {
        log.info("준비 상태 토글 처리 - 방 ID: {}, 사용자 ID: {}", roomId, userId);

        // 1. Redis에서 현재 준비 상태 토글
        Boolean currentReady = redisGameSessionService.isReady(roomId, userId);
        Boolean newReady = !currentReady;
        redisGameSessionService.setReady(roomId, userId, newReady);

        // 2. 전체 준비 상태 확인
        Boolean allReady = redisGameSessionService.isAllReady(roomId);
        Long participantCount = redisGameSessionService.getParticipantCount(roomId);
        boolean canStart = allReady && participantCount >= 2;

        // 3. 🔥 Redis Pub/Sub로 다른 서버에도 알림
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "READY_TOGGLED",
                        "roomId", roomId,
                        "userId", userId,
                        "ready", newReady,
                        "canStart", canStart
                )
        );

        // 4. WebSocket 응답 메시지 생성
        return RoomStatusMessage.readyToggled(roomId, userId, newReady, canStart);
    }

    /**
     * 방 나가기 처리
     * 🔥 완전한 비즈니스 로직 포함
     */
    public Object processRoomLeave(Long roomId, Long userId, Object leaveData) {
        log.info("방 나가기 처리 - 방 ID: {}, 사용자 ID: {}", roomId, userId);

        // 1. Redis에서 참가자 제거
        redisGameSessionService.removeParticipant(roomId, userId);

        // 2. 소개팅방인 경우 캐릭터 프로필 삭제
        CommunityRoom room = communityRoomRepository.findById(roomId).orElse(null);
        if (room != null && room.getCommunityType() == 2) {
            String participantKey = RedisCharacterProfileService
                    .generateParticipantCharacterKey(roomId, userId);
            redisCharacterProfileService.deleteCharacterProfile(participantKey);
        }

        // 3. 현재 상태와 남은 참가자 수 확인
        Long remainingPlayers = redisGameSessionService.getParticipantCount(roomId);
        String currentStatus = redisRoomStatusService.getCurrentRoomStatus(roomId);
        String newStatus = currentStatus;

        // 4. 상태 변경 로직
        if (remainingPlayers < 2 && "IN_PROGRESS".equals(currentStatus)) {
            newStatus = "WAITING";
            redisRoomStatusService.updateRoomStatus(roomId, currentStatus, newStatus);
            log.info("참가자 부족으로 상태 변경: {} → {}", currentStatus, newStatus);
        }

        // 5. 닉네임 조회
        String nickname = getNickname(userId);

        // 6. 🔥 Redis Pub/Sub로 다른 서버에도 알림
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "PARTICIPANT_LEFT",
                        "roomId", roomId,
                        "userId", userId,
                        "remainingPlayers", remainingPlayers.intValue(),
                        "newStatus", newStatus
                )
        );

        // 7. WebSocket 응답 메시지 생성
        return RoomStatusMessage.participantLeft(
                roomId, userId, nickname, remainingPlayers.intValue(), newStatus
        );
    }

    /**
     * 방 설정 변경 알림 처리
     * 🔥 완성된 버전
     */
    public Object processRoomUpdate(Long roomId, Long userId, Object updateData) {
        log.info("방 설정 변경 처리 - 방 ID: {}, 사용자 ID: {}", roomId, userId);

        // 🔥 Redis Pub/Sub로 다른 서버에도 알림
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "ROOM_UPDATED",
                        "roomId", roomId,
                        "userId", userId,
                        "updateData", updateData
                )
        );

        // WebSocket 응답 메시지 생성
        return RoomStatusMessage.roomUpdated(roomId, userId, updateData);
    }

    /**
     * 🔥 참가자 정보 수정 처리 (새로 추가)
     */
    public Object processParticipantUpdate(Long roomId, Long userId, Object updateData) {
        log.info("참가자 정보 수정 처리 - 방 ID: {}, 사용자 ID: {}", roomId, userId);

        // Redis Pub/Sub로 다른 서버에도 알림
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "PARTICIPANT_UPDATED",
                        "roomId", roomId,
                        "userId", userId,
                        "updateData", updateData
                )
        );

        // WebSocket 응답 메시지 생성
        return RoomStatusMessage.participantUpdated(roomId, userId, updateData);
    }

    /**
     * 🔥 게임 시작 처리 (새로 추가)
     */
    public Object processGameStart(Long roomId, Long userId, Integer gameType) {
        log.info("게임 시작 처리 - 방 ID: {}, 사용자 ID: {}, 게임 타입: {}", roomId, userId, gameType);

        // Redis Pub/Sub로 다른 서버에도 알림
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "GAME_STARTED",
                        "roomId", roomId,
                        "userId", userId,
                        "gameType", gameType,
                        "startedAt", LocalDateTime.now()
                )
        );

        // WebSocket 응답 메시지 생성
        return RoomStatusMessage.gameStarted(roomId, userId, gameType);
    }

    /**
     * 🔥 방 삭제 처리 (새로 추가)
     */
    public Object processRoomDelete(Long roomId, Long userId) {
        log.info("방 삭제 처리 - 방 ID: {}, 사용자 ID: {}", roomId, userId);

        // Redis Pub/Sub로 다른 서버에도 알림
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "ROOM_DELETED",
                        "roomId", roomId,
                        "userId", userId,
                        "deletedAt", LocalDateTime.now()
                )
        );

        // WebSocket 응답 메시지 생성
        return RoomStatusMessage.roomDeleted(roomId, userId);
    }

    /**
     * 🔥 방 생성 알림 처리 (새로 추가)
     */
    public Object processRoomCreation(Long roomId, Long userId, String roomTitle) {
        log.info("방 생성 알림 처리 - 방 ID: {}, 사용자 ID: {}, 제목: {}", roomId, userId, roomTitle);

        // Redis Pub/Sub로 다른 서버에도 알림 (전역 알림용)
        webSocketRedisTemplate.convertAndSend("global.room",
                Map.of(
                        "type", "ROOM_CREATED",
                        "roomId", roomId,
                        "userId", userId,
                        "roomTitle", roomTitle,
                        "createdAt", LocalDateTime.now()
                )
        );

        // WebSocket 응답 메시지 생성
        return RoomStatusMessage.roomCreated(roomId, userId, roomTitle);
    }

    // ============================================
    // 🔥 유틸리티 메서드들
    // ============================================

    /**
     * 특정 방의 현재 상태 조회
     */
    public String getRoomCurrentStatus(Long roomId) {
        return redisRoomStatusService.getCurrentRoomStatus(roomId);
    }

    /**
     * 특정 방의 참가자 수 조회
     */
    public Long getRoomParticipantCount(Long roomId) {
        return redisGameSessionService.getParticipantCount(roomId);
    }

    /**
     * 사용자가 특정 방에 참가중인지 확인
     */
    public boolean isUserInRoom(Long roomId, Long userId) {
        return redisGameSessionService.isParticipant(roomId, userId);
    }
}