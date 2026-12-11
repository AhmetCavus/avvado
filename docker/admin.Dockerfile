# The admin site for operators (admin/); the main site is built by web.Dockerfile.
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
COPY admin admin
ARG VITE_API_URL=https://avvado-api.yappai.de
ARG VITE_AUTH_ISSUER=https://auth.yappai.de
# The main site, for the link back and its legal pages.
ARG VITE_WEB_URL=https://avvado.yappai.de
ENV VITE_API_URL=$VITE_API_URL \
    VITE_AUTH_ISSUER=$VITE_AUTH_ISSUER \
    VITE_WEB_URL=$VITE_WEB_URL
RUN npm run build -w shared && npm run build -w admin

FROM nginx:alpine
ARG VITE_API_URL=https://avvado-api.yappai.de
ARG VITE_AUTH_ISSUER=https://auth.yappai.de
# Search engines leave the admin site out.
ENV AVVADO_API_ORIGIN=$VITE_API_URL \
    AVVADO_AUTH_ISSUER=$VITE_AUTH_ISSUER \
    AVVADO_ROBOTS="noindex, nofollow" \
    NGINX_ENVSUBST_FILTER=AVVADO_
COPY docker/nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=builder /workspace/admin/dist /usr/share/nginx/html
EXPOSE 80
