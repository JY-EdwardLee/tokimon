package com.example.chatbotpet.backend.domain.chat.entity;

import jakarta.persistence.*;
import lombok.Data;

import java.time.OffsetDateTime;

@Entity
@Table(name = "personal_chat_messages")
@SequenceGenerator(name = "pcm_seq", sequenceName = "personal_chat_messages_seq", allocationSize = 1)
@Data
public class PersonalChatMessage {

    public enum Status { PENDING, SENT, COMPLETED }

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "pcm_seq")
    private Long idx;

    @Column(name = "personal_chat_idx", nullable = false)
    private Long personalChatIdx;

    @Column(name = "user_question", nullable = false, columnDefinition = "text")
    private String userQuestion;

    @Column(name = "bot_response", columnDefinition = "text")
    private String botResponse;

    @Column(name = "question_time", nullable = false)
    private OffsetDateTime questionTime;

    @Column(name = "response_time")
    private OffsetDateTime responseTime;

    // "PENDING" | "SENT" | "COMPLETED"
    @Column(name = "status", length = 20, nullable = false)
    private String status = "PENDING";

    @Column(name = "ai_metadata", columnDefinition = "jsonb")
    private String aiMetadata;
}