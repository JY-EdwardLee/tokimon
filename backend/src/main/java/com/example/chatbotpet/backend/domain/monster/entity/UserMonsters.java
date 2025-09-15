package com.example.chatbotpet.backend.domain.monster.entity;

import com.example.chatbotpet.backend.domain.user.entity.Users;
import jakarta.persistence.*;
import lombok.*;
import org.springframework.data.annotation.CreatedDate;
import org.springframework.data.annotation.LastModifiedDate;
import org.springframework.data.jpa.domain.support.AuditingEntityListener;

import java.time.LocalDateTime;

@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
@Entity
@Table(
        name = "user_monsters",
        indexes = {
                @Index(name = "idx_user_monsters_user", columnList = "users_idx")
        }
)
@EntityListeners(AuditingEntityListener.class)
public class UserMonsters {

    @Id
    @Column(name = "idx")
    @SequenceGenerator(
            name = "user_monsters_seq_gen",
            sequenceName = "user_monsters_seq",
            allocationSize = 1
    )
    @GeneratedValue(strategy = GenerationType.SEQUENCE, generator = "user_monsters_seq_gen")
    private Long id;

    /** FK: users_idx → users.idx */
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "users_idx", nullable = false,
            foreignKey = @ForeignKey(name = "fk_user_monsters_users"))
    private Users users;

    /** 몬스터 애칭 (필수) */
    @Column(name = "monster_name", nullable = false, length = 8)
    private String monsterName;

    /** 사용자 애칭 (필수) */
    @Column(name = "call_name", nullable = false, length = 8)
    private String callName;

    /** 말투 (필수) : 0 무뚝뚝, 1 아부, 2 유쾌 ... */
    @Column(name = "speech_style", nullable = false)
    private Integer speechStyle;

    /** 대표 캐릭터 여부 (서비스에서 첫 생성 시 true 설정) */
    @Column(name = "is_repcharacter", nullable = false)
    private Boolean isRepcharacter = Boolean.FALSE;

    /** 몬스터 타입(1~5) — 서버에서 랜덤 선택 */
    @Column(name = "type", nullable = false)
    private Integer type;

    /** 시작 레벨 기본 0 */
    @Column(name = "level", nullable = false)
    private Integer level = 0;

    /** 특성 (필수) */
    @Column(name = "traits", nullable = false, length = 200)
    private String traits;

    /** 호감도/전적 */
    @Column(name = "affection", nullable = false)
    private Integer affection = 0;

    @Column(name = "wins", nullable = false)
    private Integer wins = 0;

    @Column(name = "defeats", nullable = false)
    private Integer defeats = 0;

    /** 소프트 삭제 */
    @Column(name = "is_deleted", nullable = false)
    private Boolean isDeleted = Boolean.FALSE;

    @Column(name = "deleted_at")
    private LocalDateTime deletedAt;

    @CreatedDate
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;

    @LastModifiedDate
    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    /* === 도메인 메서드(필요 최소) === */

    public void markAsRepCharacter() { this.isRepcharacter = true; }
    public void unmarkRepCharacter() { this.isRepcharacter = false; }

    public void changeMonsterName(String name) { this.monsterName = name; }
    public void changeSpeechStyle(Integer style) { this.speechStyle = style; }

    public void softDelete() {
        this.isDeleted = true;
        this.deletedAt = LocalDateTime.now();
    }

    public void recordWin() { this.wins += 1; }

    public void recordDefeat() { this.defeats += 1; }

    @Builder
    private UserMonsters(Users users,
                         String monsterName,
                         String callName,
                         Integer speechStyle,
                         Integer type,
                         Integer level,
                         String traits,
                         Boolean isRepcharacter) {
        this.users = users;
        this.monsterName = monsterName;
        this.callName = callName;
        this.speechStyle = speechStyle;
        this.type = type;
        this.level = (level != null) ? level : 0;
        this.traits = traits;
        if (isRepcharacter != null) this.isRepcharacter = isRepcharacter;
    }
}
