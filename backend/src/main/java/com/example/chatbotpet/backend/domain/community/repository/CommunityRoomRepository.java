package com.example.chatbotpet.backend.domain.community.repository;

import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

/**
 * 커뮤니티 게임방 데이터 접근 인터페이스
 * 기본 CRUD + 커스텀 쿼리 메서드
 */
@Repository
public interface CommunityRoomRepository extends JpaRepository<CommunityRoom,Long> {
    // 기본 메서드들은 JpaRepository에서 자동 제공:
    // save(), findById(), findAll(), deleteById() 등

    // 커스텀 쿼리 메서드 (나중에 추가 예정)
    // List<CommunityRoom> findByUserIdxAndIsActiveTrue(Long userIdx);

    /**
     * 다중 필터링을 지원하는 방 목록 조회
     */
    @Query("SELECT cr FROM CommunityRoom cr " +
            "WHERE cr.isActive = true " +
            "AND (:communityType IS NULL OR cr.communityType = :communityType) " +
            "AND (:includePrivate = true OR cr.isPrivate = false) " +
            "ORDER BY cr.createdAt DESC")
    List<CommunityRoom> findRoomsWithFilters(
            @Param("communityType") Integer communityType,
            @Param("includePrivate") Boolean includePrivate
    );

    /**
     * 방장 권한 확인
     */
    @Query("SELECT CASE WHEN COUNT(cr) > 0 THEN true ELSE false END " +
            "FROM CommunityRoom cr WHERE cr.idx = :roomId AND cr.usersIdx = :userId")
    Boolean isHostOfRoom(@Param("roomId") Long roomId, @Param("userId") Long userId);
}

