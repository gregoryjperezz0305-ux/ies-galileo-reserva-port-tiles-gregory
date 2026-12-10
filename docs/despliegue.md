# Plan de despliegue

> **Plan, no ejecución.** Este proyecto no se ha desplegado nunca: `CLAUDE.md` prohíbe `firebase deploy` y crear
> proyectos reales. Todo lo de aquí lo hace en su momento **la persona responsable del centro**, con su cuenta
> institucional. Nada de este documento se ha probado contra un proyecto real. Lo verificado está en
> `docs/seguridad.md` y se probó en los emuladores y en Docker.

## 0. Qué se despliega y qué no

| Pieza | Dónde va en producción | En local |
| --- | --- | --- |
| Interfaz (Vite, `frontend/dist`) | Firebase Hosting | Emulador de Hosting (`:5000`) |
| Lógica (`functions/`, Node 22) | Cloud Functions 2.ª gen. | Emulador de Functions (`:5001`) |
| Datos | Cloud Firestore (`firestore.rules`, `firestore.indexes.json`) | Emulador de Firestore (`:8080`) |
| Acceso con código | Firebase Authentication (tokens personalizados) | Emulador de Auth (`:9099`) |
| Correo | SMTP del centro | Mailpit (`:1025`, bandeja en `:8025`) |
| Contenedor Docker | **No se despliega.** Sirve para ejecutar la aplicación y sus pruebas en cualquier equipo | `docker compose up` |

## 1. Cuenta y plan

- **Plan Blaze (pago por uso).** Es obligatorio: Cloud Functions, Secret Manager y Cloud Scheduler (que dispara la
  purga diaria) no existen en el plan gratuito Spark. Con el uso de un centro (decenas de reservas al día)
  se espera estar dentro de las cuotas gratuitas, pero eso no está medido. Cuando haya cifras, se comprueban en
  la calculadora de precios de Firebase.
- **Quién la gestiona.** Una cuenta del centro, no una personal. Se añade a dos personas como mínimo (por ejemplo,
  la coordinadora TIC y una persona de dirección) para que el acceso no dependa de una sola.
- **Alerta de presupuesto.** En la consola de Google Cloud, en *Facturación → Presupuestos y alertas*, se crea una
  alerta con un importe bajo, por ejemplo 5 €/mes. Una alerta avisa, pero **no corta** el gasto.

## 2. Crear el proyecto

1. En la consola de Firebase se crea un proyecto con un id **sin** el prefijo `demo-`, por ejemplo
   `iesgalileo-reservas`. Google Analytics no hace falta. A partir de aquí, `<ID>` es ese id.
2. Se activa el plan Blaze.
3. **Firestore:** se crea la base de datos en modo producción, en una ubicación de la UE (`eur3` o
   `europe-southwest1`, Madrid). **La ubicación no se puede cambiar después.**
4. **Authentication:** se activa el servicio. No hace falta ningún proveedor (correo/contraseña, Google…): el acceso
   usa tokens personalizados que emite la función `verificarCodigo`. En *Settings → Dominios autorizados* deben
   estar `<ID>.web.app` y `<ID>.firebaseapp.com`.
5. **App web:** en *Configuración del proyecto → Tus apps* se registra una app web. Los valores `apiKey`,
   `authDomain`, `projectId` y `appId` se copian en `frontend/.env.production` (paso 4). Son datos públicos: lo
   que protege la base de datos son las reglas.
6. **Sitio de Hosting:** en *Hosting → Comenzar* se crea el sitio por defecto (`<ID>.web.app`). Si se usa otro
   sitio, se crea con `firebase hosting:sites:create <nombre>` y se pone `"site": "<nombre>"` en el bloque
   `hosting` de `firebase.json`. Si no existe el sitio, el despliegue falla o la web responde
   «Site Not Found».
7. En el equipo desde el que se despliega:

   ```bash
   npm install -g firebase-tools@15.38.1
   firebase login
   firebase use --add <ID>          # alias "produccion"; .firebaserc sigue con demo- por defecto
   ```

## 3. Variables de entorno (solo nombres)

La lista completa está en `.env.example` y `functions/.env.example`. **Ningún valor va a Git.**

### Cloud Functions

