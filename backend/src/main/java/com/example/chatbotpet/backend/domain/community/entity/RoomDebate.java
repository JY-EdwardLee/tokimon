package com.example.chatbotpet.backend.domain.community.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * 토론방 설정 엔티티 - room_debate 테이블 매핑
 */
@Entity
@Table(name = "room_debate")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class RoomDebate {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "room_debate_seq")
    @SequenceGenerator(name = "room_debate_seq", sequenceName = "room_debate_seq", allocationSize = 1)
    private Long idx;

    @Column(name = "community_room_idx", nullable = false)
    private Long communityRoomIdx;

    @Column(name = "debate_topic_idx", nullable = false)
    private Long debateTopicIdx;

    @Column(name = "debate_mode", nullable = false, length = 100)
    private String debateMode; // "MONSTER_FREE", "USER_CHOICE"

    @Column(name = "topic_selection_type", nullable = false, length = 100)
    private String topicSelectionType; // "DIRECT", "RANDOM"

    @Column(name = "host_position", nullable = false, length = 100)
    private String hostPosition; // "A", "B"

    @Column(name = "current_turn")
    private Integer currentTurn = 0; // 디폴트 값 명시

    @Column(name = "max_turns")
    private Integer maxTurns = 20; // 디폴트 값 명시

    @Column(name = "game_status", length = 20)
    private String gameStatus = "WAITING"; // 디폴트 값 명시

    @Column(name = "winner_monster_idx")
    private Long winnerMonsterIdx;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "finished_at")
    private LocalDateTime finishedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }




}
