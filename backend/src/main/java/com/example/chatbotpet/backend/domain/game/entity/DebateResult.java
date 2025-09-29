package com.example.chatbotpet.backend.domain.game.entity;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "debate_result")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DebateResult {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "debate_result_seq")
    @SequenceGenerator(name = "debate_result_seq", sequenceName = "debate_result_seq", allocationSize = 1)
    private Long idx;

    @Column(name = "room_debate_idx", nullable = false)
    private Long roomDebateIdx;

    @Column(name = "user_monsters_idx", nullable = false)
    private Long userMonstersIdx;

    @Column(name = "wit", nullable = false)
    private Integer wit; // 0-100점

    @Column(name = "engagement", nullable = false)
    private Integer engagement; // 0-100점

    @Column(name = "persuasion", nullable = false)
    private Integer persuasion; // 0-100점

    @Column(name = "persona", nullable = false)
    private Integer persona; // 0-100점

    @Column(name = "total", nullable = false)
    private Integer total;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
    }
}
