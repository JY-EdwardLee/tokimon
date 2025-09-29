package com.example.chatbotpet.backend.domain.game.repository;

import com.example.chatbotpet.backend.domain.game.entity.DebateMessages;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface DebateMessagesRepository extends JpaRepository<DebateMessages, Long> {
    List<DebateMessages> findByRoomDebateIdxOrderByTurnNumber(Long roomDebateIdx);
    List<DebateMessages> findByRoomDebateIdxAndSenderMonsterIdx(Long roomDebateIdx, Long senderMonsterIdx);
}