FROM node:24.18.0-bookworm-slim@sha256:6f7b03f7c2c8e2e784dcf9295400527b9b1270fd37b7e9a7285cf83b6951452d AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html tsconfig.json vite.config.ts playwright.config.ts ./
COPY web/ ./web/
COPY src/ ./src/
COPY tests/ ./tests/
RUN npm run build && npm prune --omit=dev

FROM node:24.18.0-bookworm-slim@sha256:6f7b03f7c2c8e2e784dcf9295400527b9b1270fd37b7e9a7285cf83b6951452d AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules ./node_modules/
COPY --from=build /app/src ./src/
COPY --from=build /app/dist ./dist/
COPY content/starter-drills.fr.json content/starter-blank.fr.json content/starter-conjugation.fr.json ./content/
COPY listening-media/ ./listening-media/
COPY content/starter-listening.fr.json content/starter-reading.fr.json ./content/
USER node
EXPOSE 4181
CMD ["node", "--env-file=/run/french-practice/runtime.env", "src/server.ts"]
