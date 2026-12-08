# Decisiones técnicas y de método

Documento de la **Fase 2** (`guia/02-especificacion-contexto-prompts.md`) con las comparativas de arquitectura, método de desarrollo y entorno local.

---

## 1. Lenguaje de Cloud Functions

| Criterio | **TypeScript (Node.js)** *(Elegido)* | Python (Cloud Functions) |
| --- | --- | --- |
| Tipado y contratos | Tipado estático estricto para modelos de Firestore, fechas y respuestas OTP/reservas. | Tipado opcional (hints en runtime no garantizados sin herramientas extra). |
| Integración Firebase | Soporte de primer nivel en `firebase-functions` v2, Auth `createCustomToken` y Rules testing (`@firebase/rules-unit-testing`). | Menos ejemplos oficiales para emulador integrado y pruebas conjuntas con Rules. |
| Mismo lenguaje que frontend | Comparte modelos, validadores y constantes de negocio con la interfaz Vite. | Obliga a duplicar lógica de validación entre Python y JS/TS. |

**Decisión:** **TypeScript** en `functions/`, manteniendo lógica pura desacoplada en módulos testeables con Vitest/Jest y compilación estricta (`strict: true`).

---

## 2. Framework de la interfaz

| Criterio | **HTML/CSS/JS modular con Vite** *(Elegido)* | React / Angular / Vue |
| --- | --- | --- |
| Complejidad y tamaño | Mínima sobrecarga para 5 pantallas sencillas (login, reservar, mis reservas, inventario, préstamos). | Introduce estado global, dependencias pesadas y mayor riesgo de código superfluo generado por IA. |
| Seguridad frente a XSS | Manipulación directa con `textContent` y componentes DOM pequeños fáciles de auditar. | Seguro por defecto, pero requiere gestionar hooks, efectos y ciclo de vida de suscripciones. |
| Velocidad de build y mantenimiento | Empaquetado instantáneo para `firebase.json` (`hosting.public`) y legible por cualquier docente DAW. | Más archivos de configuración y curva de mantenimiento superior si el centro evoluciona el código. |

**Decisión:** **HTML/JS modular con Vite** (con TypeScript opcional en helpers compartidos si se desea o ES Modules nativos validados), servido por Firebase Hosting Emulator.

---

## 3. Forma de guardar y consultar disponibilidad

| Criterio | **Cálculo transaccional desde `reservas` + `portatiles`** *(Elegido)* | Documentos pre-materializados `disponibilidad/{fecha}_{franja}` |
| --- | --- | --- |
| Inventario vivo | Al añadir un carro/portátil o pasarlo a `mantenimiento`/`prestado`, la disponibilidad se refleja al instante sin migraciones. | Requiere actualizar decenas de documentos futuros cada vez que cambia el estado de un portátil o se añade uno nuevo. |
| Control de solapes simultáneos | Se garantiza mediante `db.runTransaction` leyendo reservas activas de `(carroId, fecha, franjaId)` y escribiendo la nueva reserva (apoyado si hace falta en un documento testigo de bloqueo por carro-fecha-franja dentro de la misma transacción). | Exige mantener sincronizados dos orígenes de verdad (`reservas` y `disponibilidad`), con riesgo de desajuste si falla un paso. |
| Simplicidad de consultas | Una consulta indexada por `(fecha, franjaId, estado)` devuelve en milisegundos todo lo ocupado en un hueco. | Duplica datos y complica las cancelaciones y liberaciones a los 15 minutos. |

**Decisión:** **Colección `reservas` como única fuente de verdad**, combinada en tiempo de consulta con `portatiles.estado === 'disponible'` y `carros.activo === true`, garantizando la exclusión mutua mediante transacciones atómicas en Cloud Functions / Firestore.

---

## 4. Servidor de correo local en desarrollo

| Criterio | **Mailpit en contenedor Docker** *(Elegido)* | Cuenta Gmail/SMTP de pruebas o fichero JSON local |
| --- | --- | --- |
| Seguridad | Cero correos salen a internet; imposible enviar accidentalmente un mensaje fuera del equipo. | Una cuenta SMTP real puede filtrar correos si entra un dato no sintético y exige credenciales reales. |
| Verificación real | Escucha SMTP estándar (`1025`) y expone interfaz web (`8025`) + API REST para comprobar en pruebas automáticas que los correos llegan, no se duplican y escapan `<script>`. | Un fichero JSON no prueba el protocolo SMTP real ni el renderizado HTML del correo. |

**Decisión:** **Mailpit en Docker** (`axllent/mailpit`), conectado mediante variables de entorno (`SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`) para que en producción baste cambiar las variables sin tocar el código.

---

## 5. Método de desarrollo (SDD + TDD) y despliegue

- **Método elegido:** **SDD** (`docs/especificacion.md` manda en todas las piezas) combinado con **TDD** en todas las reglas deterministas de negocio y seguridad:
  - Cálculo de disponibilidad (carro completo, parcial, mantenimiento, prestado, solape simultáneo).
  - Ventana de 1 mes vista, cancelación ≥60 min vs. ≤59 min, aviso en 4.ª semana / bloqueo en 5.ª y penalización 5/10.
  - Reglas de seguridad de Firestore por rol (`profesor`, `coordinadora_tic`, `admin`).
  - **Motivo:** la IA suele generar código que pasa el «caso feliz» pero falla en bordes de fecha o concurrencia; fijar primero los casos calculados a mano impide aceptar implementaciones incorrectas.
- **Despliegue y empaquetado:** en desarrollo todo corre con `firebase emulators:start --project demo-reserva-portatiles` y Mailpit; en Fase 4 se empaquetará en `Dockerfile` para arranque reproducible en local. El despliegue real en Firebase (proyecto con plan Blaze, creación explícita del sitio de Hosting y cuenta `reservasportatiles@iesgalileo.es`) queda reservado exclusivamente al profesorado.
