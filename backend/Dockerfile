# Backend image (ADR 0015). Build: docker build -t app-ghisa backend
# Configuration only from environment variables, never baked in: see deploy/compose.yaml and .env.example.
FROM maven:3.9-eclipse-temurin-25 AS build
WORKDIR /build
COPY pom.xml .
COPY src src
# Tests run in CI on every PR; the image build only packages.
RUN mvn --batch-mode --no-transfer-progress -DskipTests package

FROM eclipse-temurin:25-jre
# curl only to fetch the Claude Code installer.
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
# A home folder: Claude Code installs there and writes its own state there.
RUN useradd --system --uid 10001 --create-home app
USER app
# Claude Code for the chat and the proposals (ADR 0017, 0025), pinned; the official installer checks what it downloads.
# It signs in only at run time, with CLAUDE_CODE_OAUTH_TOKEN: no credential is baked into the image.
ARG CLAUDE_CODE_VERSION=2.1.356
ENV PATH="/home/app/.local/bin:${PATH}"
RUN curl -fsSL https://claude.ai/install.sh -o /tmp/install.sh && bash /tmp/install.sh "${CLAUDE_CODE_VERSION}" \
    && rm /tmp/install.sh && claude --version
# Only now: set earlier it also stops the installer from finishing.
ENV DISABLE_UPDATES=1
WORKDIR /app
COPY --from=build /build/target/app-ghisa-*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
