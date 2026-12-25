package in.bushansirgur.moneymanager.service;

import in.bushansirgur.moneymanager.dto.AuthDTO;
import in.bushansirgur.moneymanager.dto.ProfileDTO;
import in.bushansirgur.moneymanager.dto.RegisterRequest;
import in.bushansirgur.moneymanager.entity.ProfileEntity;
import in.bushansirgur.moneymanager.repository.ProfileRepository;
import in.bushansirgur.moneymanager.util.JwtUtil;
import in.bushansirgur.moneymanager.exception.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProfileService {

    private final ProfileRepository profileRepository;
    private final EmailService emailService;
    private final PasswordEncoder passwordEncoder;
    private final JwtUtil jwtUtil;

    @Value("${app.activation.url}")
    private String activationURL;

    public ProfileDTO registerProfile(RegisterRequest request) {
        String email = normalizeEmail(request.email());
        if (profileRepository.existsByEmail(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "An account with this email already exists");
        }
        boolean needsActivation = emailService.isEnabled();
        // Always a new row: the id never comes from the request.
        ProfileEntity newProfile = profileRepository.save(ProfileEntity.builder()
                .fullName(request.fullName().trim())
                .email(email)
                .password(passwordEncoder.encode(request.password()))
                .profileImageUrl(request.profileImageUrl())
                .isActive(!needsActivation)
                .activationToken(needsActivation ? UUID.randomUUID().toString() : null)
                .build());
        if (needsActivation) {
            String link = activationURL + "/api/v1.0/activate?token=" + newProfile.getActivationToken();
            emailService.sendEmail(email, "Activate your Money Manager account",
                    "Click on the following link to activate your account: <a href=\"" + link + "\">" + link + "</a>");
        }
        return toDTO(newProfile);
    }

    private static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    public ProfileDTO toDTO(ProfileEntity profileEntity) {
        return ProfileDTO.builder()
                .id(profileEntity.getId())
                .fullName(profileEntity.getFullName())
                .email(profileEntity.getEmail())
                .profileImageUrl(profileEntity.getProfileImageUrl())
                .createdAt(profileEntity.getCreatedAt())
                .updatedAt(profileEntity.getUpdatedAt())
                .build();
    }

    public boolean activateProfile(String activationToken) {
        return profileRepository.findByActivationToken(activationToken)
                .map(profile -> {
                    profile.setIsActive(true);
                    profile.setActivationToken(null);
                    profileRepository.save(profile);
                    return true;
                })
                .orElse(false);
    }

    public ProfileEntity getCurrentProfile() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        return profileRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new UsernameNotFoundException("Profile not found with email: " + authentication.getName()));
    }

    public ProfileDTO getOwnProfile() {
        return toDTO(getCurrentProfile());
    }

    public Map<String, Object> authenticateAndGenerateToken(AuthDTO authDTO) {
        String email = normalizeEmail(authDTO.getEmail());
        ProfileEntity profile = profileRepository.findByEmail(email).orElse(null);
        // Check the password first, so a stranger cannot learn whether an account exists or is active.
        if (profile == null || !passwordEncoder.matches(authDTO.getPassword(), profile.getPassword())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Invalid email or password");
        }
        if (!Boolean.TRUE.equals(profile.getIsActive())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "Account is not active. Please activate your account first.");
        }
        return Map.of("token", jwtUtil.generateToken(email), "user", toDTO(profile));
    }
}
