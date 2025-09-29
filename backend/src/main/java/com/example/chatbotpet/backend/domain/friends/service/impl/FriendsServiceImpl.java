package com.example.chatbotpet.backend.domain.friends.service.impl;

import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestDto;
import com.example.chatbotpet.backend.domain.friends.dto.response.FriendDto;
import com.example.chatbotpet.backend.domain.friends.dto.response.FriendRequestListDto;
import com.example.chatbotpet.backend.domain.friends.dto.request.FriendRequestResponseDto;
import com.example.chatbotpet.backend.domain.friends.dto.response.UserSearchDto;
import com.example.chatbotpet.backend.domain.friends.entity.FriendRequest;
import com.example.chatbotpet.backend.domain.friends.entity.Friends;
import com.example.chatbotpet.backend.domain.friends.repository.FriendRepository;
import com.example.chatbotpet.backend.domain.friends.repository.FriendRequestRepository;
import com.example.chatbotpet.backend.domain.friends.service.FriendsService;
import com.example.chatbotpet.backend.domain.notification.service.NotificationService;
import com.example.chatbotpet.backend.domain.user.entity.Users;
import com.example.chatbotpet.backend.domain.user.repository.UsersRepository;
import com.example.chatbotpet.backend.domain.user.service.FileStorageService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URL;
import java.util.*;
import java.util.stream.Collectors;
import java.time.Duration;

@Service
@RequiredArgsConstructor // final 필드 자동 주입
@Transactional(readOnly = true) // 기본적으로 읽기 전용
@Slf4j // 로깅용
public class FriendsServiceImpl implements FriendsService {

    private final FriendRequestRepository friendRequestRepository;
    private final UsersRepository usersRepository;
    private final FriendRepository friendRepository;
    private final FileStorageService fileStorageService;
    private final NotificationService notificationService;

    private static final Duration ttl = Duration.ofMinutes(60);; // 프리사인드 URL TTL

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

        // 4. 이미 친구인지 확인
        boolean alreadyFriends = friendRepository.existsByFromUserIdAndToUserIdOrToUserIdAndFromUserId(
                fromUserId, requestDto.getToUserIdx(),
                fromUserId, requestDto.getToUserIdx()
        );

        if (alreadyFriends) {
            throw new IllegalStateException("이미 친구입니다.");
        }

        // 5. 기존 요청 확인 및 처리
        Optional<FriendRequest> existingRequest = friendRequestRepository
                .findByFromUserIdAndToUserId(fromUserId, requestDto.getToUserIdx());

        if (existingRequest.isPresent()) {
            FriendRequest request = existingRequest.get();

            // 대기중인 요청이면 에러
            if (request.getAcceptance() == 0) {
                throw new IllegalStateException("이미 처리되지 않은 친구 요청이 존재합니다.");
            }

            // 거절되거나 수락된 요청이면 삭제
            log.info("기존 처리된 요청 삭제 - status: {}", request.getAcceptance());
            friendRequestRepository.delete(request);

            // 핵심: DELETE를 강제로 DB에 반영 (insert 먼저 발생 방지)
            friendRequestRepository.flush();
        }

        // 6. 새로운 친구 요청 생성
        FriendRequest friendRequest = FriendRequest.builder()
                .fromUser(fromUser)
                .toUser(toUser)
                .build();

        friendRequestRepository.save(friendRequest);
        log.info("친구 요청 전송 완료 - requestId: {}", friendRequest.getId());

        // 알림: 받은 사람(toUser)에게 친구 요청 도착
        try {
            notificationService.notifyFriendRequestReceived(
                    toUser.getId(),
                    fromUser.getId(),
                    fromUser.getNickname()
            );
        } catch (Exception e) {
            log.warn("[NOTI] 친구 요청 수신 알림 전송 실패: {}", e.toString());
        }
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

        //  프리사인드 URL로 치환
        for (FriendRequestListDto dto : result) {
            String key = dto.getImageUrl(); // DB의 S3 키
            String presigned = (key == null || key.isBlank())
                    ? null
                    : fileStorageService.presignedGetUrl(key, ttl).toString();
            dto.setImageUrl(presigned);     // ← 실제로 대입!
        }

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

        //  프리사인드 URL로 치환
        for (FriendRequestListDto dto : result) {
            String key = dto.getImageUrl(); // DB의 S3 키
            String presigned = (key == null || key.isBlank())
                    ? null
                    : fileStorageService.presignedGetUrl(key, ttl).toString();
            dto.setImageUrl(presigned);     // ← 실제로 대입!
        }

