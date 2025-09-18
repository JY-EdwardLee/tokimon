package com.example.chatbotpet.backend.domain.user.entity;

import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDate;
import java.time.LocalDateTime;
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
        name = "users",
        uniqueConstraints = {
                @UniqueConstraint(name = "uk_users_username", columnNames = "username"),
                @UniqueConstraint(name = "uk_users_nickname", columnNames = "nickname")
        }
)
@EntityListeners(AuditingEntityListener.class)
public class Users {

        @Id
        @Column(name = "idx")
        @SequenceGenerator(
                name = "users_seq_gen",
                sequenceName = "users_seq",
                allocationSize = 1
        )
        @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "users_seq_gen")
        private Long id;

        @Column(name = "username", nullable = false, length = 50)
        private String username;

        @Column(name = "password", nullable = false, length = 200)
        private String password;

        @Column(name = "nickname", nullable = false , length = 100)
        private String nickname;

        @Column(name = "birth", nullable = false)
        private LocalDate birth;

        @Column(name = "gender", nullable = false)
        private Integer gender; // 0 : 남 , 1 : 여

        @Column(name = "image_url", length = 1000)
        private String imageUrl;

        @CreatedDate
        @Column(name = "created_at", updatable = false)
        private LocalDateTime createdAt;

        @LastModifiedDate
        @Column(name = "updated_at")
        private LocalDateTime updatedAt;

        public void changeNickname(String nickname){
                this.nickname = nickname;
        }
        public void changeImageUrl(String key) {
                this.imageUrl = key;
        }

//        public void changeNickname(String v){ this.nickname = v; }
//        public void changeBirth(LocalDate v){ this.birth = v; }
//        public void changeGender(Integer v){ this.gender = v; }
//        public void changePassword(String v){ this.password = v; }
        @Builder
        private Users(String username, String password, String nickname, LocalDate birth,
                      Integer gender, String imageUrl){
                this.username = username;
                this.password = password;
                this.nickname = nickname;
                this.birth = birth;
                this.gender = gender;
                this.imageUrl = imageUrl;
        }
}

