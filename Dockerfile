#stage1 build-frontend
FROM node:20-alpine AS build-frontend
WORKDIR /app
COPY frontend/package*.json ./frontend/
RUN cd frontend && npm ci
COPY frontend/ ./frontend/
RUN cd frontend && npm run build


#stage2 app
FROM node:20-alpine
WORKDIR /app

COPY backend/package*.json ./backend/
RUN cd backend && npm ci --only=production

COPY backend/ ./backend/

#kopia skompilowanych plikow do dist
COPY --from=build-frontend /app/frontend/dist ./frontend/dist

EXPOSE 3000

WORKDIR /app/backend
CMD ["node", "server.js"]
