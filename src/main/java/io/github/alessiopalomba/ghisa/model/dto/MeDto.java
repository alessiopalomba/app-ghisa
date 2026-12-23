package io.github.alessiopalomba.ghisa.model.dto;

/** Who is using the app. With the login off (development) there is no person: {@code login} is false and the rest empty. */
public record MeDto(boolean login, String email, String name, String role) {
}
