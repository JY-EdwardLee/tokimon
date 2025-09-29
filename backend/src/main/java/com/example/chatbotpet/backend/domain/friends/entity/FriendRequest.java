package com.example.chatbotpet.backend.domain.friends.entity;


import com.example.chatbotpet.backend.domain.user.entity.Users;
import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Entity
@Table(name = "friend_requests", uniqueConstraints = {
        @UniqueConstraint(columnNames = {"from_idx", "to_idx"}) // 중복 요청 방지
})
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@EntityListeners(AuditingEntityListener.class)
public class FriendRequest {

    @Id
    @Column(name = "idx")
    @SequenceGenerator(name = "friend_requests_seq_gen", sequenceName = "friend_requests_seq", allocationSize = 1)
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "friend_requests_seq_gen")
    private Long id;

    // 친구 요청을 보낸 사용자
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "from_idx", nullable = false)
    private Users fromUser;

    // 친구 요청을 받은 사용자
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "to_idx", nullable = false)
    private Users toUser;

    // 요청 상태: 0(대기중), 1(수락됨), 2(거절됨)
    @Column(name = "acceptance", nullable = false)
    private Integer acceptance = 0;

    @CreatedDate
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @LastModifiedDate
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    // 생성자
    @Builder
    private FriendRequest(Users fromUser, Users toUser) {
        this.fromUser = fromUser;
        this.toUser = toUser;
        this.acceptance = 0; // 기본값: 대기중
    }

    // 친구 요청 수락
    public void accept() {
        this.acceptance = 1;
    }

    // 친구 요청 거절
    public void reject() {
        this.acceptance = 2;
    }
}
