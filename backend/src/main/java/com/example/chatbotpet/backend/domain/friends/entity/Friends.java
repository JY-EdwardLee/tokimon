package com.example.chatbotpet.backend.domain.friends.entity;

import com.example.chatbotpet.backend.domain.user.entity.Users;
import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Entity
@Table(name = "friends", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"from_idx", "to_idx"})
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@EntityListeners(AuditingEntityListener.class)
public class Friends {

    @Id
    @Column(name = "idx")
    @SequenceGenerator(name = "friends_seq_gen", sequenceName = "friends_seq", allocationSize = 1)
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "friends_seq_gen")
    private Long idx;

    // 친구 요청을 보낸 사용자
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "from_idx", nullable = false)
    private Users fromUser;

    // 친구 요청을 받은 사용자
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "to_idx", nullable = false)
    private Users toUser;

    @CreatedDate
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @LastModifiedDate
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    // 생성자 (빌더 패턴)
    @Builder
    private Friends(Users fromUser, Users toUser) {
        this.fromUser = fromUser;
        this.toUser = toUser;
    }
}
