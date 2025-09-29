package com.example.chatbotpet.backend.domain.community.service.strategy;

import com.example.chatbotpet.backend.domain.community.dto.request.RoomUpdateRequest;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.entity.RoomDebate;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import com.example.chatbotpet.backend.domain.community.repository.DebateTopicsRepository;
import com.example.chatbotpet.backend.domain.community.repository.RoomDebateRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;
import org.springframework.stereotype.Service;

import java.util.Optional;

@Component
@Slf4j
@Service
public class DebateRoomUpdateStrategy implements RoomUpdateStrategy{

    private final CommunityRoomRepository communityRoomRepository;
    private final RoomDebateRepository roomDebateRepository;
    private final DebateTopicsRepository debateTopicsRepository;

    public DebateRoomUpdateStrategy(CommunityRoomRepository communityRoomRepository,
                                    RoomDebateRepository roomDebateRepository,
                                    DebateTopicsRepository debateTopicsRepository) {
        this.communityRoomRepository = communityRoomRepository;
        this.roomDebateRepository = roomDebateRepository;
        this.debateTopicsRepository = debateTopicsRepository;
    }

    @Override
    public void updateRoom(Long roomId, Long userId, RoomUpdateRequest updateRequest) {
        CommunityRoom room = communityRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 방입니다."));

        if (!room.getUsersIdx().equals(userId)) {
            throw new IllegalArgumentException("방장만 수정할 수 있습니다.");
        }

        // CommunityRoom 정보 수정
        // null 체크 후 업데이트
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

        // RoomDebate 정보 수정
        // 토론방 특화 필드들도 null 체크
        RoomDebate roomDebate = roomDebateRepository.findByCommunityRoomIdx(roomId)
                .orElseThrow(() -> new IllegalArgumentException("토론방 상세 정보가 존재하지 않습니다."));

        if (updateRequest.getDebateMode() != null) {
            roomDebate.setDebateMode(updateRequest.getDebateMode());
        }

        if (updateRequest.getTopicSelectionType() != null) {
            roomDebate.setTopicSelectionType(updateRequest.getTopicSelectionType());

            // 직접 선택 모드인 경우에만 주제 체크
            if ("DIRECT".equals(updateRequest.getTopicSelectionType()) && updateRequest.getDebateTopicIdx() != null) {
                if (!debateTopicsRepository.existsById(updateRequest.getDebateTopicIdx())) {
                    throw new IllegalArgumentException("유효한 토론 주제가 필요합니다.");
                }
                roomDebate.setDebateTopicIdx(updateRequest.getDebateTopicIdx());
            }
        }

        if (updateRequest.getHostPosition() != null) {
            roomDebate.setHostPosition(updateRequest.getHostPosition());
        }

        roomDebateRepository.save(roomDebate);

    }
}
