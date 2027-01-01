# The web UI: built with Node, served by nginx without root (ADR 0025 of app-ghisa). Started by app-ghisa's deploy/compose.yaml.
FROM node:24-alpine AS build
WORKDIR /build
COPY package.json package-lock.json ./
RUN npm ci --ignore-scripts
COPY index.html tsconfig.json vite.config.ts ./
COPY public public
COPY src src
# Tests run in CI on every PR; the image build only compiles.
RUN npm run build

FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /build/dist /usr/share/nginx/html
EXPOSE 8080
