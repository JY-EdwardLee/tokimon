package com.example.chatbotpet.backend.domain.community.entity;

import jakarta.persistence.*;
import lombok.*;

/**
 * 토론 주제 엔티티 - debate_topics 테이블 매핑
 */
@Entity
@Table(name = "debate_topics")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DebateTopics {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "debate_topics_seq")
    @SequenceGenerator(name = "debate_topics_seq", sequenceName = "debate_topics_seq", allocationSize = 1)
    private Long idx;

    @Column(name = "topic_title", nullable = false, length = 200)
    private String topicTitle; // "물복 VS 딱복"

    @Column(name = "position_a", nullable = false, length = 100)
    private String positionA; // "물복"

    @Column(name = "position_b", nullable = false, length = 100)
    private String positionB; // "딱복"

}
