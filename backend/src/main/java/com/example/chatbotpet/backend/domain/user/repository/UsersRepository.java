package com.example.chatbotpet.backend.domain.user.repository;

import com.example.chatbotpet.backend.domain.user.entity.Users;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
public interface UsersRepository extends JpaRepository<Users, Long> {
    boolean existsByUsername(String username);
    boolean existsByNickname(String nickname);

    boolean existsByNicknameAndIdNot(String nickname, Long excludeUserId);

    Optional<Users> findByUsername(String username);
    Optional<Users> findById(Long id);


    // 선호 추가
    /**
     * 닉네임에 특정 키워드를 포함하는 사용자 검색
     * 본인은 제외하고 검색
     */
    List<Users> findByNicknameContainingAndIdNot(String nickname, Long excludeUserId);
    /**
     * 닉네임에 특정 키워드를 포함하는 사용자 검색 (대소문자 구분 없이)
     * 본인은 제외하고 검색, 최대 20명까지 제한
     */
    @Query("SELECT u FROM Users u WHERE " +
            "LOWER(u.nickname) LIKE LOWER(CONCAT('%', :keyword, '%')) " +
            "AND u.id != :excludeUserId " +
            "ORDER BY u.nickname ASC")
    List<Users> searchUsersByNickname(@Param("keyword") String keyword,
                                      @Param("excludeUserId") Long excludeUserId,
                                      Pageable pageable);


}
