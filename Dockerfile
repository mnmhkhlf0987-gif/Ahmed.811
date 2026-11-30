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
    && rm -rf /var/lib/apt/lists/*

RUN git clone --depth 1 https://github.com/zhlynn/zsign.git /tmp/zsign \
    && cmake -S /tmp/zsign -B /tmp/zsign/build \
    && cmake --build /tmp/zsign/build -j$(nproc) \
    && find /tmp/zsign/build -name "zsign" -type f -exec cp {} /usr/local/bin/zsign \; \
    && chmod +x /usr/local/bin/zsign \
    && rm -rf /tmp/zsign

COPY package*.json ./
RUN npm install --omit=dev

COPY . .

ENV PORT=3000
EXPOSE 3000

CMD ["node", "server.js"]
