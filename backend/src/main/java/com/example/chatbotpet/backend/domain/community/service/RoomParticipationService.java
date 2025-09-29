package com.example.chatbotpet.backend.domain.community.service;

import com.example.chatbotpet.backend.common.websocket.service.GlobalWebSocketService;
import com.example.chatbotpet.backend.domain.community.dto.request.JoinRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.JoinRoomDetail;
import com.example.chatbotpet.backend.domain.community.dto.response.JoinRoomResponse;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import com.example.chatbotpet.backend.domain.community.websocket.dto.RoomStatusMessage;
import com.example.chatbotpet.backend.domain.monster.entity.UserMonsters;
import com.example.chatbotpet.backend.domain.monster.repository.UserMonstersRepository;
import com.example.chatbotpet.backend.domain.user.service.UserService;
import lombok.AllArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.Map;

/**
 * Redis 기반 게임방 참가/준비/시작 서비스
 */

@Service
@Slf4j
@AllArgsConstructor
public class RoomParticipationService {

    private final CommunityRoomRepository communityRoomRepository;
    private final RedisGameSessionService redisGameSessionService;
    private final RedisRoomStatusService redisRoomStatusService;
    private final RedisCharacterProfileService redisCharacterProfileService;
    private final AgeValidationService ageValidationService;
    private final GlobalWebSocketService globalWebSocketService;
    private final UserService userService;
    private final UserMonstersRepository userMonstersRepository;

//    public RoomParticipationService(CommunityRoomRepository communityRoomRepository,
//                                    RedisGameSessionService redisGameSessionService,
//                                    RedisRoomStatusService redisRoomStatusService,
//                                    RedisCharacterProfileService redisCharacterProfileService,
//                                    AgeValidationService ageValidationService,
//                                    GlobalWebSocketService globalWebSocketService,
//                                    UserService userService) {
//
//        this.communityRoomRepository = communityRoomRepository;
//        this.redisGameSessionService = redisGameSessionService;
//        this.redisRoomStatusService = redisRoomStatusService;
//        this.redisCharacterProfileService = redisCharacterProfileService;
//        this.ageValidationService = ageValidationService;
//        this.globalWebSocketService = globalWebSocketService;
//        this.userService = userService;
//    }

    /**
     * UserService를 통한 사용자명 조회
     */
    private String getNickname(Long userId) {
        return userService.getNickname(userId); // nickname 사용 (더 친근함)
        // 또는 return userService.getUsername(userId); // username 사용
    }
    
