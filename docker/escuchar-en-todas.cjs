// Solo para la imagen Docker: pone host 0.0.0.0 en cada emulador de firebase.json.
// En local se queda como está (127.0.0.1 por defecto) para no exponer nada a la red.
const fs = require("node:fs");
const ruta = process.argv[2];
const config = JSON.parse(fs.readFileSync(ruta, "utf8"));
const emuladores = config.emulators;
for (const nombre of ["auth", "functions", "firestore", "hosting", "ui"]) {
  emuladores[nombre] = { ...emuladores[nombre], host: "0.0.0.0" };
}
emuladores.hub = { host: "0.0.0.0", port: 4400 };
emuladores.logging = { host: "0.0.0.0", port: 4500 };
emuladores.firestore.websocketPort = 9150;
fs.writeFileSync(ruta, JSON.stringify(config, null, 2) + "\n");
console.log("Emuladores escuchando en 0.0.0.0:", Object.keys(emuladores).filter((k) => emuladores[k].host).join(", "));
