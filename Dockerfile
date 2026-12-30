FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
EXPOSE 4173
USER node
CMD ["node", "src/server.js"]
