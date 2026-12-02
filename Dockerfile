# ---- Build stage: compile the static site ----
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

# ---- Runtime stage: unprivileged nginx on :8080 ----
FROM nginxinc/nginx-unprivileged:1.29-alpine AS runtime
LABEL org.opencontainers.image.title="heist" \
      org.opencontainers.image.description="Heist — a beginner-friendly memory + bluffing card game" \
      org.opencontainers.image.source="https://github.com/pluralsh-demos/bookish-octo-guacamole" \
      org.opencontainers.image.licenses="MIT"
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
# nginx-unprivileged already runs as the non-root "nginx" user (uid 101).
USER 101
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/healthz || exit 1
