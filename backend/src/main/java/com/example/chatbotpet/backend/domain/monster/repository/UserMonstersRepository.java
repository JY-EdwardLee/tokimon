package com.example.chatbotpet.backend.domain.monster.repository;

import com.example.chatbotpet.backend.domain.monster.entity.UserMonsters;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserMonstersRepository extends JpaRepository<UserMonsters, Long> {

    // 유저가 가진 "삭제되지 않은" 몬스터 수 (최대 3마리 제한 체크용)
    long countByUsers_IdAndIsDeletedFalse(Long userId);

    // 특정 몬스터가 내 소유가 맞는지 확인할 때
    Optional<UserMonsters> findByIdAndUsers_Id(Long userMonsterId, Long userId);

    // 내 대표 캐릭터 찾기(있으면)
    Optional<UserMonsters> findByUsers_IdAndIsRepcharacterTrueAndIsDeletedFalse(Long userId);

    // 내 몬스터 목록 가져오기(삭제 제외 , 대표 우선)
    List<UserMonsters> findAllByUsers_IdAndIsDeletedFalseOrderByIsRepcharacterDescCreatedAtDesc(Long userId);

    Optional<UserMonsters> findByIdAndUsers_IdAndIsDeletedFalse(Long userMonsterId, Long userId);

    // (선택) 내 몬스터 이름 중복 방지하고 싶을 때 사용
    boolean existsByUsers_IdAndMonsterNameAndIsDeletedFalse(Long userId, String monsterName);
}
