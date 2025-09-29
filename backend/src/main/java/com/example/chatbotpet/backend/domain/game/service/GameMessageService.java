package com.example.chatbotpet.backend.domain.game.service;
import com.example.chatbotpet.backend.domain.game.entity.DebateMessages;
import com.example.chatbotpet.backend.domain.game.repository.DebateMessagesRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
// 3. 메시지 저장 전담 서비스
@Service
@RequiredArgsConstructor
@Slf4j
public class GameMessageService {

    private final DebateMessagesRepository debateMessagesRepository;

    /**
     * 토론 메시지 저장
     */
    @Transactional
    public void saveDebateMessage(Long roomDebateIdx, Long monsterId, String content, Integer turnNumber) {
        try {
            log.debug("[DB Save] 토론 메시지 저장 시도 - roomDebateIdx: {}, monsterId: {}, turn: {}, contentLength: {}",
                    roomDebateIdx, monsterId, turnNumber, content != null ? content.length() : 0);

            DebateMessages message = DebateMessages.builder()
                    .roomDebateIdx(roomDebateIdx)
                    .senderMonsterIdx(monsterId)
                    .turnNumber(turnNumber)
                    .messageType("STATEMENT")
                    .content(content)
                    .build();

            DebateMessages saved = debateMessagesRepository.save(message);
            log.info("💾 토론 메시지 저장 완료 - ID: {}, roomDebateIdx: {}, 턴: {}",
                    saved.getIdx(), roomDebateIdx, turnNumber);
        } catch (org.springframework.dao.DataAccessException dae) {
            log.error("❌ 토론 메시지 DB 저장 실패(DataAccessException) - roomDebateIdx: {}, turn: {}, 오류: {}",
                    roomDebateIdx, turnNumber, dae.getMessage(), dae);
            throw dae;
        } catch (RuntimeException re) {
            log.error("❌ 토론 메시지 DB 저장 실패(RuntimeException) - roomDebateIdx: {}, turn: {}, 오류: {}",
                    roomDebateIdx, turnNumber, re.getMessage(), re);
            throw re;
        }
    }
}
