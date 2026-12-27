FROM node:24-bookworm-slim
WORKDIR /app
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund
COPY --chown=node:node *.js ./
COPY --chown=node:node web ./web
COPY --chown=node:node data ./data
ENV NODE_ENV=production PORT=3000
USER node
EXPOSE 3000
CMD ["node","server.js"]
