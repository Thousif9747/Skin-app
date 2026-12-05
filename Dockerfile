# Build stage: install dependencies, generate the Postgres Prisma client,
# and produce the production frontend bundle.
FROM node:20-alpine AS build
WORKDIR /app
COPY package.json ./
COPY server/package*.json ./server/
COPY client/package*.json ./client/
RUN npm install --prefix server && npm install --prefix client
COPY server ./server
COPY client ./client
RUN npm run generate:postgres --prefix server
RUN npm run build --prefix client

# Runtime: Express serves both /api and the built client from client/dist.
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/server/package.json ./server/package.json
COPY --from=build /app/server/node_modules ./server/node_modules
COPY --from=build /app/server ./server
COPY --from=build /app/client/dist ./client/dist
WORKDIR /app/server
EXPOSE 3001
CMD ["node", "src/index.js"]
