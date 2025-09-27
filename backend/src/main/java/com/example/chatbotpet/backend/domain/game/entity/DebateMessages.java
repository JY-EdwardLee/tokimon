package com.example.chatbotpet.backend.domain.game.entity;
import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import com.fasterxml.jackson.databind.JsonNode;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "debate_messages")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DebateMessages {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "debate_messages_seq")
    @SequenceGenerator(name = "debate_messages_seq", sequenceName = "debate_messages_seq", allocationSize = 1)
    private Long idx;

    @Column(name = "room_debate_idx", nullable = false)
    private Long roomDebateIdx;

    @Column(name = "sender_monster_idx", nullable = false)
    private Long senderMonsterIdx;

    @Column(name = "turn_number", nullable = false)
    private Integer turnNumber;

    @Column(name = "message_type", nullable = false, length = 20)
    private String messageType; // 'STATEMENT', 'CHOICE_OPTIONS', 'CHOICE_RESPONSE'

    @Column(name = "content", nullable = false, columnDefinition = "TEXT")
    private String content;

    @Column(name = "choice_options", columnDefinition = "jsonb")
    @JdbcTypeCode(SqlTypes.JSON) // Hibernate 6 JSON 매핑
    private JsonNode choiceOptions; // JSON 형태로 저장 (null 가능)

    @Column(name = "selected_choice")
    private Integer selectedChoice;

    @Column(name = "reference_message_id")
    private Long referenceMessageId;

    @Column(name = "sent_at", nullable = false)
    private LocalDateTime sentAt;

    @PrePersist
    protected void onCreate() {
        sentAt = LocalDateTime.now();
    }


}
