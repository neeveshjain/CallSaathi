# syntax=docker/dockerfile:1
# The CallSaathi server: the Go backend, which also serves the app built
# for a browser. Built by docker-compose.yml; see the README.

# 1. The app, built for a browser.
FROM node:22-alpine AS web
WORKDIR /src/mobile
ENV CI=1 EXPO_NO_TELEMETRY=1
COPY mobile/package.json mobile/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY mobile/ ./
# No address or token is built in: the server hands them to the page when
# it serves it (internal/httpx/web.go).
RUN npx expo export --platform web --output-dir /web

# 2. The Go server.
FROM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY cmd ./cmd
COPY internal ./internal
COPY migrations ./migrations
RUN CGO_ENABLED=0 go build -buildvcs=false -trimpath -ldflags="-s -w" -o /out/saathi ./cmd/saathi

# 3. What runs.
FROM alpine:3.22
RUN adduser -D -u 10001 saathi && mkdir /data && chown saathi:saathi /data
WORKDIR /app
COPY --from=build /out/saathi /app/saathi
COPY --from=web /web /app/web
COPY seed /app/seed
COPY docker/entrypoint.sh /app/entrypoint.sh
USER saathi
ENV ADDR=:3000 \
    DB_PATH=/data/saathi.db \
    RECORDINGS_DIR=/data/recordings \
    SEED_PATH=/app/seed/demo.json \
    WEB_DIR=/app/web \
    GENERATE_SECRETS=on
EXPOSE 3000
VOLUME /data
HEALTHCHECK --interval=5s --timeout=3s --start-period=10s --retries=12 \
  CMD wget -q -O /dev/null http://127.0.0.1:3000/healthz || exit 1
ENTRYPOINT ["/app/entrypoint.sh"]
CMD ["/app/saathi"]
