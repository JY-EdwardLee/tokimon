package com.example.chatbotpet.backend.domain.monster.service;

import com.example.chatbotpet.backend.domain.monster.ai.service.AiMonsterService;
import com.example.chatbotpet.backend.domain.monster.dto.*;
import com.example.chatbotpet.backend.domain.monster.entity.UserMonsters;
import com.example.chatbotpet.backend.domain.monster.repository.UserMonstersRepository;
import com.example.chatbotpet.backend.domain.user.entity.Users;
import com.example.chatbotpet.backend.domain.user.repository.UsersRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.reactive.function.client.WebClient;

import java.util.concurrent.ThreadLocalRandom;
import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class MonsterService {

    private final UsersRepository usersRepository;
    private final UserMonstersRepository userMonstersRepository;
    private final AiMonsterService aiMonsterService;

    @Qualifier("aiWebClient")
    private final WebClient aiWebClient;

    private static final int MAX_PER_USER = 3;
    private static final int START_LEVEL = 0;
    private static final int TYPE_MIN_INCLUSIVE = 1;   // 1:red
    private static final int TYPE_MAX_INCLUSIVE = 5;   // 5:green

    // 몬스터 생성
    @Transactional
    public CreateUserMonsterResponse create(String username, CreateUserMonsterRequest req) {
        // 1) 유저 조회
        Users user = usersRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 유저입니다."));

        // 2) 유저당 최대 3마리 제한
        long owned = userMonstersRepository.countByUsers_IdAndIsDeletedFalse(user.getId());
        if (owned >= MAX_PER_USER) {
            throw new IllegalStateException("유저는 최대 3마리까지만 보유할 수 있습니다.");
        }

        // 3) 타입 랜덤(1~5), 레벨 0
        int randomType = ThreadLocalRandom.current()
                .nextInt(TYPE_MIN_INCLUSIVE, TYPE_MAX_INCLUSIVE + 1);
        boolean isFirst = (owned == 0);

        // 4) 엔티티 생성 & 저장
        UserMonsters saved = userMonstersRepository.save(
                UserMonsters.builder()
                        .users(user)
                        .monsterName(req.getMonsterName())
                        .callName(req.getCallName())
                        .speechStyle(req.getSpeechStyle())
                        .traits(req.getTrait())
                        .type(randomType)
                        .level(START_LEVEL)
                        .isRepcharacter(isFirst) // 첫 생성이면 대표로
                        .build()
        );

        sendToAiServer(user, saved);

        // 5) 응답 변환
        return CreateUserMonsterResponse.builder()
                .userMonsterId(saved.getId())
                .monsterName(saved.getMonsterName())
                .callName(saved.getCallName())
                .speechStyle(saved.getSpeechStyle())
                .createdAt(saved.getCreatedAt())
                .updatedAt(saved.getUpdatedAt())
                .build();

    }

    // 몬스터 생성 시 AI 서버에서 요청
    private void sendToAiServer(Users user, UserMonsters monster) {
        aiWebClient.post()
                .uri(uriBuilder -> uriBuilder
                        .path("/pairs/")
                        .queryParam("user_id", user.getId())
                        .queryParam("monster_id", monster.getId())  // 메인서버 PK
                        .queryParam("monster_name", monster.getMonsterName())
                        .queryParam("user_nickname",monster.getCallName() ) // Users 엔티티에 필드 있다고 가정
                        .queryParam("monster_traits", monster.getTraits())
                        .queryParam("speech_style", monster.getSpeechStyle())
                        .build())
                .retrieve()
                .bodyToMono(String.class)
                .doOnNext(res -> log.info("[AI] 몬스터 생성 연동 성공: {}", res))
                .doOnError(err -> log.error("[AI] 몬스터 생성 연동 실패", err))
                .subscribe(); // 비동기 실행
    }

    // 내 몬스터 전체 리스트 조회
    @Transactional(readOnly = true)
    public List<GetMonsterListResponse> listMyMonsters(String username){
        Users user = usersRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 유저입니다."));

        List<UserMonsters> monsters = userMonstersRepository
                .findAllByUsers_IdAndIsDeletedFalseOrderByIsRepcharacterDescCreatedAtDesc(user.getId());

        return monsters.stream()
                .map(um -> GetMonsterListResponse.builder()
                        .userMonsterId(um.getId())
                        .monsterName(um.getMonsterName())
                        .type(um.getType())
                        .level(um.getLevel())
                        .isRepcharacter(um.getIsRepcharacter())
                        .createdAt(um.getCreatedAt())
                        .build())
                .toList();
    }

    // 특정 몬스터 상세정보 조회
    @Transactional(readOnly = true)
    public MonsterDetailResponse getDetail(String username, Long userMonsterId) {
        Users user = usersRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 유저입니다."));

        UserMonsters um = userMonstersRepository.findByIdAndUsers_Id(userMonsterId, user.getId())
                .orElseThrow(() -> new IllegalArgumentException("몬스터를 찾을 수 없습니다."));

        if (Boolean.TRUE.equals(um.getIsDeleted())) {
            throw new IllegalArgumentException("삭제된 몬스터입니다.");
        }

        return MonsterDetailResponse.builder()
                .monsterName(um.getMonsterName())
                .level(um.getLevel())
                .speechStyle(um.getSpeechStyle())
                .affection(um.getAffection())
                .type(um.getType())
                .wins(um.getWins())
                .defeats(um.getDefeats())
                .createdAt(um.getCreatedAt())
                .build();
    }

    // 특정 몬스터 상세정보 변경
    @Transactional
    public UpdateMonsterDetailResponse updateDetail(String username, Long userMonsterId, UpdateMonsterDetailRequest req) {
        Users user = usersRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 유저입니다. "));

        UserMonsters um = userMonstersRepository.findByIdAndUsers_Id(userMonsterId, user.getId())
                .orElseThrow(() -> new IllegalArgumentException("몬스터를 찾을 수 없습니다."));

        if (Boolean.TRUE.equals(um.getIsDeleted())) {
            throw new IllegalArgumentException("삭제된 몬스터입니다.");
        }

        if (req.getMonsterName() != null){
            String name = req.getMonsterName().trim();
            if (!name.isEmpty()){
                um.changeMonsterName(name);
            }
        }

        if(req.getSpeechStyle() != null){
            um.changeSpeechStyle(req.getSpeechStyle());
        }


        aiMonsterService.monsterInfoUpdate(user.getId(), um.getId(), req.getMonsterName(),req.getSpeechStyle());


        userMonstersRepository.save(um);

        return UpdateMonsterDetailResponse.builder()
                .userMonsterId(um.getId())
                .monsterName(um.getMonsterName())
                .speechStyle(um.getSpeechStyle())
                .updatedAt(um.getUpdatedAt())
                .build();    }

    // 대표 몬스터 변경
    @Transactional
    public UpdateRepresentativeResponse changeRepresentative(String username, Long userMonsterId ) {
        Users user = usersRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 유저입니다."));

        UserMonsters target = userMonstersRepository.findByIdAndUsers_Id(userMonsterId, user.getId())
                .orElseThrow(() -> new IllegalArgumentException("몬스터를 찾을 수 없습니다."));
        if (Boolean.TRUE.equals(target.getIsDeleted())) {
            throw new IllegalArgumentException("삭제된 몬스터입니다.");
        }

        // 내 몬스터 전체 조회
        List<UserMonsters> all = userMonstersRepository
                .findAllByUsers_IdAndIsDeletedFalseOrderByIsRepcharacterDescCreatedAtDesc(user.getId());

        // 단 1마리면 항상 대표 유지 (클릭해도 상태 그대로 반환)
        if (all.size() == 1) {
            return UpdateRepresentativeResponse.builder()
                    .userMonsterId(target.getId())
                    .isRepcharacter(target.getIsRepcharacter()) // 보통 true
                    .build();
        }

        // 별 클릭 상황별 처리
        if (Boolean.TRUE.equals(target.getIsRepcharacter())) {
            // [채워진 별 클릭] → 현재 대표 해제 + createdAt 가장 오래된 몬스터를 대표로
            UserMonsters fallback = all.stream()
                    .filter(m -> !m.getId().equals(target.getId()))
                    .min(java.util.Comparator.comparing(UserMonsters::getCreatedAt))
                    .orElseThrow(() -> new IllegalStateException("대표 대체 몬스터를 찾을 수 없습니다."));

            // 순서: 해제 → 지정 (유니크 인덱스 고려 시 안전)
            target.unmarkRepCharacter();
            fallback.markAsRepCharacter();

            //  변경: 클릭한 몬스터(target)의 최종 상태를 응답
            return UpdateRepresentativeResponse.builder()
                    .userMonsterId(target.getId())
                    .isRepcharacter(target.getIsRepcharacter()) // false
                    .build();

        } else {
            // [빈 별 클릭] → target을 대표로, 기존 대표 해제
            userMonstersRepository.findByUsers_IdAndIsRepcharacterTrueAndIsDeletedFalse(user.getId())
                    .ifPresent(cur -> { if (!cur.getId().equals(target.getId())) cur.unmarkRepCharacter(); });

            target.markAsRepCharacter();

            //  그대로: 클릭한 몬스터(target)의 최종 상태를 응답
            return UpdateRepresentativeResponse.builder()
                    .userMonsterId(target.getId())
                    .isRepcharacter(target.getIsRepcharacter()) // true
                    .build();
        }
    }

    @Transactional
    public List<GetMonsterListResponse> deleteMonster(String username, Long userMonsterId) {

        Users user = usersRepository.findByUsername(username)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 유저입니다."));


        UserMonsters target = userMonstersRepository.findByIdAndUsers_Id(userMonsterId, user.getId())
                .orElseThrow(() -> new IllegalArgumentException("몬스터를 찾을 수 없습니다."));
        if (Boolean.TRUE.equals(target.getIsDeleted())) {
            throw new IllegalArgumentException("이미 삭제된 몬스터입니다.");
        }

        // 마지막 1마리는 삭제 불가
        List<UserMonsters> active = userMonstersRepository
                .findAllByUsers_IdAndIsDeletedFalseOrderByIsRepcharacterDescCreatedAtDesc(user.getId());
        if (active.size() <= 1) {
            throw new IllegalStateException("마지막 몬스터는 삭제할 수 없습니다.");
        }

        // 대표 삭제 시 대체 대표 선정(생성일 가장 오래된)
        boolean wasRep = Boolean.TRUE.equals(target.getIsRepcharacter());
        target.softDelete(); // isDeleted=true, deletedAt=now

        if (wasRep) {
            // active 리스트에는 아직 target이 포함되어 있으므로 제외 후 최오래 생성일 선택
            UserMonsters fallback = active.stream()
                    .filter(m -> !m.getId().equals(target.getId()))
                    .min(java.util.Comparator.comparing(UserMonsters::getCreatedAt))
                    .orElseThrow(() -> new IllegalStateException("대표 대체 몬스터를 찾을 수 없습니다."));
            if (!Boolean.TRUE.equals(fallback.getIsRepcharacter())) {
                fallback.markAsRepCharacter();
            }
        }

        // 남은 몬스터 목록 재조회(삭제 제외, 대표 우선) 후 매핑
        List<UserMonsters> remaining = userMonstersRepository
                .findAllByUsers_IdAndIsDeletedFalseOrderByIsRepcharacterDescCreatedAtDesc(user.getId());

        return remaining.stream()
                .map(um -> GetMonsterListResponse.builder()
                        .userMonsterId(um.getId())
                        .monsterName(um.getMonsterName())
                        .type(um.getType())
                        .level(um.getLevel())
                        .isRepcharacter(um.getIsRepcharacter())
                        .createdAt(um.getCreatedAt())
                        .build())
                .toList();
    }

}