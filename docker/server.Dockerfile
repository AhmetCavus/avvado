FROM node:22-alpine
WORKDIR /workspace
RUN apk add --no-cache samba-common-tools
ARG NPM_REGISTRY=http://192.168.178.131:4873/
RUN npm config set registry "$NPM_REGISTRY" && npm config set replace-registry-host always
COPY package.json package-lock.json tsconfig.base.json ./
COPY shared/package.json shared/package.json
COPY server/package.json server/package.json
COPY app/package.json app/package.json
COPY admin/package.json admin/package.json
RUN npm ci --ignore-scripts --no-audit --no-fund
COPY shared shared
COPY server server
RUN npm run build -w shared && npm run build -w server
WORKDIR /workspace/server
EXPOSE 8080
CMD ["node", "dist/index.js"]
