FROM node:22-bookworm-slim

WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund
COPY server.js ./

ENV NODE_ENV=production
# YouTube puede devolver cabeceras grandes; yt-search usa el cliente HTTP de Node.
ENV NODE_OPTIONS=--max-http-header-size=65536
EXPOSE 10000
CMD ["node", "server.js"]
