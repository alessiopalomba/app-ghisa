package io.github.alessiopalomba.ghisa.security;

import java.util.UUID;

/** A caller known by their personal access key, not by a session (ADR 0041). */
record TokenUser(UUID userId, String keyHash) {}