| Variable | Secreta | Dónde se guarda | Para qué |
| --- | --- | --- | --- |
| `OTP_SECRET` | **Sí** | Secret Manager | Clave HMAC de los códigos y del id de su documento. Mínimo 32 caracteres. Sin ella, la función se niega a arrancar |
| `SMTP_PASS` | **Sí** | Secret Manager | Contraseña de aplicación de la cuenta remitente |
| `SMTP_HOST` | No | `functions/.env.<ID>` | Servidor SMTP. Sin él, la función se niega a arrancar |
| `SMTP_PORT` | No | `functions/.env.<ID>` | `465` (TLS directo, el código activa `secure` con ese puerto) |
| `SMTP_USER` | No | `functions/.env.<ID>` | Cuenta remitente |
| `SMTP_FROM` | No | `functions/.env.<ID>` | Remitente visible, por ejemplo `Reservas IES Galileo <reservasportatiles@iesgalileo.es>` |

`functions/.env.<ID>` lo lee `firebase deploy` y está ignorado por `.gitignore` (`.env.*`). Los secretos se crean así:

```bash
firebase functions:secrets:set OTP_SECRET --project <ID>    # pide el valor por teclado; no queda en el historial
firebase functions:secrets:set SMTP_PASS --project <ID>
```

**Cambio de código necesario antes del primer despliegue (pendiente):** una función solo ve un secreto si lo
declara. Hay que añadir la opción `secrets` a las funciones que los usan:

- `solicitarCodigo` y `verificarCodigo`: `OTP_SECRET`, y `solicitarCodigo` también `SMTP_PASS`.
- `crearReserva`: `SMTP_PASS`.

El cambio no se ha hecho aún porque, al declarar un secreto, el emulador lo busca en `functions/.secret.local`, y
esa configuración local se debe probar antes de cambiar el código. Está anotado en `docs/revision-critica.md`.

### Interfaz web (`frontend/.env.production`, la lee Vite al compilar)

`VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_APP_ID` y
`VITE_FUNCTIONS_REGION`. Si faltan, la interfaz usa el proyecto `demo-`. Así no se puede publicar una web
conectada a producción por accidente al compilar en local.

### Región

Hoy las funciones usan la región por defecto (`us-central1`). Para tenerlas en la UE, junto a los datos, hay
que hacer dos cambios a la vez antes del primer despliegue:

- En el servidor, `setGlobalOptions({ region: "europe-southwest1" })` en `functions/src/index.ts`.
- En la web, `VITE_FUNCTIONS_REGION=europe-southwest1`.

Si solo se cambia uno de los dos, la web llama a una región donde no hay funciones.

### Permiso para emitir tokens

`verificarCodigo` firma tokens con `createCustomToken`. En producción, la cuenta de servicio con la que se
ejecutan las funciones necesita el rol **«Creador de tokens de cuenta de servicio»**
(`roles/iam.serviceAccountTokenCreator`). Se concede en Google Cloud, en *IAM*. Sin ese rol, el login falla con un
error de permisos en `signBlob`.

## 4. Remitente real

- **Cuenta:** `reservasportatiles@iesgalileo.es` (Google Workspace del centro), la que figura en
  `docs/correo_reserva.md`.
- **SMTP:** `smtp.gmail.com`, puerto `465`, `SMTP_USER` = esa cuenta y `SMTP_PASS` = una **contraseña de
  aplicación** (requiere la verificación en dos pasos en esa cuenta), nunca la contraseña normal. Otra opción
  es el relé SMTP de Workspace (`smtp-relay.gmail.com`), autorizado por el administrador de Workspace.
- **Entregabilidad:** el dominio debe tener SPF y DKIM configurados en Workspace (normalmente ya lo están). Antes
  de abrirla al claustro se envía una prueba a dos o tres docentes y se revisa que no llegue a spam.
- **Cuotas:** una cuenta de Workspace tiene un límite diario de envíos que sobra para este uso. Si se supera, el
  código no se rompe: `correos_log` marca el envío como `pendiente_reintento` y la reserva sigue confirmada.

## 5. Desplegar

Desde la raíz, con `firebase use produccion`, en este orden. **Primero las reglas:** así la base de datos nunca
queda abierta con unas reglas antiguas.

```bash
npm ci --prefix functions && npm ci --prefix frontend
npm test                                                   # 152 pruebas en verde antes de nada
firebase deploy --only firestore:rules,firestore:indexes  # reglas e índices
firebase deploy --only functions                           # compila (predeploy: npm run build) y sube
npm run build:frontend                                     # con frontend/.env.production ya rellenado
firebase deploy --only hosting
```

