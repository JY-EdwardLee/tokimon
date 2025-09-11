package com.example.chatbotpet.backend.domain.community.repository;

import com.example.chatbotpet.backend.domain.community.entity.DebateTopics;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

// 토론 주제 데이터 접근 인터페이스
@Repository
public interface DebateTopicsRepository extends JpaRepository<DebateTopics, Long > {

    // 랜덤 토론 주제 선택 
    // postgreSQL의 RANDOM() 함수 사용
    @Query(value = "SELECT * FROM debate_topics ORDER BY RANDOM() LIMIT 1", nativeQuery = true)
    DebateTopics findRandomTopic();
}
