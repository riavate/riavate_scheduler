FROM node:24

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm install

COPY . .

# Dev worker — bind-mount in compose overrides most of /app
CMD ["npm", "run", "dev"]