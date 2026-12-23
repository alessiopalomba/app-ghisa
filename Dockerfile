# Backend image (ADR 0015). Build: docker build -t app-hevy-insights .
# Configuration only from environment variables, never baked in: see compose.yaml and .env.example.
FROM maven:3.9-eclipse-temurin-25 AS build
WORKDIR /build
COPY pom.xml .
COPY src src
# Tests run in CI on every PR; the image build only packages.
RUN mvn --batch-mode --no-transfer-progress -DskipTests package

FROM eclipse-temurin:25-jre
RUN useradd --system --uid 10001 app
USER app
WORKDIR /app
COPY --from=build /build/target/app-hevy-insights-*.jar app.jar
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
