package com.example.chatbotpet.backend.domain.community.service.strategy;

import com.example.chatbotpet.backend.domain.community.dto.request.RoomUpdateRequest;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

// 뒷담방 정보 변경
@Service
public class GossipRoomUpdateStrategy implements RoomUpdateStrategy {

    private final CommunityRoomRepository roomRepository;

    public GossipRoomUpdateStrategy(CommunityRoomRepository roomRepository) {
        this.roomRepository = roomRepository;
    }

    @Override
    public void updateRoom(Long roomId, Long userId, RoomUpdateRequest request) {
        CommunityRoom room = roomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("방 없음"));

        if (!room.getUsersIdx().equals(userId)) throw new IllegalArgumentException("방장만 수정 가능");

        // null 체크 후 업데이트
        if (request.getHostMonstersIdx() != null) {
            room.setHostMonstersIdx(request.getHostMonstersIdx());
        }

        if (request.getRoomTitle() != null && !request.getRoomTitle().trim().isEmpty()) {
            room.setRoomTitle(request.getRoomTitle());
        }

        if (request.getRoomDetail() != null) {
            room.setRoomDetail(request.getRoomDetail());
        }

        if (request.getIsPrivate() != null) {
            room.setIsPrivate(request.getIsPrivate());
        }

        if (request.getPassword() != null) {
            room.setPassword(request.getPassword());
        }

        roomRepository.save(room);
    }
}
