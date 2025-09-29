package com.example.chatbotpet.backend.domain.community.repository;

import com.example.chatbotpet.backend.domain.community.dto.response.JoinRoomDetail;
import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import org.springframework.data.repository.query.Param;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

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

    @Query(value = "SELECT c.idx as roomIdx, c.room_title as roomTitle, " +
            "c.community_type as communityType, " +
            "dt.topic_title as topicTitle, dt.position_a as positionA, " +
            "dt.position_b as positionB, rd.host_position as hostPosition, " +
            "mt.theme_name as meetingTheme " +
            "FROM community_room c " +
            "LEFT JOIN room_debate rd ON rd.community_room_idx = c.idx " +
            "LEFT JOIN debate_topics dt ON dt.idx = rd.debate_topic_idx " +
            "LEFT JOIN room_meeting rm ON rm.community_room_idx = c.idx " +
            "LEFT JOIN meeting_theme mt ON mt.idx = rm.meeting_theme_idx " +
            "WHERE c.idx = :roomId", nativeQuery = true)
    Optional<JoinRoomDetail> findRoomDetailForJoin(@Param("roomId") Long roomId);
}

