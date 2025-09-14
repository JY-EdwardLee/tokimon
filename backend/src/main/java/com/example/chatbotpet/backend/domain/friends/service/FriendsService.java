package com.example.chatbotpet.backend.domain.friends.service;

import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestDto;

public interface FriendsService {
    /**
     * 친구 요청 보내기
     * @param fromUserId 요청을 보내는 사용자 ID
     * @param requestDto 요청 정보 (받을 사용자 ID)
     */
    void sendFriendRequest(Long fromUserId, FriendRequestDto requestDto);
}
