package com.example.chatbotpet.backend.domain.monster.repository;

import com.example.chatbotpet.backend.domain.monster.entity.UserMonsters;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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

    //선호 추가
    @Query("SELECT um FROM UserMonsters um WHERE um.users.id = :userId AND um.isDeleted = false")
    List<UserMonsters> findByUsersIdxAndIsDeletedFalse(@Param("userId") Long userId);

    @Query("SELECT um FROM UserMonsters um WHERE um.id = :id AND um.isDeleted = false")
    Optional<UserMonsters> findByIdxAndIsDeletedFalse(@Param("id") Long id);
}
