FROM node:22-bookworm-slim AS dependencies
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json ./backend/
COPY frontend/package.json ./frontend/

FROM dependencies AS build
RUN npm ci
COPY backend ./backend
COPY frontend ./frontend
COPY shared ./shared
RUN VITE_PUBLIC_DEMO=true npm run build

FROM dependencies AS runtime
ENV NODE_ENV=production
RUN npm ci --omit=dev --workspace backend
COPY --from=build /app/backend/dist ./backend/dist
COPY --from=build /app/frontend/dist ./frontend/dist
USER node
CMD ["node", "backend/dist/backend/src/server.js"]
