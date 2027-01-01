package io.github.alessiopalomba.ghisa.model.account;

/** What a logged-in person may do. Only the administrator has the Hevy key and Claude of the owner (ADR 0021). */
public enum UserRole {
    ADMIN,
    USER
}