- `firebase.json` compila las funciones antes de subirlas (`predeploy`): no se puede subir un `lib/` viejo.
- La primera vez que se despliega `purgarCaducados`, Firebase crea el trabajo de Cloud Scheduler (03:00,
  Europe/Madrid). En la consola de Google Cloud, en *Cloud Scheduler*, se comprueba que existe y se puede
  ejecutar una vez a mano.
- **Índices:** hoy `firestore.indexes.json` está vacío porque ninguna consulta los necesita. Si en producción
  una consulta pide uno, el error trae un enlace para crearlo. Después se copia a `firestore.indexes.json` con
  `firebase firestore:indexes > firestore.indexes.json`.
- **Volver atrás:** Hosting guarda las versiones anteriores (*Hosting → Historial de versiones → Revertir*). Las
  funciones y las reglas se revierten desplegando el commit anterior.

## 6. Carga inicial: inventario y usuarios autorizados

La semilla local (`npm run seed`) **se niega a escribir en producción**: `entornoSemilla.ts` solo admite
proyectos `demo-*` y un emulador en `127.0.0.1`. Es una protección a propósito y no se quita.

### 6.1 Primer administrador

Nadie puede entrar sin una ficha en `usuarios`. La primera se crea a mano en la consola de Firestore:

- **Colección:** `usuarios`.
- **Id del documento:** el correo en minúsculas, con cada carácter que no sea letra o número cambiado por `_`.
  Por ejemplo, `direccion@ejemplo.invalid` → `direccion_ejemplo_invalid`. Es la regla de
  `idUsuarioDesdeEmail`; si el id no coincide, el login no encuentra la ficha.
- **Campos:** `email` (en minúsculas), `nombre`, `rol` = `admin` y `activo` = `true`.

Esa persona entra con su código y desde el panel da de alta a la coordinadora TIC.

### 6.2 Profesorado

La coordinadora (o el admin) lo da de alta desde el panel *Usuarios autorizados*. Las reglas solo dejan a la
coordinadora crear profesores, y siempre con correo válido y traza. Para el claustro completo (decenas de
altas), hay dos opciones:

- **Opción recomendada para hacer antes de producción:** un script de importación aparte de la semilla.
  - Lee un CSV con el formato de `datos-sinteticos/usuarios.csv`.
  - Reutiliza `importarUsuariosCsvEnFirestore`, que ya valida y está probado.
  - Exige el id del proyecto real como argumento explícito y una confirmación escrita.
  - Primero ejecuta un ensayo (`--ensayo`) que solo muestra lo que haría.

  **No existe todavía.** Se debe escribir con pruebas contra el emulador, como el resto.
- Mientras tanto, las altas se hacen a mano desde el panel.

El CSV real del claustro **nunca se guarda en el repositorio**. Se trata en el equipo de la persona responsable y
se borra después.

### 6.3 Inventario y franjas

- **Carros y portátiles:** se cargan desde el panel TIC, o con el mismo script de 6.2 aplicado a
  `data/inventario_inicial.csv` (`importarInventarioCsvEnFirestore`). Ese CSV ya está en el repositorio y no
  tiene datos personales. Los equipos sin número de serie o sin número EDUCA salen en el informe para
  completarlos.
- **Franjas:** son las 16 de `PLAN.md` §4. La semilla las crea en local. En producción, el script de 6.2 debe
  crearlas también.

### 6.4 Comprobación final

Con la cuenta de un profesor de prueba del centro:

- entrar con el código;
- reservar;
- recibir el correo de confirmación;
- cancelar.

Con la coordinadora:

- registrar un préstamo y su devolución.

Por último, comprobar en la consola de Firestore que `otp_codigos` no guarda correos en claro.

## 7. Después del despliegue

- **Datos de prueba:** nunca se mezclan con los reales. Las pruebas siguen ejecutándose solo en los emuladores
  (`npm test` o `docker compose run --rm app npm test`).
- **Copias de seguridad:** en la consola de Google Cloud se activan las copias programadas de Firestore (por
  ejemplo, diarias con 7 días de retención). Esas copias conservan datos personales durante ese plazo; hay que
  anotarlo en el registro de actividades del centro.
- **Bajas:** al final del curso se desactivan (`activo: false`) las fichas del profesorado que se va. La sesión
  se corta en el momento.
