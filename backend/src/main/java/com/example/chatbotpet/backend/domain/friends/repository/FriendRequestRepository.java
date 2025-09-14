package com.example.chatbotpet.backend.domain.friends.repository;

import com.example.chatbotpet.backend.domain.friends.entity.FriendRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface FriendRequestRepository extends JpaRepository<FriendRequest, Long>{

    // 특정 사용자 간의 친구 요청이 이미 존재하는지 확인
    // from -> to 방향으로 요청이 있는지 체크
    Optional<FriendRequest> findByFromUserIdAndToUserId(Long fromUserId, Long toUserId);

    // 이미 친구 요청이 존재하는지 확인 (양방향 체크)
    boolean existsByFromUserIdAndToUserIdOrToUserIdAndFromUserId(
            Long fromUserId1, Long toUserId1,
            Long fromUserId2, Long toUserId2
    );

    // Query의 변수명은 FriendRequest변수명이랑 맞춰주기ㅏ
    // 보낸 친구 요청 목록 조회(최신순)
    @Query("SELECT fr FROM FriendRequest fr " +
            "WHERE fr.fromUser.id = :userId " +
            "ORDER BY fr.createdAt DESC")
    List<FriendRequest> findSentRequestsByUserId(@Param("userId") Long userId);

    // 받은 친구 요청 목록 조회(최신순)
    @Query("SELECT fr FROM FriendRequest fr " +
            "WHERE fr.toUser.id = :userId " +
            "ORDER BY fr.createdAt DESC")
    List<FriendRequest> findReceivedRequestsByUserId(@Param("userId") Long userId);

    // 받능 대기중인 요청만 조회(수락/거절 화면용) , friendRequest 테이블에 존재하고, 수락상태는 대기중인
    @Query("SELECT fr FROM FriendRequest fr " +
            "WHERE fr.toUser.id = :userId AND fr.acceptance = 0 " +
            "ORDER BY fr.createdAt DESC")
    List<FriendRequest> findPendingReceivedRequests(@Param("userId") Long userId);

    // 특정 요청 id와 받는 사용자 id로 친구 요청 조회
    // (본인이 받은 요청만 수락/거절 할 수 있도록
    Optional<FriendRequest> findByIdAndToUserId(Long requestId, Long toUserId);

    // 특정 요청 id와 보낸 사용자 id로 친구 요청 조회
    // (본인이 보낸 요청만 취소 가능하게)
    Optional<FriendRequest> findByIdAndFromUserId(Long requestId, Long fromUserId);

    /**
     * 특정 사용자와 여러 사용자들 간의 진행중인 친구 요청 조회
     */
    @Query("SELECT fr FROM FriendRequest fr WHERE " +
            "((fr.fromUser.id = :currentUserId AND fr.toUser.id IN :targetUserIds) OR " +
            " (fr.toUser.id = :currentUserId AND fr.fromUser.id IN :targetUserIds)) " +
            "AND fr.acceptance = 0")
    List<FriendRequest> findPendingRequestsByUserIds(@Param("currentUserId") Long currentUserId,
                                                     @Param("targetUserIds") List<Long> targetUserIds);
}

