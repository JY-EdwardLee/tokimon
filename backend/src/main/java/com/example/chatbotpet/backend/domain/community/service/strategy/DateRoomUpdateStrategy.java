package com.example.chatbotpet.backend.domain.community.service.strategy;

import com.example.chatbotpet.backend.domain.community.dto.request.RoomUpdateRequest;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.entity.RoomMeeting;
import com.example.chatbotpet.backend.domain.community.redis.dto.CharacterProfile;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisCharacterProfileService;
import com.example.chatbotpet.backend.domain.community.redis.service.RedisGameSessionService;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import com.example.chatbotpet.backend.domain.community.repository.RoomMeetingRepository;
import org.springframework.stereotype.Service;

import java.util.Map;

@Service
public class DateRoomUpdateStrategy implements RoomUpdateStrategy  {

    private final CommunityRoomRepository communityRoomRepository;
    private final RoomMeetingRepository roomMeetingRepository;
    private final RedisCharacterProfileService redisCharacterProfileService;
    private final RedisGameSessionService redisGameSessionService;

    public DateRoomUpdateStrategy(CommunityRoomRepository communityRoomRepository,
                                  RoomMeetingRepository roomMeetingRepository,
                                  RedisCharacterProfileService redisCharacterProfileService,
                                  RedisGameSessionService redisGameSessionService) {
        this.communityRoomRepository = communityRoomRepository;
        this.roomMeetingRepository = roomMeetingRepository;
        this.redisCharacterProfileService = redisCharacterProfileService;
        this.redisGameSessionService = redisGameSessionService;
    }

    @Override
    public void updateRoom(Long roomId, Long userId, RoomUpdateRequest updateRequest) {
        CommunityRoom room = communityRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));

        if (!room.getUsersIdx().equals(userId)) {
            throw new IllegalArgumentException("방장만 수정할 수 있습니다.");
        }



        // 기본 방 정보 수정
        // null이 아닌 필드만 업데이트 (기존 값 유지)
        if (updateRequest.getHostMonstersIdx() != null) {
            room.setHostMonstersIdx(updateRequest.getHostMonstersIdx());
        }

        if (updateRequest.getRoomTitle() != null && !updateRequest.getRoomTitle().trim().isEmpty()) {
            room.setRoomTitle(updateRequest.getRoomTitle());
        }

        if (updateRequest.getRoomDetail() != null) {
            room.setRoomDetail(updateRequest.getRoomDetail());
        }

        if (updateRequest.getIsPrivate() != null) {
            room.setIsPrivate(updateRequest.getIsPrivate());
        }

        if (updateRequest.getPassword() != null) {
            room.setPassword(updateRequest.getPassword());
        }
        communityRoomRepository.save(room);

        // 소개팅 테마 수정 (null 체크)
        if (updateRequest.getMeetingThemeIdx() != null) {
            RoomMeeting roomMeeting = roomMeetingRepository.findByCommunityRoomIdx(roomId)
                    .orElseThrow(() -> new IllegalArgumentException("소개팅방 세부 정보가 존재하지 않습니다."));
            roomMeeting.setMeetingThemeIdx(updateRequest.getMeetingThemeIdx());
            roomMeetingRepository.save(roomMeeting);
        }

        // Redis 캐릭터 프로필 업데이트 (null 체크)
        if (updateRequest.getHostCharacterProfile() != null) {
            String key = RedisCharacterProfileService.generateHostCharacterKey(roomId);
            CharacterProfile profileEntity = CharacterProfile.from(updateRequest.getHostCharacterProfile());
            redisCharacterProfileService.saveCharacterProfile(key, profileEntity);

            // 참가자 목록의 방장 정보도 업데이트
            updateHostParticipantProfile(roomId, userId, updateRequest);
        }


    }

    // 새로 추가할 메서드
    private void updateHostParticipantProfile(Long roomId, Long userId, RoomUpdateRequest updateRequest) {
        // RedisGameSessionService를 주입받아 사용해야 함
        if (redisGameSessionService.isParticipant(roomId, userId)) {
            // 기존 참가자 정보 조회
            Map<Object, Object> participants = redisGameSessionService.getParticipants(roomId);
            Object hostData = participants.get(userId.toString());

            if (hostData instanceof Map) {
                Map<String, Object> hostParticipantData = (Map<String, Object>) hostData;

                // characterProfile 업데이트
                CharacterProfile newProfile = CharacterProfile.from(updateRequest.getHostCharacterProfile());
                hostParticipantData.put("characterProfile", newProfile);

                // 몬스터 정보도 함께 업데이트
                hostParticipantData.put("monsterId", updateRequest.getHostMonstersIdx());

                // Redis에 다시 저장
                redisGameSessionService.addParticipant(roomId, userId, hostParticipantData);
            }
        }
    }
}
