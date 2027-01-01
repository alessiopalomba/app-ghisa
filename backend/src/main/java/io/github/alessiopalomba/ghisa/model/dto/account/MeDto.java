package io.github.alessiopalomba.ghisa.model.dto.account;

import org.jspecify.annotations.Nullable;

/** Who is using the app. With the login off (development) there is no person: {@code login} is false and the rest empty. */
public record MeDto(
        boolean login,
        @Nullable String email,
        @Nullable String name,
        @Nullable String role) {}
