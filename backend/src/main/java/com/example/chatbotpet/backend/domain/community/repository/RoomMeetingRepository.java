package com.example.chatbotpet.backend.domain.community.repository;
import com.example.chatbotpet.backend.domain.community.entity.RoomMeeting;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;
/**
 * 소개팅방 세부 정보 데이터 접근 인터페이스
 */
@Repository
public interface RoomMeetingRepository extends JpaRepository<RoomMeeting, Long>{

    /**
     * 커뮤니티 룸 ID로 소개팅방 정보 조회
     */
    Optional<RoomMeeting> findByCommunityRoomIdx(Long communityRoomIdx);

    @Modifying
    @Transactional
    @Query("DELETE FROM RoomMeeting rm WHERE rm.communityRoomIdx = :communityRoomIdx")
    void deleteByCommunityRoomIdx(@Param("communityRoomIdx") Long communityRoomIdx);

}
