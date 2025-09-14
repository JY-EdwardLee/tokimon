package com.example.chatbotpet.backend.domain.friends.service;

import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestDto;
import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestResponseDto;
import com.example.chatbotpet.backend.domain.friends.dto.response.FriendDto;
import com.example.chatbotpet.backend.domain.friends.dto.response.FriendRequestListDto;

import java.util.List;

public interface FriendsService {
    /**
     * 친구 요청 보내기
     * @param fromUserId 요청을 보내는 사용자 ID
     * @param requestDto 요청 정보 (받을 사용자 ID)
     */
    void sendFriendRequest(Long fromUserId, FriendRequestDto requestDto);
    
    // 보낸 친구 요청 목록 조회
    /*
    내가 보낸 친구 요청 목록 조회
    @param userId : 현재 사용자 Id
    @return 보낸 친구 요청 목록
     */
    List<FriendRequestListDto> getSentFriendRequests(Long userId);
    
    // 받은 친구 요청 목록 조회
    /*
    내가 받은 친구 요청 목록 조회
    @param userId : 현재 사용자 Id
    @return 받은 친구 요청 목록
     */
    List<FriendRequestListDto> getReceivedFriendRequests(Long userId);


    // 친구 요청에 응답(수락/거절)
    /*
    @param requestId : 친구 요청 ID
    @param toUserId 요청을 받은 사용자 ID (본인 확인용)
    @param responseDto 응답 정보(수락/거절)
     */
    void respondToFriendRequest(Long requestId, Long toUserId, FriendRequestResponseDto responseDto);
    
    // 내가 보낸 친구 요청 취소(삭제)
    /*
    @param requestId :취소할 친구 요청 ID
    @param fromUserId : 요청을 보낸 사용자 id(본인확인용)
     */
    void cancelFriendRequest(Long requestId, Long fromUserId);

    /**
     * 현재 사용자의 친구 목록을 조회합니다.
     * @param userId 현재 사용자 ID
     * @return 친구 목록
     */
    List<FriendDto> getMyFriends(Long userId);

    }
