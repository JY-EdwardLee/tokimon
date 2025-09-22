package com.example.chatbotpet.backend.domain.game.repository;

import com.example.chatbotpet.backend.domain.game.entity.DebateResult;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface DebateResultRepository extends JpaRepository<DebateResult, Long> {
    List<DebateResult> findByRoomDebateIdx(Long roomDebateIdx);
    List<DebateResult> findByUserMonstersIdx(Long userMonstersIdx);
}
