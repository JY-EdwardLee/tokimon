package com.example.chatbotpet.backend.domain.friends.repository;

import com.example.chatbotpet.backend.domain.friends.entity.FriendRequest;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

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
}
