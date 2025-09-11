package com.example.chatbotpet.backend.domain.community.service;

import com.example.chatbotpet.backend.domain.community.dto.request.JoinRoomRequest;
import com.example.chatbotpet.backend.domain.community.dto.response.JoinRoomResponse;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import jakarta.transaction.Transactional;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

@Service
@Transactional
@Slf4j
public class RoomParticipationService {

    private final AgeValidationService ageValidationService;
    private final CommunityRoomRepository communityRoomRepository;

    public RoomParticipationService(AgeValidationService ageValidationService,
                                    CommunityRoomRepository communityRoomRepository) {
        this.ageValidationService = ageValidationService;
        this.communityRoomRepository = communityRoomRepository;
    }

    public JoinRoomResponse joinRoom(JoinRoomRequest request) {

        log.info("방 참가 요청 - 방 ID: {}, 참가 몬스터: {}",
                request.getRoomIdx(), request.getParticipantMonstersIdx());

        // 1. 방 정보 조회
        CommunityRoom room = communityRoomRepository.findById(request.getRoomIdx())
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));

        // 2. 소개팅방인 경우에만 나이 제한 검증
        if (room.getCommunityType() == 2) {
            // 캐릭터 프로필이 있는지 확인
            if (request.getCharacterProfile() == null) {
                throw new IllegalArgumentException("소개팅방 참가에는 캐릭터 프로필이 필요합니다.");
            }

            // 나이 제한 검증 실행
            Integer participantAge = request.getCharacterProfile().getAge();
            ageValidationService.validateAgeRestriction(request.getRoomIdx(), participantAge);
        }

        // 3. 실제 참가 로직 (아직 미구현)
        // TODO: 실제 참가자 정보를 DB에 저장하는 로직 추가

        log.info("방 참가 성공 - 방 ID: {}", request.getRoomIdx());

        return JoinRoomResponse.builder()
                .success(true)
                .message("방 참가가 완료되었습니다.")
                .roomIdx(request.getRoomIdx())
                .build();
    }
}
