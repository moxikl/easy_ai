FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
ARG SITE_DOMAIN
RUN VITE_SITE_ORIGIN="https://${SITE_DOMAIN}" npm run build
FROM caddy:2-alpine
COPY --from=build /app/dist /srv
