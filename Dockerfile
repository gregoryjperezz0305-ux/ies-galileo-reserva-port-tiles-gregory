# Imagen que arranca la aplicación completa con los emuladores de Firebase (nunca un proyecto real).
#   docker compose up -d --build        → web en http://127.0.0.1:5000 y Emulator UI en http://127.0.0.1:4000
#   docker compose run --rm app npm test → todas las pruebas dentro del contenedor
# Los emuladores de Firestore y la UI necesitan Java 21; se copia el JRE de la imagen oficial de Temurin.
FROM eclipse-temurin:21-jre AS java

FROM node:22-bookworm-slim
ENV JAVA_HOME=/opt/java/openjdk \
    PATH=/opt/java/openjdk/bin:$PATH \
    NPM_CONFIG_UPDATE_NOTIFIER=false \
    FIREBASE_CLI_DISABLE_UPDATE_CHECK=true
COPY --from=java /opt/java/openjdk /opt/java/openjdk

RUN npm install -g firebase-tools@15.38.1 && npm cache clean --force

# Sin root: la aplicación y la caché de los emuladores pertenecen al usuario «node».
WORKDIR /app
RUN chown node:node /app
USER node

# Descarga los emuladores en la imagen: arrancar no depende de internet.
RUN firebase setup:emulators:firestore && firebase setup:emulators:ui

# Dependencias primero (capa reutilizable mientras no cambien los package-lock).
COPY --chown=node:node package.json ./
COPY --chown=node:node functions/package.json functions/package-lock.json functions/
COPY --chown=node:node frontend/package.json frontend/package-lock.json frontend/
RUN npm --prefix functions ci && npm --prefix frontend ci && npm cache clean --force

COPY --chown=node:node . .
# Dentro del contenedor los emuladores escuchan en todas las interfaces para que Docker publique los puertos.
RUN node docker/escuchar-en-todas.cjs firebase.json && npm run build

# Hosting, UI, Functions, Firestore, Auth, y el hub, logging y websocket de Firestore que usa la Emulator UI.
EXPOSE 5000 4000 5001 8080 9099 4400 4500 9150
CMD ["firebase", "emulators:start", "--project", "demo-reserva-portatiles"]
