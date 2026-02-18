FROM node:18-alpine

WORKDIR /usr/src/app

COPY package*.json ./

RUN npm install --production

COPY . .

# Create data directory for SQLite
RUN mkdir -p data

CMD [ "node", "index.js" ]
