FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /workspace/backend

COPY backend/gradlew backend/settings.gradle.kts backend/build.gradle.kts ./
COPY backend/gradle ./gradle
COPY backend/battle-engine/build.gradle.kts ./battle-engine/
COPY backend/game-server/build.gradle.kts ./game-server/
COPY backend/meta-analytics/build.gradle.kts ./meta-analytics/

RUN chmod +x gradlew \
    && ./gradlew --no-daemon :battle-engine:dependencies :game-server:dependencies :meta-analytics:dependencies >/dev/null

COPY backend/battle-engine/src ./battle-engine/src
COPY backend/game-server/src ./game-server/src
COPY backend/meta-analytics/src ./meta-analytics/src

RUN ./gradlew --no-daemon :game-server:bootJar :meta-analytics:bootJar \
    && mkdir -p /out \
    && find game-server/build/libs -maxdepth 1 -name '*.jar' ! -name '*-plain.jar' -exec cp {} /out/game-server.jar \; \
    && find meta-analytics/build/libs -maxdepth 1 -name '*.jar' ! -name '*-plain.jar' -exec cp {} /out/meta-analytics.jar \; \
    && test -f /out/game-server.jar \
    && test -f /out/meta-analytics.jar

FROM eclipse-temurin:21-jre-alpine AS runtime-base
WORKDIR /app

RUN addgroup -S -g 10001 meowmeta \
    && adduser -S -u 10001 -G meowmeta -H -s /sbin/nologin meowmeta

COPY --chown=meowmeta:meowmeta catalog /app/catalog
ENV MEOWMETA_CATALOG_DIR=/app/catalog
USER meowmeta

FROM runtime-base AS game-server
COPY --from=builder --chown=meowmeta:meowmeta /out/game-server.jar /app/app.jar
EXPOSE 8080
HEALTHCHECK --interval=10s --timeout=3s --start-period=30s --retries=10 \
    CMD wget -qO- http://127.0.0.1:8080/actuator/health >/dev/null 2>&1 || exit 1
ENTRYPOINT ["java", "-jar", "/app/app.jar"]

FROM runtime-base AS meta-analytics
COPY --from=builder --chown=meowmeta:meowmeta /out/meta-analytics.jar /app/app.jar
EXPOSE 8081
HEALTHCHECK --interval=10s --timeout=3s --start-period=20s --retries=10 \
    CMD wget -qO- http://127.0.0.1:8081/actuator/health >/dev/null 2>&1 || exit 1
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
