# The lockfile holds the glibc build of rollup, so not Alpine.
FROM node:22-slim AS builder
WORKDIR /workspace
ARG NPM_REGISTRY=http://192.168.178.131:4873/
RUN npm config set registry "$NPM_REGISTRY" && npm config set replace-registry-host always
COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/package.json shared/package.json
COPY server/package.json server/package.json
COPY app/package.json app/package.json
COPY admin/package.json admin/package.json
RUN npm ci --ignore-scripts --include=optional --no-audit --no-fund
COPY shared shared
COPY app app
ARG VITE_API_URL=https://avvado-api.yappai.de
ARG VITE_AUTH_ISSUER=https://auth.yappai.de
# Operator details for the imprint; empty until the operator sets them.
ARG VITE_LEGAL_NAME=""
ARG VITE_LEGAL_ADDRESS=""
ARG VITE_LEGAL_EMAIL=""
# Operators see a link to the admin site, which has its own image (admin.Dockerfile).
ARG VITE_ADMIN_URL=https://avvado-admin.yappai.de
ENV VITE_API_URL=$VITE_API_URL \
    VITE_ADMIN_URL=$VITE_ADMIN_URL \
    VITE_AUTH_ISSUER=$VITE_AUTH_ISSUER \
    VITE_LEGAL_NAME=$VITE_LEGAL_NAME \
    VITE_LEGAL_ADDRESS=$VITE_LEGAL_ADDRESS \
    VITE_LEGAL_EMAIL=$VITE_LEGAL_EMAIL
RUN npm run build -w shared && npm run build -w app

FROM nginx:alpine
ARG VITE_API_URL=https://avvado-api.yappai.de
ARG VITE_AUTH_ISSUER=https://auth.yappai.de
ENV AVVADO_API_ORIGIN=$VITE_API_URL \
    AVVADO_AUTH_ISSUER=$VITE_AUTH_ISSUER \
    AVVADO_ROBOTS=all \
    NGINX_ENVSUBST_FILTER=AVVADO_
COPY docker/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=builder /workspace/app/dist /usr/share/nginx/html
EXPOSE 80
