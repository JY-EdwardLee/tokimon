package com.example.chatbotpet.backend.domain.friends.repository;
import com.example.chatbotpet.backend.domain.friends.dto.response.FriendDto;
import com.example.chatbotpet.backend.domain.friends.entity.Friends;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import com.example.chatbotpet.backend.domain.monster.entity.UserMonsters;

import java.util.List;
import java.util.Optional;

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
     * 친구 목록을 대표 몬스터 정보와 함께 조회
     * 기존 monster 도메인의 UserMonsters 엔티티를 JOIN
     * 대표 몬스터는 반드시 존재한다고 가정 (INNER JOIN 사용)
     */
    @Query("SELECT new com.example.chatbotpet.backend.domain.friends.dto.response.FriendDto(" +
            "CASE WHEN f.fromUser.id = :userId THEN f.toUser.id ELSE f.fromUser.id END, " +        // friendId
            "CASE WHEN f.fromUser.id = :userId THEN f.toUser.nickname ELSE f.fromUser.nickname END, " + // nickname
            "CASE WHEN f.fromUser.id = :userId THEN f.toUser.imageUrl ELSE f.fromUser.imageUrl END, " + // imageUrl
            "CASE WHEN f.fromUser.id = :userId THEN f.toUser.gender ELSE f.fromUser.gender END, " +     // gender
            "f.createdAt, " +                                                                            // friendsSince
            "m.id, m.monsterName, m.type, m.level, m.wins, m.defeats, m.traits) " +                    // 대표 몬스터 정보
            "FROM Friends f " +
            "INNER JOIN UserMonsters m ON " +
            "  ((f.fromUser.id = :userId AND m.users.id = f.toUser.id) OR " +
            "   (f.toUser.id = :userId AND m.users.id = f.fromUser.id)) " +
            "  AND m.isRepcharacter = true AND m.isDeleted = false " +
            "WHERE f.fromUser.id = :userId OR f.toUser.id = :userId " +
            "ORDER BY f.createdAt DESC")
    List<FriendDto> findFriendsWithRepMonster(@Param("userId") Long userId);

    /**
     * 특정 사용자와 여러 사용자들 간의 친구 관계 조회
     */
    @Query("SELECT f FROM Friends f WHERE " +
            "(f.fromUser.id = :currentUserId AND f.toUser.id IN :targetUserIds) OR " +
            "(f.toUser.id = :currentUserId AND f.fromUser.id IN :targetUserIds)")
    List<Friends> findFriendshipsByUserIds(@Param("currentUserId") Long currentUserId,
                                           @Param("targetUserIds") List<Long> targetUserIds);


    @Query("SELECT f FROM Friends f WHERE (f.fromUser.id = :userId1 AND f.toUser.id = :userId2) OR (f.fromUser.id = :userId2 AND f.toUser.id = :userId1)")
    Optional<Friends> findByUserIds(@Param("userId1") Long userId1, @Param("userId2") Long userId2);

}
