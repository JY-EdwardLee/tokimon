package com.example.chatbotpet.backend.domain.community.service.strategy;

import com.example.chatbotpet.backend.domain.community.dto.request.RoomUpdateRequest;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;

public interface RoomUpdateStrategy {

    void updateRoom(Long roomId, Long userId, RoomUpdateRequest updateRequest);
}
