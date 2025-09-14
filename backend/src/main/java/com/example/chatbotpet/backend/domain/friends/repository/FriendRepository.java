package com.example.chatbotpet.backend.domain.friends.repository;
import com.example.chatbotpet.backend.domain.friends.dto.request.FriendDto;
import com.example.chatbotpet.backend.domain.friends.entity.Friends;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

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

    /**
     * 특정 사용자의 친구 목록을 대표 몬스터 정보와 함께 조회
     * LEFT JOIN을 사용하여 대표 몬스터가 없는 친구도 포함
     */
    @Query("SELECT new com.example.chatbotpet.backend.domain.friends.dto.response.FriendDto(" +
            "CASE WHEN f.fromUser.id = :userId THEN f.toUser.id ELSE f.fromUser.id END, " +
            "CASE WHEN f.fromUser.id = :userId THEN f.toUser.nickname ELSE f.fromUser.nickname END, " +
            "CASE WHEN f.fromUser.id = :userId THEN f.toUser.imageUrl ELSE f.fromUser.imageUrl END, " +
            "CASE WHEN f.fromUser.id = :userId THEN f.toUser.gender ELSE f.fromUser.gender END, " +
            "f.createdAt, " +
            "m.id, m.monsterName, m.level, m.wins, m.defeats) " +
            "FROM Friends f " +
            "LEFT JOIN UserMonsters m ON " +
            "  ((f.fromUser.id = :userId AND m.usersIdx = f.toUser.id) OR " +
            "   (f.toUser.id = :userId AND m.usersIdx = f.fromUser.id)) " +
            "  AND m.isRepcharacter = true " +
            "WHERE f.fromUser.id = :userId OR f.toUser.id = :userId " +
            "ORDER BY f.createdAt DESC")
    List<FriendDto> findFriendsWithRepMonster(@Param("userId") Long userId);


}
