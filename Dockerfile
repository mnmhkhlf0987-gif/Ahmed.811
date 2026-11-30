FROM node:20-bookworm-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    build-essential \
    libssl-dev \
    zlib1g-dev \
    ca-certificates \
    && git clone --depth 1 https://github.com/zhlynn/zsign.git /tmp/zsign \
    && g++ /tmp/zsign/src/*.cpp /tmp/zsign/src/common/*.cpp -I/tmp/zsign/src -I/tmp/zsign/src/common -lcrypto -lz -O3 -std=c++11 -o /usr/local/bin/zsign \
    && rm -rf /tmp/zsign \
    && apt-get purge -y git build-essential \
    && apt-get autoremove -y \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

EXPOSE 3000
CMD ["node", "server.js"]
