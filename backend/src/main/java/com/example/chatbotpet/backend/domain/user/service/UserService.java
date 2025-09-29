package com.example.chatbotpet.backend.domain.user.service;
import com.example.chatbotpet.backend.domain.user.entity.Users;
import com.example.chatbotpet.backend.domain.user.repository.UsersRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Optional;
// 선호 추가
/**
 * 사용자 정보 조회 전용 서비스
 * - 다른 도메인에서 사용자 정보가 필요할 때 사용
 * - AuthService와 분리하여 단일 책임 원칙 준수
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class UserService {

    private final UsersRepository usersRepository;

    /**
     * 사용자 ID로 사용자명 조회
     * @param userId 사용자 ID
     * @return 사용자명 (없으면 "Unknown User")
     */
    @Transactional(readOnly = true)
    public String getUsername(Long userId) {
        return usersRepository.findById(userId)
                .map(Users::getUsername)
                .orElse("Unknown User");
    }

    /**
     * 사용자 ID로 닉네임 조회
     * @param userId 사용자 ID
     * @return 닉네임 (없으면 "Unknown User")
     */
    @Transactional(readOnly = true)
    public String getNickname(Long userId) {
        return usersRepository.findById(userId)
                .map(Users::getNickname)
                .orElse("Unknown User");
    }

    /**
     * 사용자 ID로 사용자 엔티티 조회
     * @param userId 사용자 ID
     * @return 사용자 엔티티 Optional
     */
    @Transactional(readOnly = true)
    public Optional<Users> findById(Long userId) {
        return usersRepository.findById(userId);
    }

    /**
     * 사용자 존재 여부 확인
     * @param userId 사용자 ID
     * @return 존재 여부
     */
    @Transactional(readOnly = true)
    public boolean existsById(Long userId) {
        return usersRepository.existsById(userId);
    }

    /**
     * 닉네임으로 사용자 검색 (친구 기능에서 활용 가능)
     * @param keyword 검색 키워드
     * @param excludeUserId 제외할 사용자 ID
     * @return 검색된 사용자 목록
     */
//    @Transactional(readOnly = true)
//    public List<Users> searchUsersByNickname(String keyword, Long excludeUserId) {
//        return usersRepository.searchUsersByNickname(keyword, excludeUserId,
//                PageRequest.of(0, 20));
//    }
}
