// ChatRepository.java
package com.example.chatbotpet.backend.domain.chat.repository;

import lombok.RequiredArgsConstructor;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.sql.Date;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;

@Repository
@RequiredArgsConstructor
public class ChatRepository {

    private final JdbcTemplate jdbc;
    private static final ZoneId KST = ZoneId.of("Asia/Seoul");

    /** 하루 1세션 업서트: 있으면 기존 idx, 없으면 새로 만들고 idx 반환 */
    public long upsertTodaySession(long userId, long monsterId) {
        LocalDate today = LocalDate.now(KST);
        String sql = """
            INSERT INTO personal_chat (users_idx, user_monsters_idx, chat_date, message_count)
            VALUES (?, ?, ?, 0)
            ON CONFLICT (users_idx, user_monsters_idx, chat_date)
            DO UPDATE SET message_count = personal_chat.message_count
            RETURNING idx
        """;
        return jdbc.queryForObject(sql, Long.class, userId, monsterId, Date.valueOf(today));
    }

    /** 몬스터 정보 조회 */
    public Map<String,Object> getMonsterInfo(long userMonsterId) {
        String sql = """
            SELECT idx, type, level, affection
            FROM user_monsters
            WHERE idx = ?
            LIMIT 1
        """;
        var list = jdbc.queryForList(sql, userMonsterId);
        return list.isEmpty() ? null : list.get(0);
    }


}
