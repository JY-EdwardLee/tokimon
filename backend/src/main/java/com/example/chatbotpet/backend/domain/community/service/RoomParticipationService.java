package com.example.chatbotpet.backend.domain.community.service;

import com.example.chatbotpet.backend.domain.community.dto.request.JoinRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.JoinRoomDetail;
import com.example.chatbotpet.backend.domain.community.dto.response.JoinRoomResponse;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisRoomStatusService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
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
public class RoomParticipationService {

    private final CommunityRoomRepository communityRoomRepository;
    private final RedisGameSessionService redisGameSessionService;
    private final RedisRoomStatusService redisRoomStatusService;
    private final RedisCharacterProfileService redisCharacterProfileService;
    private final AgeValidationService ageValidationService;
//    private final RedisGame

    public RoomParticipationService(CommunityRoomRepository communityRoomRepository,
                                    RedisGameSessionService redisGameSessionService,
                                    RedisRoomStatusService redisRoomStatusService,
                                    RedisCharacterProfileService redisCharacterProfileService,
                                    AgeValidationService ageValidationService) {

        this.communityRoomRepository = communityRoomRepository;
        this.redisGameSessionService = redisGameSessionService;
        this.redisRoomStatusService = redisRoomStatusService;
        this.redisCharacterProfileService = redisCharacterProfileService;
        this.ageValidationService = ageValidationService;
    }

    // 방 참가
    public JoinRoomResponse joinRoom(Long roomId, JoinRoomRequest request) {

        Long currentUserId = getCurrentUserId();
//        Long currentUserId = 3L;
        log.info("방 참가 요청 - 방 ID: {}, 사용자 ID: {}", roomId, currentUserId);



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

        return JoinRoomResponse.builder()
                .success(true)
                .message("방 참가가 완료되었습니다.")
                .roomIdx(roomId)
                .joinedAt(LocalDateTime.now())
                .gameStatus(currentStatus)
                .currentPlayers(currentPlayers.intValue() + 1)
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
                .build();
    }

    // 방 나가기
    public void leaveRoom(Long roomId) {
        Long currentUserId = getCurrentUserId();
//        Long currentUserId = 3L;
        log.info("방 나가기 요청 - 방 ID: {}, 사용자 ID: {}", roomId, currentUserId);

        if (!redisGameSessionService.isParticipant(roomId, currentUserId)) {
            throw new IllegalArgumentException("참가하지 않은 방입니다.");
        }

        redisGameSessionService.removeParticipant(roomId, currentUserId);

        // 소개팅방인 경우 캐릭터 프로필 삭제
        CommunityRoom room = communityRoomRepository.findById(roomId).orElse(null);
        if (room != null && room.getCommunityType() == 2) {
            String participantKey = RedisCharacterProfileService
                    .generateParticipantCharacterKey(roomId, currentUserId);
            redisCharacterProfileService.deleteCharacterProfile(participantKey);
        }

        // 참가자가 줄어들면 상태를 WAITING으로
        Long remainingPlayers = redisGameSessionService.getParticipantCount(roomId);
        if (remainingPlayers < 2) {
            redisRoomStatusService.updateRoomStatus(roomId, "IN_PROGRESS", "WAITING");
        }
    }

    // 준비 상태 토글
    public Map<String, Object> toggleReady(Long roomId) {
        Long currentUserId = getCurrentUserId();
//        Long currentUserId = 3L;

        if (!redisGameSessionService.isParticipant(roomId, currentUserId)) {
            throw new IllegalArgumentException("참가하지 않은 방입니다.");
        }

        Boolean currentReady = redisGameSessionService.isReady(roomId, currentUserId);
        Boolean newReady = !currentReady;

        redisGameSessionService.setReady(roomId, currentUserId, newReady);

        Boolean allReady = redisGameSessionService.isAllReady(roomId);
        Long participantCount = redisGameSessionService.getParticipantCount(roomId);

        return Map.of(
                "userId", currentUserId,
                "ready", newReady,
                "allReady", allReady,
                "participantCount", participantCount,
                "canStart", allReady && participantCount >= 2
        );
    }

    // 게임 시작(방장)
    public Map<String, Object> startGame(Long roomId) {
//        Long currentUserId = getCurrentUserId();
        Long currentUserId = 1L;

        CommunityRoom room = communityRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));

        if (!room.getUsersIdx().equals(currentUserId)) {
            throw new IllegalArgumentException("방장만 게임을 시작할 수 있습니다.");
        }

        String currentStatus = redisRoomStatusService.getCurrentRoomStatus(roomId);
        if (!"WAITING".equals(currentStatus)) {
            throw new IllegalArgumentException("게임을 시작할 수 없는 방 상태입니다.");
        }

//        Long participantCount = redisGameSessionService.getParticipantCount(roomId);
        Long participantCount = getTotalPlayerCountIncludingHost(roomId); // 추가된 참가자 카운팅 방식으로 수정
        if (participantCount < 2) {
            throw new IllegalArgumentException("게임 시작을 위해서는 최소 2명의 참가자가 필요합니다.");
        }

        if (!redisGameSessionService.isAllReady(roomId)) {
            throw new IllegalArgumentException("모든 참가자가 준비되지 않았습니다.");
        }

        // 게임 세션 시작 & 상태 변경
        redisGameSessionService.startGameSession(roomId, room.getCommunityType());
        redisRoomStatusService.updateRoomStatus(roomId, "WAITING", "IN_PROGRESS");

        return Map.of(
                "roomId", roomId,
                "gameType", room.getCommunityType(),
                "status", "IN_PROGRESS",
                "message", "게임이 시작되었습니다!",
                "startedAt", LocalDateTime.now()
        );
    }
    
    // 참가자 수 카운팅 시 방장 포함
    public Long getTotalPlayerCountIncludingHost(Long roomId) {
        Long participantCount = redisGameSessionService.getParticipantCount(roomId); // 참가자 수
        // 방장도 포함 (DB에서 방장 ID 확인)
        CommunityRoom room = communityRoomRepository.findById(roomId).orElse(null);
        if (room == null) return participantCount;

        // 참가자에 방장 userId가 포함되어 있으면 그대로, 아니면 +1 해줌
        boolean hostIsParticipant = redisGameSessionService.isParticipant(roomId, room.getUsersIdx());

        return hostIsParticipant ? participantCount : participantCount + 1;
    }



    private Long getCurrentUserId() {
        return 3L; // TODO: 실제 인증 로직
    }
}
