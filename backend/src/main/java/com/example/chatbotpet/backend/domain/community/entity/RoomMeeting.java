package com.example.chatbotpet.backend.domain.community.entity;

import jakarta.persistence.*;

import lombok.*;

import java.time.LocalDateTime;

/**
 * 소개팅방 설정 엔티티 - room_meeting 테이블 매핑
 */
@Entity
@Table(name = "room_meeting")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class RoomMeeting {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "room_meeting_seq")
    @SequenceGenerator(name = "room_meeting_seq", sequenceName = "room_meeting_seq", allocationSize = 1)
    private Long idx;

    @Column(name = "community_room_idx", nullable = false)
    private Long communityRoomIdx;

    @Column(name = "meeting_theme_idx", nullable = false)
    private Long meetingThemeIdx;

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


