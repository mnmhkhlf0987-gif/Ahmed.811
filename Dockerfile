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
    && g++ $(find /tmp/zsign/src -name "*.cpp") $(find /tmp/zsign/src -name "*.c") \
       -I/tmp/zsign/src \
       -I/tmp/zsign/src/common \
       -lcrypto -lz -O3 -std=c++11 \
       -o /usr/local/bin/zsign \
    && rm -rf /tmp/zsign

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

ENV PORT=3000
EXPOSE 3000

CMD ["node", "server.js"]