        log.info("받은 친구 요청 {}개 조회 완료", result.size());
        return result;

    }

    @Override
    @Transactional   //쓰기 작업
    public void respondToFriendRequest(Long requestId, Long toUserId, FriendRequestResponseDto responseDto) {

        // 1. 해당 친구 요청이 존재하고, 현재 사용자가 받은 요청인지 확인
        FriendRequest friendRequest = friendRequestRepository.findByIdAndToUserId(requestId, toUserId)
                .orElseThrow(() -> new IllegalArgumentException("친구 요청을 찾을 수 없거나 권한이 없습니다."));

        //2. 이미 처리된 요청인지 확인
        if (friendRequest.getAcceptance() != 0) {
            throw new IllegalStateException("이미 처리된 친구 요청입니다.");
        }

        // 3. 수락, 거절 처리
        if (responseDto.getAccept()) {
            // 수락하는 경우
            log.info("친구 요청 수락 처리 중...");

            // 3-1. 이미 친구 관계가 존재하는지 확인 (동시성 문제 방지)
            boolean alreadyFriends = friendRepository.existsByFromUserIdAndToUserIdOrToUserIdAndFromUserId(
                    friendRequest.getFromUser().getId(), friendRequest.getToUser().getId(),
                    friendRequest.getFromUser().getId(), friendRequest.getToUser().getId()
            );

            if (alreadyFriends) {
                throw new IllegalStateException("이미 친구 관계입니다.");
            }

            // 3-2. 친구 관계 생성 (Friends 테이블에 추가)
            Friends friendship = Friends.builder()
                    .fromUser(friendRequest.getFromUser())  // 요청을 보낸 사람
                    .toUser(friendRequest.getToUser())      // 요청을 받은 사람
                    .build();

            friendRepository.save(friendship);

            // 3-3. 요청 상태를 '수락됨'으로 변경
            friendRequest.accept();

            log.info("친구 요청 수락 완료 - friendshipId: {}", friendship.getIdx());

        } else {
            // 거절하는 경우
            log.info("친구 요청 거절 처리 중...");

            // 요청 상태를 '거절됨'으로 변경
            friendRequest.reject();

            log.info("친구 요청 거절 완료");
        }

        //4. 변경된 요청 상태 저장
        friendRequestRepository.save(friendRequest);

        // 알림: 요청 보낸 사람(fromUser)에게 수락/거절 결과 안내
        try {
            notificationService.notifyFriendRequestDecision(
                    friendRequest.getFromUser().getId(),
                    friendRequest.getToUser().getId(),
                    friendRequest.getToUser().getNickname(),
                    responseDto.getAccept()
            );
        } catch (Exception e) {
            log.warn("[NOTI] 친구 요청 수락/거절 알림 전송 실패: {}", e.toString());
        }
    }

    @Override
    @Transactional //삭제 작업
    public void cancelFriendRequest(Long requestId, Long fromUserId) {
        log.info("친구 요청 취소 시작 - requestId: {}, fromUserId: {}", requestId, fromUserId);

        // 1. 먼저 해당 요청이 존재하는지 확인
        FriendRequest friendRequest = friendRequestRepository.findById(requestId)
                .orElseThrow(() -> new IllegalArgumentException("친구 요청을 찾을 수 없습니다."));

        // 2. 본인이 보낸 요청인지 확인 (권한 체크)
        if (!friendRequest.getFromUser().getId().equals(fromUserId)) {
            throw new IllegalStateException("본인이 보낸 친구 요청만 취소할 수 있습니다."); // 403 에러로 처리
        }

        // 3. 이미 처리된 요청인지 확인 (대기중인 요청만 취소 가능)
        if (friendRequest.getAcceptance() != 0) {
            String status = friendRequest.getAcceptance() == 1 ? "수락됨" : "거절됨";
            throw new IllegalStateException("이미 " + status + " 요청은 취소할 수 없습니다.");
        }

        // 3. 친구 요청 삭제
        String toUserNickname = friendRequest.getToUser().getNickname();
        friendRequestRepository.delete(friendRequest);

        log.info("친구 요청 취소 완료 - {}님에게 보낸 요청 삭제", toUserNickname);
    }

    @Override
    public List<FriendDto> getMyFriends(Long userId) {
        log.info("친구 목록 조회 시작 (대표 몬스터 정보 포함) - userId: {}", userId);

        // 친구 정보와 대표 몬스터 정보를 함께 조회
        List<FriendDto> friends = friendRepository.findFriendsWithRepMonster(userId);

        for (FriendDto f : friends) {
            String key = f.getImageUrl();
            String presigned = (key == null || key.isBlank())
                    ? null
                    : fileStorageService.presignedGetUrl(key, ttl).toString();
            f.setImageUrl(presigned);
        }

        log.info("친구 목록 {}명 조회 완료 (대표 몬스터 정보 포함)", friends.size());
        return friends;
    }

    @Override
    public List<UserSearchDto> searchUsers(String keyword, Long currentUserId) {
        log.info("사용자 검색 시작 - keyword: {}, currentUserId: {}", keyword, currentUserId);

        // 1. 검색 키워드 유효성 검사
        if (keyword == null || keyword.trim().isEmpty()) {
            log.warn("검색 키워드가 비어있음");
            return Collections.emptyList();
        }

        String trimmedKeyword = keyword.trim();
        if (trimmedKeyword.length() < 1) {
            log.warn("검색 키워드가 너무 짧음: {}", trimmedKeyword);
            return Collections.emptyList();
        }

        // 2. 닉네임으로 사용자 검색 (최대 20명)
        Pageable limit = PageRequest.of(0, 20);
        List<Users> searchResults = usersRepository.searchUsersByNickname(
                trimmedKeyword, currentUserId, limit);

        if (searchResults.isEmpty()) {
            log.info("검색 결과 없음 - keyword: {}", trimmedKeyword);
            return Collections.emptyList();
        }

        // 3. 검색된 사용자들의 ID 추출
        List<Long> searchedUserIds = searchResults.stream()
                .map(Users::getId)
                .collect(Collectors.toList());

        // 4. 현재 사용자와의 친구 관계 및 요청 상태 확인
        Map<Long, Boolean> friendStatusMap = getFriendStatusMap(currentUserId, searchedUserIds);
        Map<Long, Boolean> requestStatusMap = getRequestStatusMap(currentUserId, searchedUserIds);

        // 5. 검색 결과를 DTO로 변환
        List<UserSearchDto> result = searchResults.stream()
                .map(user -> UserSearchDto.from(
                        user,
                        friendStatusMap.getOrDefault(user.getId(), false),
                        requestStatusMap.getOrDefault(user.getId(), false)
                ))
                .collect(Collectors.toList());

        //  프리사인드 URL로 치환
        for (UserSearchDto dto : result) {
            String key = dto.getImageUrl(); // DB의 S3 키
            String presigned = (key == null || key.isBlank())
                    ? null
                    : fileStorageService.presignedGetUrl(key, ttl).toString();
            dto.setImageUrl(presigned);     // ← 실제로 대입!
        }

        log.info("사용자 검색 완료 - keyword: {}, 결과수: {}", trimmedKeyword, result.size());
        return result;

    }

    /**
     * 여러 사용자와의 친구 관계 상태를 일괄 조회
     */
    private Map<Long, Boolean> getFriendStatusMap(Long currentUserId, List<Long> targetUserIds) {
        Map<Long, Boolean> result = new HashMap<>();

        // 친구 관계 존재 여부 확인
        List<Friends> friendships = friendRepository.findFriendshipsByUserIds(currentUserId, targetUserIds);

        for (Friends friendship : friendships) {
            Long friendUserId = friendship.getFromUser().getId().equals(currentUserId)
                    ? friendship.getToUser().getId()
                    : friendship.getFromUser().getId();
            result.put(friendUserId, true);
        }

        return result;
    }

    /**
     * 여러 사용자와의 친구 요청 상태를 일괄 조회
     */
    private Map<Long, Boolean> getRequestStatusMap(Long currentUserId, List<Long> targetUserIds) {
        Map<Long, Boolean> result = new HashMap<>();

        // 진행중인 친구 요청 존재 여부 확인 (보낸 요청 + 받은 요청)
        List<FriendRequest> pendingRequests = friendRequestRepository
                .findPendingRequestsByUserIds(currentUserId, targetUserIds);

        for (FriendRequest request : pendingRequests) {
            Long otherUserId = request.getFromUser().getId().equals(currentUserId)
                    ? request.getToUser().getId()
                    : request.getFromUser().getId();
            result.put(otherUserId, true);
        }

        return result;
    }

    @Override
    @Transactional
    public void deleteFriend(Long currentUserId, Long friendId) {
        log.info("친구 삭제 시작 - userId: {}, friendId: {}", currentUserId, friendId);

        // 1. 친구 관계 조회 (양방향)
        Friends friendship = friendRepository.findByUserIds(currentUserId, friendId)
                .orElseThrow(() -> new IllegalArgumentException("친구 관계를 찾을 수 없습니다."));

        // 2. 친구 관계 삭제
        friendRepository.delete(friendship);

        log.info("친구 삭제 완료 - friendshipId: {}", friendship.getIdx());
    }
}
