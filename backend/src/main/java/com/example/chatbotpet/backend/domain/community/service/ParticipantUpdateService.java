//package com.example.chatbotpet.backend.domain.community.service;
//
//import com.example.chatbotpet.backend.common.websocket.service.GlobalWebSocketService;
//import com.example.chatbotpet.backend.domain.community.dto.request.ParticipantUpdateRequest;
//import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
//import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
//import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
//import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
//import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
//import com.example.chatbotpet.backend.domain.community.websocket.dto.RoomStatusMessage;
//import org.springframework.stereotype.Service;
//
//import java.util.Map;
//
//@Service
//public class ParticipantUpdateService {
//
//    private final RedisGameSessionService redisGameSessionService;
//    private final RedisCharacterProfileService redisCharacterProfileService;
//    private final CommunityRoomRepository communityRoomRepository;
//    private final GlobalWebSocketService globalWebSocketService;
//
//    public ParticipantUpdateService(
//            RedisGameSessionService redisGameSessionService,
//            RedisCharacterProfileService redisCharacterProfileService,
//            CommunityRoomRepository communityRoomRepository,
//            GlobalWebSocketService globalWebSocketService) { // 🔥 생성자 주입
//
//        this.redisGameSessionService = redisGameSessionService;
//        this.redisCharacterProfileService = redisCharacterProfileService;
//        this.communityRoomRepository = communityRoomRepository;
//        this.globalWebSocketService = globalWebSocketService; // 🔥 추가
//    }
//
//    /**
//     * 참가자 정보 수정 + 실시간 알림
//     * 🔥 userId 파라미터 추가
//     */
//    public void updateParticipant(Long roomId, Long userId, ParticipantUpdateRequest request) {
//        // 1. 참가자 여부 확인
//        if (!redisGameSessionService.isParticipant(roomId, userId)) {
//            throw new IllegalArgumentException("참가하지 않은 방입니다.");
//        }
//
//        // 2. 커뮤니티 타입 확인
//        CommunityRoom room = communityRoomRepository.findById(roomId)
//                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));
//
//        int communityType = room.getCommunityType();
//
//        // 3. 기존 참가자 정보 조회
//        Map<Object, Object> participants = redisGameSessionService.getParticipants(roomId);
//        Object participantData = participants.get(userId.toString());
//
//        if (!(participantData instanceof Map)) {
//            throw new IllegalArgumentException("참가자 데이터를 찾을 수 없습니다.");
//        }
//
//        Map<String, Object> participantMap = (Map<String, Object>) participantData;
//
//        // 4. 타입별 수정 처리
//        switch (communityType) {
//            case 1: // 토론방 - 몬스터만 변경
//            case 3: // 뒷담방 - 몬스터만 변경
//                if (request.getMonsterId() != null) {
//                    participantMap.put("monsterId", request.getMonsterId());
//                }
//                break;
//
//            case 2: // 소개팅방 - 몬스터 + 페르소나
//                if (request.getMonsterId() != null) {
//                    participantMap.put("monsterId", request.getMonsterId());
//                }
//
//                if (request.getCharacterProfile() != null) {
//                    CharacterProfile profile = CharacterProfile.from(request.getCharacterProfile());
//                    participantMap.put("characterProfile", profile);
//
//                    // Redis 별도 저장소에도 업데이트
//                    String profileKey = RedisCharacterProfileService.generateParticipantCharacterKey(roomId, userId);
//                    redisCharacterProfileService.saveCharacterProfile(profileKey, profile);
//                }
//                break;
//
//            default:
//                throw new IllegalArgumentException("알 수 없는 커뮤니티 타입입니다.");
//        }
//
//        // 5. 수정된 정보 Redis에 저장
//        redisGameSessionService.addParticipant(roomId, userId, participantMap);
//
//        //  6. 실시간 알림: 참가자 정보 변경
//        RoomStatusMessage updateMessage = RoomStatusMessage.participantUpdated(
//            roomId, userId, request
//        );
//        globalWebSocketService.broadcastToRoom(roomId, updateMessage);
//    }
//}
