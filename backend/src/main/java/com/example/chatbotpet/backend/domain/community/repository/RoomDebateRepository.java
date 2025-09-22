package com.example.chatbotpet.backend.domain.community.repository;

import com.example.chatbotpet.backend.domain.community.entity.RoomDebate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

/**
 * 토론방 세부 정보 데이터 접근 인터페이스
 */
@Repository
public interface RoomDebateRepository extends JpaRepository<RoomDebate, Long> {
//     커뮤니티 룸 ID로 토론방 정보 조회
     Optional<RoomDebate> findByCommunityRoomIdx(Long communityRoomIdx);

     @Modifying
     @Transactional
     @Query("DELETE FROM RoomDebate rd WHERE rd.communityRoomIdx = :communityRoomIdx")
     void deleteByCommunityRoomIdx(@Param("communityRoomIdx") Long communityRoomIdx);

}
