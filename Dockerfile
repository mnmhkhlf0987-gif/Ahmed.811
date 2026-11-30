FROM node:20-bookworm-slim

WORKDIR /app

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    build-essential \
    libssl-dev \
    zlib1g-dev \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

RUN git clone --depth 1 https://github.com/zhlynn/zsign.git /tmp/zsign \
    && cd /tmp/zsign \
    && g++ $(find src -name "*.cpp" -o -name "*.c") \
       -Isrc \
       -Isrc/common \
       -Isrc/common/minizip \
       -lcrypto -lz -O3 -std=c++11 \
       -o /usr/local/bin/zsign \
    && chmod +x /usr/local/bin/zsign \
    && cd /app \
    && rm -rf /tmp/zsign \
    && apt-get purge -y git build-essential \
    && apt-get autoremove -y \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

ENV PORT=3000
EXPOSE 3000

CMD ["node", "server.js"]
