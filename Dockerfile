FROM node:20-bookworm-slim
RUN apt-get update && apt-get install -y \
    ffmpeg fonts-noto-color-emoji \
    libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdbus-1-3 \
    libdrm2 libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 \
    libxrandr2 libgbm1 libpango-1.0-0 libcairo2 libasound2 \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package*.json ./
RUN npm ci
RUN npx playwright install chromium --with-deps
COPY . .
RUN npm run build
ENV PORT=3000 NODE_ENV=production
EXPOSE 3000
CMD ["npm","start"]