    // 방 참가 + 실시간 알림
    public JoinRoomResponse joinRoom(Long roomId, JoinRoomRequest request, Long currentUserId) {

        log.info("방 참가 요청 - 방 ID: {}, 사용자 ID: {}", roomId, currentUserId);

        //추가
        UserMonsters monster = userMonstersRepository.findById(request.getParticipantMonstersIdx())
                .orElseThrow(() -> new IllegalArgumentException("몬스터를 찾을 수 없습니다."));
        String userNickname = getNickname(currentUserId);

        // 1. 방 존재 및 상태 확인
        CommunityRoom room = communityRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));

        // 1.5추가 . 방 상세 정보 조회
        JoinRoomDetail roomDetail = communityRoomRepository.findRoomDetailForJoin(roomId)
                .orElseThrow(() -> new IllegalArgumentException("방 상세 정보를 찾을 수 없습니다."));


        String currentStatus = redisRoomStatusService.getCurrentRoomStatus(roomId);
        if (!"WAITING".equals(currentStatus)) {
            throw new IllegalArgumentException("참가할 수 없는 방 상태입니다. 현재 상태: " + currentStatus);
        }

        // 1.7 비밀방 비밀번호 검증
        if (Boolean.TRUE.equals(room.getIsPrivate())) {
            String providedPassword = request.getPassword();
            String roomPassword = room.getPassword();
            if (roomPassword == null || roomPassword.isBlank()) {
                log.warn("비밀방인데 저장된 비밀번호가 없습니다. roomId={}", roomId);
                throw new IllegalArgumentException("방 설정에 문제가 있어 참가할 수 없습니다.");
            }
            if (providedPassword == null || providedPassword.isBlank()) {
                throw new IllegalArgumentException("비밀방 비밀번호가 필요합니다.");
            }
            if (!roomPassword.equals(providedPassword)) {
                throw new IllegalArgumentException("비밀번호가 일치하지 않습니다.");
            }
        }

        // 2. 중복 참가 확인
        if (redisGameSessionService.isParticipant(roomId, currentUserId)) {
            throw new IllegalArgumentException("이미 참가한 방입니다.");
        }

        // 3. 정원 확인
        Long currentPlayers = redisGameSessionService.getParticipantCount(roomId);
        if (currentPlayers >= 2) {
            throw new IllegalArgumentException("방이 가득 찼습니다.");
        }

        // 4. 소개팅방 나이 제한 검증
        if (room.getCommunityType() == 2 && request.getCharacterProfile() != null) {
            ageValidationService.validateAgeRestriction(roomId,
                    request.getCharacterProfile().getAge());
        }

        // 5. 참가자 정보 구성
        Map<String, Object> participantData = new HashMap<>();
        participantData.put("userId", currentUserId);
        participantData.put("monsterId", request.getParticipantMonstersIdx());
        participantData.put("monsterName", monster.getMonsterName());
        participantData.put("type", monster.getType());
        participantData.put("level", monster.getLevel());
        participantData.put("userNickname", userNickname);
        participantData.put("joinedAt", LocalDateTime.now().toString());

        // 소개팅방인 경우 캐릭터 프로필 추가
        if (room.getCommunityType() == 2 && request.getCharacterProfile() != null) {
            CharacterProfile characterProfile = CharacterProfile.from(request.getCharacterProfile());
            participantData.put("characterProfile", characterProfile);

            String participantKey = RedisCharacterProfileService
                    .generateParticipantCharacterKey(roomId, currentUserId);
            redisCharacterProfileService.saveCharacterProfile(participantKey, characterProfile);
        }

        // 6. Redis에 참가자 추가
        redisGameSessionService.addParticipant(roomId, currentUserId, participantData);

        // 7. 준비 상태 초기화
        redisGameSessionService.setReady(roomId, currentUserId, false);

        // 실시간 알림(websocket): 방 전체에 새 참가자 입장 알림
        Long updatedPlayerCount  = redisGameSessionService.getParticipantCount(roomId);
        String nickname = getNickname(currentUserId);

        // 참가자 상세 정보(메시지용) 구성: 직렬화 친화적으로 변환
        Map<String, Object> participantForMsg = new HashMap<>();
        participantForMsg.put("userId", currentUserId);
        participantForMsg.put("userName", nickname);
        participantForMsg.put("monsterId", request.getParticipantMonstersIdx());
        participantForMsg.put("monsterName", monster.getMonsterName());
        participantForMsg.put("type", monster.getType());
        participantForMsg.put("level", monster.getLevel());
        if (room.getCommunityType() == 2) {
            Object cpObj = participantData.get("characterProfile");
            if (cpObj instanceof CharacterProfile) {
                CharacterProfile cp = (CharacterProfile) cpObj;
                Map<String, Object> cpMap = new HashMap<>();
                cpMap.put("hobby", cp.getHobby() != null ? cp.getHobby() : "");
                cpMap.put("values", cp.getValues() != null ? cp.getValues() : "");
                cpMap.put("job", cp.getJob() != null ? cp.getJob() : "");
                cpMap.put("age", cp.getAge() != null ? cp.getAge() : 0);
                cpMap.put("gender", cp.getGender() != null ? cp.getGender() : "");
                participantForMsg.put("characterProfile", cpMap);
            }
        }

        // 전체 참가자 스냅샷 구성
        Map<String, Object> allParticipants = buildAllParticipantsInfo(roomId);

        RoomStatusMessage joinMessage = RoomStatusMessage.participantJoinedWithSnapshot(
                roomId, currentUserId, nickname, updatedPlayerCount.intValue(), participantForMsg, allParticipants
        );
        globalWebSocketService.broadcastToRoom(roomId, joinMessage);

        // 호스트 정보 구성 (REST 응답에 포함)
        Long hostUserId = room.getUsersIdx();
        String hostNickname = getNickname(hostUserId);
        UserMonsters hostMonster = userMonstersRepository.findById(room.getHostMonstersIdx())
                .orElse(null);

        Integer hostType = null;
        Integer hostLevel = null;
        String hostMonsterName = null;
        if (hostMonster != null) {
            hostType = hostMonster.getType();
            hostLevel = hostMonster.getLevel();
            hostMonsterName = hostMonster.getMonsterName();
        }

        java.util.Map<String, Object> hostCharacterProfile = null;
        if (room.getCommunityType() == 2) {
            String hostKey = RedisCharacterProfileService.generateHostCharacterKey(roomId);
            CharacterProfile hostCp = redisCharacterProfileService.getCharacterProfile(hostKey);
            if (hostCp != null) {
                hostCharacterProfile = new java.util.HashMap<>();
                hostCharacterProfile.put("hobby", hostCp.getHobby() != null ? hostCp.getHobby() : "");
                hostCharacterProfile.put("values", hostCp.getValues() != null ? hostCp.getValues() : "");
                hostCharacterProfile.put("job", hostCp.getJob() != null ? hostCp.getJob() : "");
                hostCharacterProfile.put("age", hostCp.getAge() != null ? hostCp.getAge() : 0);
                hostCharacterProfile.put("gender", hostCp.getGender() != null ? hostCp.getGender() : "");
            }
        }

        return JoinRoomResponse.builder()
                .success(true)
                .message("방 참가가 완료되었습니다.")
                .roomIdx(roomId)
                .joinedAt(LocalDateTime.now())
                .gameStatus(currentStatus)
                .currentPlayers(updatedPlayerCount.intValue())
                .maxPlayers(2)
                .canStart(false)
                // 방 상세 정보 추가
                .roomTitle(roomDetail.getRoomTitle())
                .roomType(roomDetail.getRoomType())
                .topicTitle(roomDetail.getTopicTitle())
                .positionA(roomDetail.getPositionA())
                .positionB(roomDetail.getPositionB())
                .hostPosition(roomDetail.getHostPosition())
                .meetingTheme(roomDetail.getMeetingTheme())
                // 호스트 즉시 렌더링용 정보
                .hostUserId(hostUserId)
                .hostNickname(hostNickname)
                .hostMonsterId(room.getHostMonstersIdx())
                .hostMonsterName(hostMonsterName)
                .hostType(hostType)
                .hostLevel(hostLevel)
                .hostCharacterProfile(hostCharacterProfile)
                .build();
    }
