package com.example.chatbotpet.backend.domain.community.entity;


import jakarta.persistence.*;
import lombok.*;
/**
 * 소개팅 테마 엔티티 - meeting_theme 테이블 매핑
 * 소개팅방에서 선택할 수 있는 테마 정보 저장
 */
@Entity
@Table(name = "meeting_theme")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class MeetingTheme {

    @Id
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "meeting_theme_seq")
    @SequenceGenerator(name = "meeting_theme_seq", sequenceName = "meeting_theme_seq", allocationSize = 1)
    private Long idx;

    @Column(name = "theme_name", nullable = false, length = 20)
    private String themeName;  // "cafe", "restaurant", "bar", "park"
}
