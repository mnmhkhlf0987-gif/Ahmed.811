FROM node:20-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    git g++ make cmake libssl-dev zlib1g-dev ca-certificates \
    && git clone --depth 1 https://github.com/zhlynn/zsign.git /tmp/zsign \
    && g++ /tmp/zsign/src/*.cpp /tmp/zsign/src/common/*.cpp -lcrypto -lz -O3 -std=c++11 -o /usr/local/bin/zsign \
    && rm -rf /tmp/zsign \
    && apt-get purge -y git g++ make cmake \
    && apt-get autoremove -y \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json ./
RUN npm install --production
COPY server.js ./

EXPOSE 3000
CMD ["npm", "start"]
