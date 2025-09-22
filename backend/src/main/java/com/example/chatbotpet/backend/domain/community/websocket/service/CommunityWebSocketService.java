package com.example.chatbotpet.backend.domain.community.websocket.service;

import com.example.chatbotpet.backend.common.websocket.service.GlobalWebSocketService;
import com.example.chatbotpet.backend.domain.community.dto.request.CharacterProfileRequest;
import com.example.chatbotpet.backend.domain.community.dto.request.RoomUpdateRequest;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import com.example.chatbotpet.backend.domain.community.repository.RoomDebateRepository;
import com.example.chatbotpet.backend.domain.community.repository.RoomMeetingRepository;
import com.example.chatbotpet.backend.domain.community.service.strategy.RoomUpdateStrategy;
import com.example.chatbotpet.backend.domain.community.service.strategy.RoomUpdateStrategyFactory;
import com.example.chatbotpet.backend.domain.community.websocket.dto.RoomStatusMessage;
import com.example.chatbotpet.backend.domain.game.service.GameDispatcherService;
import com.example.chatbotpet.backend.domain.user.service.UserService;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;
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
@AllArgsConstructor
public class CommunityWebSocketService {

    private final RedisGameSessionService redisGameSessionService;
    private final RedisRoomStatusService redisRoomStatusService;
    private final RedisCharacterProfileService redisCharacterProfileService;
    private final CommunityRoomRepository communityRoomRepository;
    private final UserService userService;
    private final RoomUpdateStrategyFactory strategyFactory;
    private final RedisTemplate<String, Object> webSocketRedisTemplate;
    private final GlobalWebSocketService globalWebSocketService;
    private final GameDispatcherService gameDispatcherService;
    private final RoomDebateRepository roomDebateRepository;
    private final RoomMeetingRepository roomMeetingRepository;


    // 🔥 Redis Pub/Sub 구독자도 추가
    @EventListener
    public void handleRedisMessage(Map<String, Object> message) {
        String type = (String) message.get("type");
        Long roomId = Long.valueOf(message.get("roomId").toString());

        // Redis에서 받은 메시지를 WebSocket으로 브로드캐스트
        globalWebSocketService.broadcastToRoom(roomId, message);
    }

