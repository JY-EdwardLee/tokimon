//// UpdateMeRequest.java (class 버전)
//package com.example.chatbotpet.backend.domain.user.dto;
//
//import jakarta.validation.constraints.*;
//import org.springframework.format.annotation.DateTimeFormat;
//import java.time.LocalDate;
//import lombok.Getter;
//import lombok.Setter;
//import lombok.NoArgsConstructor;
//
//@Getter @Setter
//@NoArgsConstructor
//public class UpdateMeRequest {
//
//    @Size(min = 2, max = 20, message = "닉네임은 2~20자")
//    private String nickname; // 선택
//
//    @DateTimeFormat(iso = DateTimeFormat.ISO.DATE)
//    private LocalDate birth; // 선택 (YYYY-MM-DD)
//
//    @Min(0) @Max(2)
//    private Integer gender;  // 선택
//
//    @Size(min = 8, max = 64, message = "비밀번호는 8~64자")
//    private String newPassword;      // 선택
//
//    private String confirmPassword;  // 선택 (newPassword 있으면 필수)
//}
