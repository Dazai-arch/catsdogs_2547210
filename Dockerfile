FROM node:22-alpine
WORKDIR /app
COPY app/package.json ./
RUN npm install --omit=dev
COPY app/server.js ./
ARG VERSION=v1
ENV APP_VERSION=$VERSION
USER node
EXPOSE 3000
CMD ["node", "server.js"]