//
//    // 방 나가기 + 실시간 알림(소켓)
//    public void leaveRoom(Long roomId, Long currentUserId) {
//
//        log.info("방 나가기 요청 - 방 ID: {}, 사용자 ID: {}", roomId, currentUserId);
//
//        if (!redisGameSessionService.isParticipant(roomId, currentUserId)) {
//            throw new IllegalArgumentException("참가하지 않은 방입니다.");
//        }
//
//        // redis 에서 참가자 제거
//        redisGameSessionService.removeParticipant(roomId, currentUserId);
//
//
//        // 소개팅방인 경우 캐릭터 프로필 삭제
//        CommunityRoom room = communityRoomRepository.findById(roomId).orElse(null);
//        if (room != null && room.getCommunityType() == 2) {
//            String participantKey = RedisCharacterProfileService
//                    .generateParticipantCharacterKey(roomId, currentUserId);
//            redisCharacterProfileService.deleteCharacterProfile(participantKey);
//        }
//
//        // 상태 변경 로직 (Redis 연동)
//        String currentStatus = redisRoomStatusService.getCurrentRoomStatus(roomId);
//        String newStatus = currentStatus;
//
//        // 참가자가 줄어들면 상태를 WAITING으로
//        Long remainingPlayers = redisGameSessionService.getParticipantCount(roomId);
//        if (remainingPlayers < 2 && "IN_PROGRESS".equals(currentStatus)) {
//            newStatus = "WAITING";
//            redisRoomStatusService.updateRoomStatus(roomId, currentStatus, newStatus);
//            log.info("참가자 부족으로 상태 변경: {} → {}", currentStatus, newStatus);
//        }
//
//        // 실시간 알림 : 참가자 퇴장 및 모집 상태 변경 알림
//        String nickname = getNickname(currentUserId); // UserService 사용
//        RoomStatusMessage leaveMessage = RoomStatusMessage.participantLeft(
//                roomId, currentUserId, nickname, remainingPlayers.intValue(), newStatus
//        );
//        globalWebSocketService.broadcastToRoom(roomId, leaveMessage);
//    }
//
//    /**
//     * 준비 상태 토글 + 실시간 알림
//     * 🔥 WebSocket 알림 추가
//     */
//    public Map<String, Object> toggleReady(Long roomId, Long currentUserId) {
//
//        if (!redisGameSessionService.isParticipant(roomId, currentUserId)) {
//            throw new IllegalArgumentException("참가하지 않은 방입니다.");
//        }
//
//        Boolean currentReady = redisGameSessionService.isReady(roomId, currentUserId);
//        Boolean newReady = !currentReady;
//
//        redisGameSessionService.setReady(roomId, currentUserId, newReady);
//
//        Boolean allReady = redisGameSessionService.isAllReady(roomId);
//        Long participantCount = redisGameSessionService.getParticipantCount(roomId);
//        boolean canStart = allReady && participantCount >= 2;
//
//        // 🔥 실시간 알림: 준비 상태 변경
//        RoomStatusMessage readyMessage = RoomStatusMessage.readyToggled(
//                roomId, currentUserId, newReady, canStart
//        );
//        globalWebSocketService.broadcastToRoom(roomId, readyMessage);
//
//        return Map.of(
//                "userId", currentUserId,
//                "ready", newReady,
//                "allReady", allReady,
//                "participantCount", participantCount,
//                "canStart", canStart
//        );
//    }
//
//    /**
//     * 게임 시작(방장) + 실시간 알림
//     * WebSocket 알림 추가
//     */
//    public Map<String, Object> startGame(Long roomId, Long currentUserId) {
//
//        CommunityRoom room = communityRoomRepository.findById(roomId)
//                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));
//
//        if (!room.getUsersIdx().equals(currentUserId)) {
//            throw new IllegalArgumentException("방장만 게임을 시작할 수 있습니다.");
//        }
//
//        String currentStatus = redisRoomStatusService.getCurrentRoomStatus(roomId);
//        if (!"WAITING".equals(currentStatus)) {
//            throw new IllegalArgumentException("게임을 시작할 수 없는 방 상태입니다.");
//        }
//
////        Long participantCount = redisGameSessionService.getParticipantCount(roomId);
//        Long participantCount = getTotalPlayerCountIncludingHost(roomId); // 추가된 참가자 카운팅 방식으로 수정
//        if (participantCount < 2) {
//            throw new IllegalArgumentException("게임 시작을 위해서는 최소 2명의 참가자가 필요합니다.");
//        }
//
//        if (!redisGameSessionService.isAllReady(roomId)) {
//            throw new IllegalArgumentException("모든 참가자가 준비되지 않았습니다.");
//        }
//
//        // 게임 세션 시작 & 상태 변경
//        redisGameSessionService.startGameSession(roomId, room.getCommunityType());
//        redisRoomStatusService.updateRoomStatus(roomId, "WAITING", "IN_PROGRESS");
//
//        // 🔥 실시간 알림: 게임 시작
//        RoomStatusMessage gameStartMessage = RoomStatusMessage.gameStarted(
//                roomId, currentUserId, room.getCommunityType()
//        );
//        globalWebSocketService.broadcastToRoom(roomId, gameStartMessage);
//
//        return Map.of(
//                "roomId", roomId,
//                "gameType", room.getCommunityType(),
//                "status", "IN_PROGRESS",
//                "message", "게임이 시작되었습니다!",
//                "startedAt", LocalDateTime.now()
//        );
//    }
//
//    // 참가자 수 카운팅 시 방장 포함
//    public Long getTotalPlayerCountIncludingHost(Long roomId) {
//        Long participantCount = redisGameSessionService.getParticipantCount(roomId); // 참가자 수
//        // 방장도 포함 (DB에서 방장 ID 확인)
//        CommunityRoom room = communityRoomRepository.findById(roomId).orElse(null);
//        if (room == null) return participantCount;
//
//        // 참가자에 방장 userId가 포함되어 있으면 그대로, 아니면 +1 해줌
//        boolean hostIsParticipant = redisGameSessionService.isParticipant(roomId, room.getUsersIdx());
//
//        return hostIsParticipant ? participantCount : participantCount + 1;
//    }

    // 🔥 참가자 전체 스냅샷 구성 (CharacterProfile은 Map으로 변환)
    private Map<String, Object> buildAllParticipantsInfo(Long roomId) {
        Map<Object, Object> participants = redisGameSessionService.getParticipants(roomId);
        Map<String, Object> result = new HashMap<>();

        for (Map.Entry<Object, Object> entry : participants.entrySet()) {
            String userId = entry.getKey().toString();
            Object participantData = entry.getValue();

            if (participantData instanceof Map) {
                @SuppressWarnings("unchecked")
                Map<String, Object> participantMap = (Map<String, Object>) participantData;

                // CharacterProfile 객체를 Map으로 변환 (JSON 직렬화 문제 방지)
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
