# Contexto del proyecto para Gemini (Antigravity)

## Resumen del proyecto
Aplicación web de reserva de carros/portátiles (profesorado) y registro de préstamos al alumnado (coordinadora TIC) para el IES Galileo.
Tecnología obligatoria: **Firebase** (Firestore, Authentication, Cloud Functions, Hosting) ejecutado en local con **Firebase Emulator Suite** (`projectId`: `demo-reserva-portatiles`).
La IA ayuda a construir y probar el software, pero **no forma parte del producto** (las reglas de negocio son deterministas).

## Documentación de referencia
- Acuerdo funcional vigente: `PLAN.md`
- Especificación técnica del proyecto: `docs/especificacion.md` (se creará en Fase 2)
- Diario de prompts y decisiones: `docs/diario.md`
- Datos sintéticos de prueba: `datos-sinteticos/usuarios.csv` e inventario base en `data/inventario_inicial.csv`

## Comandos principales
- Instalar dependencias de Functions (primera vez): `npm --prefix functions install`
- Arrancar emuladores locales: `firebase emulators:start --project demo-reserva-portatiles`
- Web local (Hosting emulator): `http://127.0.0.1:5000`
- Interfaz de emuladores (Emulator UI): `http://127.0.0.1:4000`

## Permisos y flujo de Git
- Permitido en local: leer archivos, escribir/editar código, ejecutar pruebas y arrancar emuladores.
- Obligatorio pedir confirmación al usuario antes de ejecutar `git push`.
- Realizar commits pequeños, frecuentes y con mensajes claros en español al terminar cada tarea.

## Reglas inviolables
1. **Solo datos sintéticos:** usar exclusivamente datos ficticios (`ejemplo.invalid`, etc.). Prohibido introducir datos personales reales de profesorado, alumnado o familias en código, prompts, logs o repositorio.
2. **Cero secretos en el repositorio:** nunca guardar contraseñas, API keys reales, tokens ni ficheros `.env` en Git.
3. **Nunca `firebase deploy`:** prohibido desplegar o crear proyectos reales en Firebase; todo se desarrolla y prueba contra los emuladores locales.
4. **No inventar resultados:** no dar por ejecutados comandos, emuladores o pruebas que no hayan pasado realmente en esta sesión.
