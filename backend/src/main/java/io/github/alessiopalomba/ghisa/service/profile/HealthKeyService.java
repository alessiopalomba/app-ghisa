package io.github.alessiopalomba.ghisa.service.profile;

import io.github.alessiopalomba.ghisa.model.account.HealthToken;
import io.github.alessiopalomba.ghisa.model.dto.profile.HealthKeyDto;
import io.github.alessiopalomba.ghisa.model.dto.profile.NewHealthKeyDto;
import io.github.alessiopalomba.ghisa.repository.account.HealthTokenRepository;
import io.github.alessiopalomba.ghisa.repository.account.UserDataRepository;
import io.github.alessiopalomba.ghisa.security.CurrentUser;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** The personal access key for the iPhone shortcut (ADR 0041): one per user. The key itself is never stored or logged. */
@Service
public class HealthKeyService {

    private static final int BYTES = 32;

    private final HealthTokenRepository tokens;
    private final CurrentUser currentUser;
    private final Clock clock;
    private final UserDataRepository data;
    private final SecureRandom random = new SecureRandom();

    public HealthKeyService(
            HealthTokenRepository tokens, CurrentUser currentUser, Clock clock, UserDataRepository data) {
        this.tokens = tokens;
        this.currentUser = currentUser;
        this.clock = clock;
        this.data = data;
    }

    @Transactional(readOnly = true)
    public HealthKeyDto status() {
        return new HealthKeyDto(
                tokens.findById(currentUser.id()).map(HealthToken::createdAt).orElse(null));
    }

    /** A new key: the one before stops working. */
    @Transactional
    public NewHealthKeyDto create() {
        byte[] bytes = new byte[BYTES];
        random.nextBytes(bytes);
        String key = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        UUID user = currentUser.id();
        // The same lock as a sync under way: after this commits, the old key writes nothing more.
        data.lockUntilCommit(user);
        HealthToken token = tokens.findById(user).orElseGet(() -> new HealthToken(user));
        token.replace(hash(key), clock.instant());
        tokens.save(token);
        return new NewHealthKeyDto(key);
    }

    @Transactional
    public void revoke() {
        data.lockUntilCommit(currentUser.id());
        tokens.findById(currentUser.id()).ifPresent(tokens::delete);
    }

    /** The key as stored; empty for a wrong or revoked one. */
    @Transactional(readOnly = true)
    public Optional<HealthToken> find(String key) {
        return tokens.findByTokenHash(hash(key));
    }

    private static String hash(String key) {
        try {
            return HexFormat.of()
                    .formatHex(MessageDigest.getInstance("SHA-256").digest(key.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
