FROM node:20-bookworm

WORKDIR /app

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    git \
    build-essential \
    cmake \
    libssl-dev \
    zlib1g-dev \
    libminizip-dev \
    ca-certificates \
    && git clone --depth 1 https://github.com/zhlynn/zsign.git /tmp/zsign \
    && cd /tmp/zsign \
    && mkdir -p build && cd build \
    && cmake .. \
    && make -j$(nproc) \
    && cp bin/zsign /usr/local/bin/zsign || cp zsign /usr/local/bin/zsign \
    && cd /app \
    && rm -rf /tmp/zsign \
    && apt-get purge -y git build-essential cmake \
    && apt-get autoremove -y \
    && rm -rf /var/lib/apt/lists/*

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

ENV PORT=3000
EXPOSE 3000

CMD ["node", "server.js"]
