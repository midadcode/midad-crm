# Demo deploy: frontend build, Go build, single runtime with SQLite.
FROM node:22-alpine AS assets
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY vite.config.ts tsconfig.json ./
COPY resources ./resources
RUN npm run build

FROM golang:1.27-alpine AS server
WORKDIR /app
COPY go.mod go.sum ./
RUN go mod download
COPY . .
RUN go build -o /bin/midad-crm .

FROM alpine:3.21
RUN adduser -D -u 10001 midad
WORKDIR /app
COPY --from=server /bin/midad-crm /app/midad-crm
COPY --from=server /app/resources /app/resources
COPY --from=assets /app/public/build /app/public/build
COPY docker-entrypoint.sh /app/docker-entrypoint.sh
RUN mkdir -p /app/storage && chown -R midad:midad /app
USER midad
EXPOSE 8000
CMD ["sh", "/app/docker-entrypoint.sh"]
