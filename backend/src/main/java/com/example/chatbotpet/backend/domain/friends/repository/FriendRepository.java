package com.example.chatbotpet.backend.domain.friends.repository;
import com.example.chatbotpet.backend.domain.friends.entity.Friends;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

// 친구 관계 조회- 확정된 친구 리스트

@Repository
public interface FriendRepository extends JpaRepository<Friends, Long> {

    /*
    두 사용자 간 이미 친구 관계 존재하는지 조회
    양방향으로 체크 (a->b , b->a)
     */
    boolean existsByFromUserIdAndToUserIdOrToUserIdAndFromUserId(
            Long fromUserId1, Long toUserId1,
            Long fromUserId2, Long toUserId2
    );


}
