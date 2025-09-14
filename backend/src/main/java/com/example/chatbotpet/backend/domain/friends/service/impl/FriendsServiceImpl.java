package com.example.chatbotpet.backend.domain.friends.service.impl;

import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestDto;
import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestListDto;
import com.example.chatbotpet.backend.domain.friends.entity.FriendRequest;
import com.example.chatbotpet.backend.domain.friends.repository.FriendRequestRepository;
import com.example.chatbotpet.backend.domain.friends.service.FriendsService;
import com.example.chatbotpet.backend.domain.user.entity.Users;
import com.example.chatbotpet.backend.domain.user.repository.UsersRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor // final 필드 자동 주입
@Transactional(readOnly = true) // 기본적으로 읽기 전용
@Slf4j // 로깅용
public class FriendsServiceImpl implements FriendsService {

    private final FriendRequestRepository friendRequestRepository;
    private final UsersRepository usersRepository;

    @Override
    @Transactional // 쓰기 작업이므로 읽기 전용 해제
    public void sendFriendRequest(Long fromUserId, FriendRequestDto requestDto) {
        log.info("친구 요청 전송 시작 - from: {}, to: {}", fromUserId, requestDto.getToUserIdx());

        // 1. 자기 자신에게 친구 요청 보내는지 체크
        if (fromUserId.equals(requestDto.getToUserIdx())) {
            throw new IllegalArgumentException("자기 자신에게는 친구 요청을 보낼 수 없습니다.");
        }

        // 2. 요청을 보내는 사용자가 존재하는지 확인
        Users fromUser = usersRepository.findById(fromUserId)
                .orElseThrow(() -> new IllegalArgumentException("요청을 보내는 사용자를 찾을 수 없습니다."));

        // 3. 요청을 받는 사용자가 존재하는지 확인
        Users toUser = usersRepository.findById(requestDto.getToUserIdx())
                .orElseThrow(() -> new IllegalArgumentException("요청을 받을 사용자를 찾을 수 없습니다."));

        // 4. 이미 친구 요청이 존재하는지 확인 (양방향 체크)
        boolean requestExists = friendRequestRepository
                .existsByFromUserIdAndToUserIdOrToUserIdAndFromUserId(
                        fromUserId, requestDto.getToUserIdx(),
                        fromUserId, requestDto.getToUserIdx()
                );

        if (requestExists) {
            throw new IllegalStateException("이미 친구 요청이 존재합니다.");
        }

        // 5. 친구 요청 생성 및 저장
        FriendRequest friendRequest = FriendRequest.builder()
                .fromUser(fromUser)
                .toUser(toUser)
                .build();

        friendRequestRepository.save(friendRequest);
        log.info("친구 요청 전송 완료 - requestId: {}", friendRequest.getId());
    }

    @Override
    public List<FriendRequestListDto> getSentFriendRequests(Long userId) {
        log.info("보낸 친구 요청 목록 조회 - userId : {}", userId);

        // 1. 해당 사용자가 보낸 모든 친구 요청 조회
        List<FriendRequest> sentRequests = friendRequestRepository.findSentRequestsByUserId(userId);

        // 2. DTO 로 변환(받는 사람 정보를 보여줌)
        List<FriendRequestListDto> result = sentRequests.stream()
                .map(FriendRequestListDto::fromSentRequest)
                .collect(Collectors.toList());

        log.info("보낸 친구 요청 {}개 조회 완료", result.size());
        return result;
    }

    @Override
    public List<FriendRequestListDto> getReceivedFriendRequests(Long userId) {

        log.info("받은 친구 요청 목록 조회 - userId: {}", userId);

        // 1. 해당 사용자가 받은 모든 친구 요청 조회
        List<FriendRequest> receivedRequests = friendRequestRepository.findReceivedRequestsByUserId(userId);

        // 2. DTO로 변환 (보내는 사람 정보를 보여줌)
        List<FriendRequestListDto> result = receivedRequests.stream()
                .map(FriendRequestListDto::fromReceivedRequest)
                .collect(Collectors.toList());

        log.info("받은 친구 요청 {}개 조회 완료", result.size());
        return result;

    }
}
