package com.example.chatbotpet.backend.domain.community.repository;

import com.example.chatbotpet.backend.domain.community.entity.CommunityRoom;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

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
}

