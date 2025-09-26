package com.example.chatbotpet.backend.domain.community.websocket.service;

import com.example.chatbotpet.backend.common.websocket.service.GlobalWebSocketService;
import com.example.chatbotpet.backend.domain.community.dto.request.CharacterProfileRequest;
import com.example.chatbotpet.backend.domain.community.dto.request.RoomUpdateRequest;
import com.example.chatbotpet.backend.domain.community.entity.*;
import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.*;
import com.example.chatbotpet.backend.domain.monster.entity.UserMonsters;
import com.example.chatbotpet.backend.domain.monster.repository.UserMonstersRepository;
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
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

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
    private final DebateTopicsRepository debateTopicsRepository;
    private final MeetingThemeRepository meetingThemeRepository;
    private final UserMonstersRepository userMonstersRepository;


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

        // 참가자 스냅샷 및 호스트 몬스터 정보 구성
        Map<String, Object> participants = buildAllParticipantsInfo(roomId);
        // 참가자별 필수 필드 보강: monsterName/type/level 누락 시 채워넣기
        try {
            for (Map.Entry<String, Object> e : participants.entrySet()) {
                if (!(e.getValue() instanceof Map)) continue;
                @SuppressWarnings("unchecked")
                Map<String, Object> p = (Map<String, Object>) e.getValue();
                Object mIdObj = p.get("monsterId");
                if (mIdObj == null) continue;
                Long mId = null;
                try { mId = Long.parseLong(mIdObj.toString()); } catch (Exception ignore) {}
                boolean needFetch = (p.get("monsterName") == null || p.get("type") == null || p.get("level") == null);
                if (mId != null && needFetch) {
                    com.example.chatbotpet.backend.domain.monster.entity.UserMonsters mm =
                            userMonstersRepository.findById(mId).orElse(null);
                    if (mm != null) {
                        p.putIfAbsent("monsterName", mm.getMonsterName());
                        p.putIfAbsent("type", mm.getType());
                        p.putIfAbsent("level", mm.getLevel());
                    }
                }
            }
        } catch (Exception ex) {
            log.warn("participants 보강 중 오류: {}", ex.getMessage());
        }
        Map<String, Object> hostMonster = new java.util.HashMap<>();
        try {
            if (room.getHostMonstersIdx() != null) {
                com.example.chatbotpet.backend.domain.monster.entity.UserMonsters m =
                        userMonstersRepository.findById(room.getHostMonstersIdx()).orElse(null);
                if (m != null) {
                    hostMonster.put("monsterId", room.getHostMonstersIdx());
                    hostMonster.put("monsterName", m.getMonsterName());
                    hostMonster.put("type", m.getType());
                    hostMonster.put("level", m.getLevel());
                }
            }
        } catch (Exception e) {
            log.warn("GAME_STARTED 호스트 몬스터 조회 실패: {}", e.getMessage());
        }

        // 커뮤니티 타입별 GAME_STARTED 페이로드 구성
        if (room.getCommunityType() == 1) { // 토론방: participants만 포함
            webSocketRedisTemplate.convertAndSend("room.status",
                    Map.of(
                            "type", "GAME_STARTED",
                            "roomId", roomId,
                            "userId", userId,
                            "participants", participants
                    )
            );
            return RoomStatusMessage.gameStartedDebate(roomId, userId, participants);
        } else if (room.getCommunityType() == 2) { // 소개팅방: participants만 포함(내부에 characterProfile 포함)
            webSocketRedisTemplate.convertAndSend("room.status",
                    Map.of(
                            "type", "GAME_STARTED",
                            "roomId", roomId,
                            "userId", userId,
                            "participants", participants
                    )
            );
            return RoomStatusMessage.gameStartedDating(roomId, userId, participants);
        } else {
            // 기타 타입은 호환성 위해 확장 페이로드 유지
            webSocketRedisTemplate.convertAndSend("room.status",
                    Map.of(
                            "type", "GAME_STARTED",
                            "roomId", roomId,
                            "userId", userId,
                            "participants", participants
                    )
            );
            return RoomStatusMessage.gameStartedDebate(roomId, userId, participants);
        }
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

        // DB에서 최신 정보 조회해서 전체 정보 전달
        Map<String, Object> fullRoomInfo = buildFullRoomInfo(roomId);
        log.info("업데이트 후 fullRoomInfo: {}", fullRoomInfo);

        // changes 정규화: hostCharacterProfile을 항상 Map으로, 편의 alias 추가
        Object normalizedChanges = updateData;
        if (updateData instanceof Map) {
            try {
                normalizedChanges = normalizeRoomSettingsChanges((Map<String, Object>) updateData, fullRoomInfo);
            } catch (Exception e) {
                log.warn("changes 정규화 중 오류 발생: {}", e.getMessage());
            }
        }

        // 전체 참가자 스냅샷 구성
        Map<String, Object> allParticipants = buildAllParticipantsInfo(roomId);

        // Redis Pub/Sub로 다른 서버에도 알림 (스냅샷 포함)
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "ROOM_SETTINGS_UPDATED",
                        "roomId", roomId,
                        "updatedBy", userId,
                        "changes", normalizedChanges,
                        "fullRoomInfo", fullRoomInfo,
                        "allParticipants", allParticipants
                )
        );

        return RoomStatusMessage.roomSettingsUpdatedWithSnapshot(roomId, userId, normalizedChanges, fullRoomInfo, allParticipants);
    }

    // 🔥 새로 추가할 헬퍼 메소드
    private RoomUpdateRequest mapToRoomUpdateRequest(Map<String, Object> updates) {
        RoomUpdateRequest request = new RoomUpdateRequest();

        // 호스트 몬스터 ID 매핑 추가
        if (updates.containsKey("hostMonstersIdx")) {
            request.setHostMonstersIdx(((Number) updates.get("hostMonstersIdx")).longValue());
        }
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

        // 🔥 소개팅방 호스트 캐릭터 프로필 매핑 추가
        if (updates.containsKey("hostCharacterProfile")) {
            Object profileData = updates.get("hostCharacterProfile");
            if (profileData instanceof Map) {
                Map<String, Object> profileMap = (Map<String, Object>) profileData;
                CharacterProfileRequest profileRequest = new CharacterProfileRequest();
                profileRequest.setHobby((String) profileMap.get("hobby"));
                profileRequest.setValues((String) profileMap.get("values"));
                profileRequest.setJob((String) profileMap.get("job"));
                profileRequest.setAge((Integer) profileMap.get("age"));
                profileRequest.setGender((String) profileMap.get("gender"));
                request.setHostCharacterProfile(profileRequest);
            }
        }
        return request;
    }

    // 🔥 새로 추가: 방 설정 변경의 changes를 항상 JSON 직렬화 가능한 형태로 정규화
    private Map<String, Object> normalizeRoomSettingsChanges(Map<String, Object> updates, Map<String, Object> fullRoomInfo) {
        Map<String, Object> result = new HashMap<>(updates);

        // hostCharacterProfile을 항상 Map으로 변환
        if (result.containsKey("hostCharacterProfile")) {
            Object profileObj = result.get("hostCharacterProfile");
            Map<String, Object> profileMap = new HashMap<>();
            if (profileObj instanceof CharacterProfile) {
                CharacterProfile cp = (CharacterProfile) profileObj;
                profileMap.put("hobby", cp.getHobby() != null ? cp.getHobby() : "");
                profileMap.put("values", cp.getValues() != null ? cp.getValues() : "");
                profileMap.put("job", cp.getJob() != null ? cp.getJob() : "");
                profileMap.put("age", cp.getAge() != null ? cp.getAge() : 0);
                profileMap.put("gender", cp.getGender() != null ? cp.getGender() : "");
                result.put("hostCharacterProfile", profileMap);
            } else if (profileObj instanceof CharacterProfileRequest) {
                CharacterProfileRequest req = (CharacterProfileRequest) profileObj;
                profileMap.put("hobby", req.getHobby() != null ? req.getHobby() : "");
                profileMap.put("values", req.getValues() != null ? req.getValues() : "");
                profileMap.put("job", req.getJob() != null ? req.getJob() : "");
                profileMap.put("age", req.getAge() != null ? req.getAge() : 0);
                profileMap.put("gender", req.getGender() != null ? req.getGender() : "");
                result.put("hostCharacterProfile", profileMap);
            } else if (profileObj instanceof Map) {
                // 이미 Map이면 그대로 두되, 키 타입을 String으로 강제
                Map<?, ?> src = (Map<?, ?>) profileObj;
                for (Map.Entry<?, ?> entry : src.entrySet()) {
                    String k = String.valueOf(entry.getKey());
                    Object v = entry.getValue();
                    profileMap.put(k, v);
                }
                result.put("hostCharacterProfile", profileMap);
            }
        }

        // 편의 alias 추가: 프론트 일관성 보조 (선택적)
        // hostMonstersIdx -> hostMonsterId (fullRoomInfo의 키와 맞춤)
        if (result.containsKey("hostMonstersIdx") && !result.containsKey("hostMonsterId")) {
            Object v = result.get("hostMonstersIdx");
            result.put("hostMonsterId", v);
        }
        // meetingThemeIdx -> meetingThemeId
        if (result.containsKey("meetingThemeIdx") && !result.containsKey("meetingThemeId")) {
            Object v = result.get("meetingThemeIdx");
            result.put("meetingThemeId", v);
        }
        // meetingThemeName이 없고 fullRoomInfo에 있으면 보조로 추가
        if (!result.containsKey("meetingThemeName") && fullRoomInfo != null && fullRoomInfo.get("meetingThemeName") != null) {
            result.put("meetingThemeName", fullRoomInfo.get("meetingThemeName"));
        }

        return result;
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
        log.info("=== 참가자 정보 수정 디버깅 시작 ===");
        log.info("roomId: {}, userId: {}, communityType: {}", roomId, userId, communityType);
        log.info("받은 updateData: {}", updateData);
        log.info("updateData 클래스: {}", updateData != null ? updateData.getClass().getName() : "null");

        // 3. 기존 참가자 정보 조회
        Map<Object, Object> participants = redisGameSessionService.getParticipants(roomId);
        Object participantData = participants.get(userId.toString());

        if (!(participantData instanceof Map)) {
            throw new IllegalArgumentException("참가자 데이터를 찾을 수 없습니다.");
        }

        Map<String, Object> participantMap = (Map<String, Object>) participantData;

        log.info("기존 participantMap: {}", participantMap);

        // updateData 처리
        if (updateData instanceof Map) {
            Map<String, Object> updates = (Map<String, Object>) updateData;
            log.info("updates Map: {}", updates);

            // normalizedChanges: 클라이언트 편의를 위해 변화된 파생 필드 포함
            Map<String, Object> normalizedChanges = new HashMap<>(updates);

            // 타입별 수정 처리 (기존 로직 + 몬스터 정보 갱신)
            switch (communityType) {
                case 1: // 토론방
                case 3: // 뒷담방
                    if (updates.containsKey("monsterId")) {
                        Long newMonsterId = null;
                        Object mid = updates.get("monsterId");
                        try {
                            if (mid instanceof Number) newMonsterId = ((Number) mid).longValue();
                            else if (mid != null) newMonsterId = Long.parseLong(mid.toString());
                        } catch (Exception ignore) {}

                        if (newMonsterId != null) {
                            participantMap.put("monsterId", newMonsterId);
                            try {
                                UserMonsters m = userMonstersRepository.findById(newMonsterId).orElse(null);
                                if (m != null) {
                                    participantMap.put("monsterName", m.getMonsterName());
                                    participantMap.put("type", m.getType());
                                    participantMap.put("level", m.getLevel());

                                    normalizedChanges.put("monsterName", m.getMonsterName());
                                    normalizedChanges.put("type", m.getType());
                                    normalizedChanges.put("level", m.getLevel());
                                }
                            } catch (Exception e) {
                                log.warn("몬스터 정보 갱신 실패: {}", e.getMessage());
                            }
                        }
                    }
                    break;
                case 2: // 소개팅방
                    // 몬스터 변경 처리 (소개팅방도 동일하게 반영)
                    if (updates.containsKey("monsterId")) {
                        Long newMonsterId = null;
                        Object mid = updates.get("monsterId");
                        try {
                            if (mid instanceof Number) newMonsterId = ((Number) mid).longValue();
                            else if (mid != null) newMonsterId = Long.parseLong(mid.toString());
                        } catch (Exception ignore) {}

                        if (newMonsterId != null) {
                            participantMap.put("monsterId", newMonsterId);
                            try {
                                UserMonsters m = userMonstersRepository.findById(newMonsterId).orElse(null);
                                if (m != null) {
                                    participantMap.put("monsterName", m.getMonsterName());
                                    participantMap.put("type", m.getType());
                                    participantMap.put("level", m.getLevel());

                                    normalizedChanges.put("monsterName", m.getMonsterName());
                                    normalizedChanges.put("type", m.getType());
                                    normalizedChanges.put("level", m.getLevel());
                                }
                            } catch (Exception e) {
                                log.warn("몬스터 정보 갱신 실패(소개팅): {}", e.getMessage());
                            }
                        }
                    }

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
                            // changes.characterProfile도 Map으로 정규화
                            Map<String, Object> cpMap = new java.util.HashMap<>();
                            cpMap.put("hobby", profile.getHobby() != null ? profile.getHobby() : "");
                            cpMap.put("values", profile.getValues() != null ? profile.getValues() : "");
                            cpMap.put("job", profile.getJob() != null ? profile.getJob() : "");
                            cpMap.put("age", profile.getAge() != null ? profile.getAge() : 0);
                            cpMap.put("gender", profile.getGender() != null ? profile.getGender() : "");
                            normalizedChanges.put("characterProfile", cpMap);
                        }
                    }
                    break;
            }
            // updates에 몬스터ID 변경이 없는 경우라도, 다른 타입에서 필요 시 확장 가능

            // 이후 브로드캐스트에 사용할 updateData를 정규화된 값으로 교체
            updateData = normalizedChanges;
        }
        log.info("Redis에 participantMap 저장: {}", participantMap);
        // Redis에 수정된 정보 저장
        redisGameSessionService.addParticipant(roomId, userId, participantMap);

        // 🔥 업데이트 후 전체 참가자 정보 조회
        Map<String, Object> allParticipants = buildAllParticipantsInfo(roomId);

        // Redis Pub/Sub로 다른 서버에도 알림 (추가)
        webSocketRedisTemplate.convertAndSend("room.status",
                Map.of(
                        "type", "PARTICIPANT_UPDATED",
                        "roomId", roomId,
                        "userId", userId,
                        "changes", updateData,
                        "allParticipants",allParticipants
                )
        );
        return RoomStatusMessage.participantUpdatedWithFullInfo(roomId, userId, updateData , allParticipants);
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


    // 🔥 새로 추가: 전체 방 정보 구성
    private Map<String, Object> buildFullRoomInfo(Long roomId) {
        CommunityRoom room = communityRoomRepository.findById(roomId).orElse(null);
        if (room == null) return Map.of();

        Map<String, Object> roomInfo = new HashMap<>();

        // 기본 방 정보
        roomInfo.put("roomId", room.getIdx());
        roomInfo.put("roomTitle", room.getRoomTitle());
        roomInfo.put("roomDetail", room.getRoomDetail());
        roomInfo.put("isPrivate", room.getIsPrivate());
        roomInfo.put("communityType", room.getCommunityType());
        roomInfo.put("hostUserId", room.getUsersIdx());
        roomInfo.put("hostMonsterId", room.getHostMonstersIdx());

        // 🔥 호스트 몬스터 상세 정보 추가 (이름, 타입, 레벨)
        try {
            if (room.getHostMonstersIdx() != null) {
                UserMonsters hostMonster = userMonstersRepository.findById(room.getHostMonstersIdx()).orElse(null);
                if (hostMonster != null) {
                    roomInfo.put("hostMonsterName", hostMonster.getMonsterName());
                    roomInfo.put("hostType", hostMonster.getType());
                    roomInfo.put("hostLevel", hostMonster.getLevel());
                }
            }
        } catch (Exception e) {
            log.warn("호스트 몬스터 상세 조회 실패: {}", e.getMessage());
        }

        // 커뮤니티 타입별 상세 정보
        int communityType = room.getCommunityType();

        if (communityType == 1) { // 토론방
            addDebateInfoToRoomInfo(roomInfo, roomId);
        } else if (communityType == 2) { // 소개팅방
            addDatingInfoToRoomInfo(roomInfo, roomId);
        }

        return roomInfo;
    }

    // 토론 정보 추가
    private void addDebateInfoToRoomInfo(Map<String, Object> roomInfo, Long roomId) {
        Optional<RoomDebate> roomDebateOpt = roomDebateRepository.findByCommunityRoomIdx(roomId);

        if (roomDebateOpt.isPresent()) {
            RoomDebate roomDebate = roomDebateOpt.get();

            // 토론 기본 정보
            roomInfo.put("debateMode", roomDebate.getDebateMode());
            roomInfo.put("topicSelectionType", roomDebate.getTopicSelectionType());
            roomInfo.put("hostPosition", roomDebate.getHostPosition());

            // 🔥 토론 주제 상세 정보 추가
            if (roomDebate.getDebateTopicIdx() != null) {
                Optional<DebateTopics> topicOpt = debateTopicsRepository.findById(roomDebate.getDebateTopicIdx());
                if (topicOpt.isPresent()) {
                    DebateTopics topic = topicOpt.get();
                    Map<String, Object> topicInfo = Map.of(
                            "topicId", topic.getIdx(),
                            "topicTitle", topic.getTopicTitle(),
                            "positionA", topic.getPositionA(),
                            "positionB", topic.getPositionB()
                    );
                    roomInfo.put("debateTopic", topicInfo);
                }
            }
        }
    }

    // 소개팅 정보 추가
    private void addDatingInfoToRoomInfo(Map<String, Object> roomInfo, Long roomId) {
        Optional<RoomMeeting> roomMeetingOpt = roomMeetingRepository.findByCommunityRoomIdx(roomId);

        if (roomMeetingOpt.isPresent()) {
            RoomMeeting roomMeeting = roomMeetingOpt.get();
            roomInfo.put("meetingThemeId", roomMeeting.getMeetingThemeIdx());

            // 테마 이름도 조회
            Optional<MeetingTheme> themeOpt = meetingThemeRepository.findById(roomMeeting.getMeetingThemeIdx());
            if (themeOpt.isPresent()) {
                roomInfo.put("meetingThemeName", themeOpt.get().getThemeName());
            }
        }

        // 🔥 호스트 캐릭터 프로필 - 수정된 방식
        // 방 정보에서 호스트 사용자 ID 가져오기
        Long hostUserId = (Long) roomInfo.get("hostUserId");

        log.info("=== 호스트 프로필 조회 시작 ===");
        log.info("roomId: {}, hostUserId: {}", roomId, hostUserId);

        // participants에서 호스트 정보 조회
        Map<Object, Object> participants = redisGameSessionService.getParticipants(roomId);
        Map<String, Object> allCharacterProfiles = new HashMap<>();

        // 모든 참가자 순회
        for (Map.Entry<Object, Object> entry : participants.entrySet()) {
            String userId = entry.getKey().toString();
            Object participantData = entry.getValue();

            log.info("참가자 {} 처리 중: {}", userId, participantData);

            if (participantData instanceof Map) {
                Map<String, Object> participantMap = (Map<String, Object>) participantData;
                Object characterProfile = participantMap.get("characterProfile");

                if (characterProfile instanceof CharacterProfile) {
                    CharacterProfile cp = (CharacterProfile) characterProfile;

                    // Map으로 변환
                    Map<String, Object> profileMap = new HashMap<>();
                    profileMap.put("hobby", cp.getHobby() != null ? cp.getHobby() : "");
                    profileMap.put("values", cp.getValues() != null ? cp.getValues() : "");
                    profileMap.put("job", cp.getJob() != null ? cp.getJob() : "");
                    profileMap.put("age", cp.getAge() != null ? cp.getAge() : 0);
                    profileMap.put("gender", cp.getGender() != null ? cp.getGender() : "");

                    // 역할 구분 (호스트 vs 참가자)
                    String role = userId.equals(hostUserId.toString()) ? "host" : "participant";
                    profileMap.put("role", role);

                    allCharacterProfiles.put(userId, profileMap);
                    log.info("사용자 {} 프로필 변환 완료 ({}): {}", userId, role, profileMap);
                }
            }
        }

        // 🔥 호스트 프로필만 별도로 (기존 호환성 유지)
        Object hostProfile = allCharacterProfiles.get(hostUserId.toString());
        if (hostProfile != null) {
            roomInfo.put("hostCharacterProfile", hostProfile);
        } else {
            // 기본값
            Map<String, Object> emptyProfile = new HashMap<>();
            emptyProfile.put("hobby", "");
            emptyProfile.put("values", "");
            emptyProfile.put("job", "");
            emptyProfile.put("age", 0);
            emptyProfile.put("gender", "");
            emptyProfile.put("role", "host");
            roomInfo.put("hostCharacterProfile", emptyProfile);
        }

        // 🔥 모든 참가자 프로필 (새로 추가)
        roomInfo.put("allCharacterProfiles", allCharacterProfiles);

        log.info("총 {}명의 캐릭터 프로필 조회 완료", allCharacterProfiles.size());
        log.info("=== 소개팅방 참가자 프로필 조회 끝 ===");
    }

    // 🔥 새로 추가: 전체 참가자 정보 구성
    private Map<String, Object> buildAllParticipantsInfo(Long roomId) {
        Map<Object, Object> participants = redisGameSessionService.getParticipants(roomId);
        Map<String, Object> result = new HashMap<>();

        for (Map.Entry<Object, Object> entry : participants.entrySet()) {
            String userId = entry.getKey().toString();
            Object participantData = entry.getValue();

            if (participantData instanceof Map) {
                Map<String, Object> participantMap = (Map<String, Object>) participantData;

                // CharacterProfile 객체를 Map으로 변환 (JSON 직렬화 문제 해결)
                if (participantMap.containsKey("characterProfile")) {
                    Object profile = participantMap.get("characterProfile");
                    if (profile instanceof CharacterProfile) {
                        CharacterProfile cp = (CharacterProfile) profile;
                        Map<String, Object> profileMap = Map.of(
                                "hobby", cp.getHobby() != null ? cp.getHobby() : "",
                                "values", cp.getValues() != null ? cp.getValues() : "",
                                "job", cp.getJob() != null ? cp.getJob() : "",
                                "age", cp.getAge() != null ? cp.getAge() : 0,
                                "gender", cp.getGender() != null ? cp.getGender() : ""
                        );
                        participantMap.put("characterProfile", profileMap);
                    }
                }

                result.put(userId, participantMap);
            }
        }

        return result;
    }

}