package com.example.chatbotpet.backend.domain.friends.service;

import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestDto;
import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestResponseDto;
import com.example.chatbotpet.backend.domain.friends.dto.response.FriendDto;
import com.example.chatbotpet.backend.domain.friends.dto.response.FriendRequestListDto;
import com.example.chatbotpet.backend.domain.friends.dto.response.UserSearchDto;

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
     * 현재 사용자의 친구 목록을 조회
     * @param userId 현재 사용자 ID
     * @return 친구 목록
     */
    List<FriendDto> getMyFriends(Long userId);

    /**
     * 닉네임으로 사용자를 검색
     * @param keyword 검색 키워드 (닉네임에 포함될 단어)
     * @param currentUserId 현재 사용자 ID (검색 결과에서 제외)
     * @return 검색된 사용자 목록 (친구 상태 정보 포함)
     */
    List<UserSearchDto> searchUsers(String keyword, Long currentUserId);

    /**
     * 친구 삭제
     * @param currentUserId 현재 사용자 ID
     * @param friendId 삭제할 친구 ID
     */
    void deleteFriend(Long currentUserId, Long friendId);
    }
