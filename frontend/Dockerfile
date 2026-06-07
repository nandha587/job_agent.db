# Stage 1: Build React static assets
FROM node:18-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm install --legacy-peer-deps

COPY . .
RUN npm run build

# Stage 2: Serve using Nginx
FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html
# COPY custom nginx conf if needed for routing fallbacks
EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
