package com.example.chatbotpet.backend.domain.chat.entity;

import jakarta.persistence.*;
import lombok.Data;

import java.time.LocalDate;
import java.time.OffsetDateTime;

@Entity
@Table(name = "personal_chat",
        uniqueConstraints = @UniqueConstraint(columnNames = {"users_idx", "user_monsters_idx", "chat_date"}))
@SequenceGenerator(name = "pc_seq", sequenceName = "personal_chat_seq", allocationSize = 1)
@Data
public class PersonalChat {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "pc_seq")
    private Long idx;

    @Column(name = "users_idx", nullable = false)
    private Long usersIdx;

    @Column(name = "user_monsters_idx", nullable = false)
    private Long userMonstersIdx;

    @Column(name = "chat_date", nullable = false)
    private LocalDate chatDate;

    @Column(name = "message_count", nullable = false)
    private int messageCount = 0;

    @Column(name = "session_id", nullable = false)
    private Long sessionId;

    @Column(name = "created_at", nullable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();
}