package com.example.chatbotpet.backend.domain.community.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "community_room")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class CommunityRoom {

    @Id // pk 지정
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "community_room_seq")
    @SequenceGenerator(name = "community_room_seq", sequenceName = "community_room_seq", allocationSize = 1)
    private Long idx;

    @Column(name = "users_idx", nullable = false)
    private Long usersIdx;  // 방장 ID

    @Column(name = "host_monsters_idx", nullable = false)
    private Long hostMonstersIdx; // 방장 몬스터 ID

    @Column(name = "community_type", nullable = false)
    private Integer communityType;  // 1: debate, 2:dating, 3:gossip

    @Column(name = "room_title", nullable = false, length = 100)
    private String roomTitle;

    @Column(length = 100)
    private String password;

    @Column(name = "is_private", nullable = false)
    private Boolean isPrivate = false;

    @Column(name = "room_detail", columnDefinition = "TEXT")
    private String roomDetail;

    @Column(name = "is_active", nullable = false)
    private Boolean isActive = true; // 디폴트 값 명시

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = false)
    private LocalDateTime updatedAt;

    @PrePersist
    protected void onCreate() {
        createdAt = LocalDateTime.now();
        updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }






}
