package com.example.chatbotpet.backend.domain.community.service;

import com.example.chatbotpet.backend.domain.community.dto.request.RoomUpdateRequest;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import com.example.chatbotpet.backend.domain.community.repository.CommunityRoomRepository;
import com.example.chatbotpet.backend.domain.community.service.strategy.RoomUpdateStrategy;
import com.example.chatbotpet.backend.domain.community.service.strategy.RoomUpdateStrategyFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

// 방 정보 수정 service
@Service
public class CommunityRoomUpdateService {


    private CommunityRoomRepository communityRoomRepository;
    private RoomUpdateStrategyFactory strategyFactory;

    public CommunityRoomUpdateService(CommunityRoomRepository communityRoomRepository,
                                      RoomUpdateStrategyFactory strategyFactory) {

        this.communityRoomRepository = communityRoomRepository;
        this.strategyFactory = strategyFactory;
    }

    public void updateRoom(Long roomId, Long userId, RoomUpdateRequest request) {
        CommunityRoom room = communityRoomRepository.findById(roomId)
                .orElseThrow(() -> new IllegalArgumentException("방 없음"));
        int communityType = room.getCommunityType();

        RoomUpdateStrategy strategy = strategyFactory.getStrategy(communityType);
        if (strategy == null) {
            throw new IllegalStateException("해당 커뮤니티 타입의 전략을 찾을 수 없습니다: " + communityType);
        }
        strategy.updateRoom(roomId, userId, request);
    }
}
