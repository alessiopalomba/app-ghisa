package io.github.alessiopalomba.ghisa.model.account;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;
import java.util.Locale;
import java.util.UUID;

/** A person who may log in (table {@code app_user}, ADR 0021). The email is kept in lower case. */
@Entity
@Table(name = "app_user")
public class AppUser {

    @Id
    private UUID id;

    @Column(nullable = false, unique = true)
    private String email;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private UserRole role;

    @Column(name = "google_sub", unique = true)
    private String googleSub;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    @Column(name = "last_login_at")
    private Instant lastLoginAt;

    protected AppUser() {}

    public AppUser(UUID id, String email, UserRole role, Instant createdAt) {
        this.id = id;
        this.email = normalize(email);
        this.role = role;
        this.createdAt = createdAt;
    }

    public static String normalize(String email) {
        return email == null ? "" : email.strip().toLowerCase(Locale.ROOT);
    }

    public UUID id() {
        return id;
    }

    public String email() {
        return email;
    }

    public UserRole role() {
        return role;
    }

    public String googleSub() {
        return googleSub;
    }

    public Instant lastLoginAt() {
        return lastLoginAt;
    }

    /** Google's id for this person, written once, at the first login. */
    public void bindGoogleSub(String sub) {
        this.googleSub = sub;
    }

    public void loggedInAt(Instant when) {
        this.lastLoginAt = when;
    }

    /** The administrator's address changed in the settings: the new person has not logged in yet. */
    public void changeEmail(String newEmail) {
        this.email = normalize(newEmail);
        this.googleSub = null;
    }
}