    // 준비 상태 토글 (기존)
    public Object processReadyToggle(Long roomId, Long userId) {
        if (!redisGameSessionService.isParticipant(roomId, userId)) {
            throw new IllegalArgumentException("참가하지 않은 방입니다.");
        }

        Boolean currentReady = redisGameSessionService.isReady(roomId, userId);
        Boolean newReady = !currentReady;
        redisGameSessionService.setReady(roomId, userId, newReady);

        Boolean allReady = redisGameSessionService.isAllReady(roomId);
        Long participantCount = redisGameSessionService.getParticipantCount(roomId);
        boolean canStart = allReady && participantCount >= 2;

        // 🔥 Redis Pub/Sub 추가
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "READY_TOGGLED",
                        "roomId", roomId,
                        "userId", userId,
                        "ready", newReady,
                        "canStart", canStart
                )
        );

        return RoomStatusMessage.readyToggled(roomId, userId, newReady, canStart);
    }

    // 🔥 게임 시작 (RoomParticipationService에서 이동)
    public Object processGameStart(Long roomId, Long userId) {
        CommunityRoom room = communityRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));

        // 방장 권한 확인
        if (!room.getUsersIdx().equals(userId)) {
            throw new IllegalArgumentException("방장만 게임을 시작할 수 있습니다.");
        }

        // 게임 상태 검증
        String currentStatus = redisRoomStatusService.getCurrentRoomStatus(roomId);
        if (!"WAITING".equals(currentStatus)) {
            throw new IllegalArgumentException("게임을 시작할 수 없는 방 상태입니다.");
        }

        Long participantCount = redisGameSessionService.getParticipantCount(roomId);
        if (participantCount < 2) {
            throw new IllegalArgumentException("게임 시작을 위해서는 최소 2명의 참가자가 필요합니다.");
        }

        if (!redisGameSessionService.isAllReady(roomId)) {
            throw new IllegalArgumentException("모든 참가자가 준비되지 않았습니다.");
        }

        // 게임 시작 처리
        redisGameSessionService.startGameSession(roomId, room.getCommunityType());
        redisRoomStatusService.updateRoomStatus(roomId, "WAITING", "IN_PROGRESS");

        // game 도메인으로 디스패치
        gameDispatcherService.dispatchGameStart(roomId, room.getCommunityType(), userId);

        // 🔥 Redis Pub/Sub 추가
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "GAME_STARTED",
                        "roomId", roomId,
                        "userId", userId,
                        "gameType", room.getCommunityType()
                )
        );

        return RoomStatusMessage.gameStarted(roomId, userId, room.getCommunityType());
    }

    // 방 설정 수정 (CommunityRoomUpdateService에서 이동)
    public Object processRoomSettingsUpdate(Long roomId, Long userId, Object updateData) {
        // 권한 확인
        CommunityRoom room = communityRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));

        if (!room.getUsersIdx().equals(userId)) {
            throw new IllegalArgumentException("방장만 방 설정을 수정할 수 있습니다.");
        }

        // 🔥 실제 데이터 매핑 및 DB 업데이트
        if (updateData instanceof Map) {
            Map<String, Object> updates = (Map<String, Object>) updateData;

            // RoomUpdateRequest로 변환
            RoomUpdateRequest request = mapToRoomUpdateRequest(updates);

            // Strategy 패턴으로 DB 업데이트
            int communityType = room.getCommunityType();
            RoomUpdateStrategy strategy = strategyFactory.getStrategy(communityType);
            strategy.updateRoom(roomId, userId, request); // ← 이제 실제 데이터로 호출

            log.info("방 설정 DB 업데이트 완료 - roomId: {}", roomId);
        }

        // Redis Pub/Sub로 다른 서버에도 알림
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "ROOM_SETTINGS_UPDATED",
                        "roomId", roomId,
                        "updatedBy", userId,
                        "changes", updateData
                )
        );

        return RoomStatusMessage.roomSettingsUpdated(roomId, userId, updateData);
    }

    // 🔥 새로 추가할 헬퍼 메소드
    private RoomUpdateRequest mapToRoomUpdateRequest(Map<String, Object> updates) {
        RoomUpdateRequest request = new RoomUpdateRequest();

        // 공통 필드들
        if (updates.containsKey("roomTitle")) {
            request.setRoomTitle((String) updates.get("roomTitle"));
        }
        if (updates.containsKey("roomDetail")) {
            request.setRoomDetail((String) updates.get("roomDetail"));
        }
        if (updates.containsKey("password")) {
            request.setPassword((String) updates.get("password"));
        }
        if (updates.containsKey("isPrivate")) {
            request.setIsPrivate((Boolean) updates.get("isPrivate"));
        }

        // 토론방 전용 필드들
        if (updates.containsKey("topicSelectionType")) {
            request.setTopicSelectionType((String) updates.get("topicSelectionType"));
        }
        if (updates.containsKey("debateTopicIdx")) {
            request.setDebateTopicIdx(((Number) updates.get("debateTopicIdx")).longValue());
        }
        if (updates.containsKey("hostPosition")) {
            request.setHostPosition((String) updates.get("hostPosition"));
        }

        // 소개팅방 전용 필드들
        if (updates.containsKey("meetingThemeIdx")) {
            request.setMeetingThemeIdx(((Number) updates.get("meetingThemeIdx")).longValue());
        }

        return request;
    }


    // 🔥 참가자 정보 수정 (ParticipantUpdateService에서 이동)
    public Object processParticipantUpdate(Long roomId, Long userId, Object updateData) {
        // 1. 참가자 여부 확인
        if (!redisGameSessionService.isParticipant(roomId, userId)) {
            throw new IllegalArgumentException("참가하지 않은 방입니다.");
        }

        // 2. 커뮤니티 타입 확인
        CommunityRoom room = communityRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));
        int communityType = room.getCommunityType();
        // 3. 기존 참가자 정보 조회
        Map<Object, Object> participants = redisGameSessionService.getParticipants(roomId);
        Object participantData = participants.get(userId.toString());

        if (!(participantData instanceof Map)) {
            throw new IllegalArgumentException("참가자 데이터를 찾을 수 없습니다.");
        }

        Map<String, Object> participantMap = (Map<String, Object>) participantData;
        // updateData 처리
        if (updateData instanceof Map) {
            Map<String, Object> updates = (Map<String, Object>) updateData;
            // 타입별 수정 처리 (기존 로직)
            switch (communityType) {
                case 1: // 토론방
                case 3: // 뒷담방
                    if (updates.containsKey("monsterId")) {
                        participantMap.put("monsterId", updates.get("monsterId"));
                    }
                    break;
                case 2: // 소개팅방
                    if (updates.containsKey("characterProfile")) {
                        Object profileData = updates.get("characterProfile");
                        // 타입 체크 및 변환
                        CharacterProfile profile = null;
                        if (profileData instanceof Map) {
                            // Map에서 CharacterProfile로 변환
                            Map<String, Object> profileMap = (Map<String, Object>) profileData;
                            profile = CharacterProfile.builder()
                                    .hobby((String) profileMap.get("hobby"))
                                    .values((String) profileMap.get("values"))
                                    .job((String) profileMap.get("job"))
                                    .age((Integer) profileMap.get("age"))
                                    .gender((String) profileMap.get("gender"))
                                    .build();
                        } else if (profileData instanceof CharacterProfileRequest) {
                            // DTO에서 변환
                            profile = CharacterProfile.from((CharacterProfileRequest) profileData);
                        } else {
                            log.warn("지원하지 않는 CharacterProfile 타입: {}", profileData.getClass());
                        }
                        if (profile != null) {
                            participantMap.put("characterProfile", profile);
                            String profileKey = RedisCharacterProfileService
                                    .generateParticipantCharacterKey(roomId, userId);
                            redisCharacterProfileService.saveCharacterProfile(profileKey, profile);
                        }
                    }
                    break;
            }
        }
        // Redis에 수정된 정보 저장
        redisGameSessionService.addParticipant(roomId, userId, participantMap);
        // Redis Pub/Sub로 다른 서버에도 알림 (추가)
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "PARTICIPANT_UPDATED",
                        "roomId", roomId,
                        "userId", userId,
                        "updateData", updateData
                )
        );
        return RoomStatusMessage.participantUpdated(roomId, userId, updateData);
    }

    // 🔥 방 나가기 (REST에서 WebSocket으로 이동)
    public Object processRoomLeave(Long roomId, Long userId) {
        log.info("방 나가기 처리 - 방 ID: {}, 사용자 ID: {}", roomId, userId);

        if (!redisGameSessionService.isParticipant(roomId, userId)) {
            throw new IllegalArgumentException("참가하지 않은 방입니다.");
        }

        // Redis에서 참가자 제거
        redisGameSessionService.removeParticipant(roomId, userId);

        // 소개팅방인 경우 캐릭터 프로필 삭제
        CommunityRoom room = communityRoomRepository.findById(roomId).orElse(null);
        if (room != null && room.getCommunityType() == 2) {
            String participantKey = RedisCharacterProfileService
                    .generateParticipantCharacterKey(roomId, userId);
            redisCharacterProfileService.deleteCharacterProfile(participantKey);
        }

        // 상태 변경 로직
        String currentStatus = redisRoomStatusService.getCurrentRoomStatus(roomId);
        String newStatus = currentStatus;
        Long remainingPlayers = redisGameSessionService.getParticipantCount(roomId);

        if (remainingPlayers < 2 && "IN_PROGRESS".equals(currentStatus)) {
            newStatus = "WAITING";
            redisRoomStatusService.updateRoomStatus(roomId, currentStatus, newStatus);
        }

        String nickname = userService.getNickname(userId);

        // 🔥 Redis Pub/Sub로 다른 서버에도 알림
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "PARTICIPANT_LEFT",
                        "roomId", roomId,
                        "userId", userId,
                        "nickname", nickname,
                        "remainingPlayers", remainingPlayers.intValue(),
                        "newStatus", newStatus
                )
        );

        return RoomStatusMessage.participantLeft(roomId, userId, nickname,
                remainingPlayers.intValue(), newStatus);
    }

    // 🔥 방 삭제 (REST에서 WebSocket으로 이동)
    public Object processRoomDelete(Long roomId, Long userId) {
        log.info("방 삭제 처리 - 방 ID: {}, 사용자 ID: {}", roomId, userId);

        // 방장 권한 확인
        CommunityRoom room = communityRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));

        if (!room.getUsersIdx().equals(userId)) {
            throw new IllegalArgumentException("방장만 방을 삭제할 수 있습니다.");
        }

        // 🔥 기존 CommunityRoomDeletionService 활용 (필요시 생성)
        // 또는 여기서 직접 처리

        // 1. 관련 테이블들 삭제/비활성화
        int communityType = room.getCommunityType();

        if (communityType == 1) { // 토론방
            roomDebateRepository.deleteByCommunityRoomIdx(roomId);
        } else if (communityType == 2) { // 소개팅방
            roomMeetingRepository.deleteByCommunityRoomIdx(roomId);
        }

        // 방 비활성화
        room.setIsActive(false);
        communityRoomRepository.save(room);

        // Redis 데이터 정리
        redisGameSessionService.clearSessionData(roomId);
        redisRoomStatusService.clearRoomStatusData(roomId);

        // 🔥 Redis Pub/Sub로 다른 서버에도 알림 (추가!)
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "ROOM_DELETED",
                        "roomId", roomId,
                        "deletedBy", userId,
                        "reason", "HOST_DELETED"
                )
        );


        return RoomStatusMessage.roomDeleted(roomId, userId);
    }

}