# BAF Empresas — Cliente web (DS-FE-20261119-oix3)

Cliente Angular 21 con dos pantallas: **Consulta de movimientos** y **Transferencia a tercero**, construido contra una API simulada del contrato `/api/v1`.

> Estado: las tres partes están completas. Ver los entregables al final.

## Requisitos
- **Node.js** `^20.19`, `^22.12` o `>=24` (requisito de Angular 21; probado con 22.13) y **npm 10 o superior**.
- **Git** para clonar el repositorio.
- Navegadores objetivo: Chrome, Edge y Firefox (dos últimas versiones). No hay back-end: la API se simula dentro de la aplicación.

## Instalar, ejecutar y probar
```bash
git clone https://github.com/EdiRestrepo/baf-empresas-prueba-tecnica.git
cd baf-empresas-prueba-tecnica
npm ci                          # instalar (usa package-lock.json; también sirve `npm install`)
npm start                       # ejecutar → http://localhost:4200
npm test -- --watch=false       # probar: un solo comando, termina solo
npm run build                   # compilar a dist/baf-empresas/browser
```

| Acción | Comando | Resultado esperado |
|---|---|---|
| Instalar | `npm ci` | dependencias en `node_modules/` |
| Ejecutar | `npm start` | servidor de desarrollo en http://localhost:4200 (abre en «Consulta de movimientos») |
| **Probar (un solo comando)** | `npm test -- --watch=false` | 12 archivos y 112 pruebas en verde (unitarias, componentes, accesibilidad con axe-core y rendimiento) |
| Ver las mediciones de rendimiento | `npm test -- --watch=false --reporters verbose` | imprime las líneas `[rendimiento]` |
| Compilar | `npm run build` | paquete de producción sin errores |
| Auditar dependencias | `npm audit --omit=dev` | 0 vulnerabilidades |

No hacen falta variables de entorno ni servicios externos.

## Cómo se simula la API y por qué
La API se simula **dentro del navegador** con un `HttpInterceptor` ([mock-api.interceptor.ts](src/app/mock-api/mock-api.interceptor.ts)) que atiende toda URL que empiece por `/api/v1`, sin llamadas de red reales.

- **Qué simula:** `GET /cuentas/{n}/movimientos` (filtros, cursor, `resumen` sobre todo el filtro), `POST /transferencias` (idempotencia 201/200/409, 422, 504), `POST /sesion/renovar`, cabecera `X-Sesion-Expira-En`, CSRF en POST, 401 por inactividad y 429 con `Retry-After`.
- **Datos:** 50.000 movimientos con semilla fija (mulberry32) según la regla del enunciado 4.1 ([movimientos.generator.ts](src/app/mock-api/movimientos.generator.ts)).
- **Lógica pura y probada:** [mock-api.ts](src/app/mock-api/mock-api.ts) no depende de Angular; el interceptor solo adapta peticiones y respuestas.
- **Demoras y errores:** el «Panel de simulación de la API» al pie de la pantalla permite forzar 500, 504, 429, 401, error de red, demora en ms y vigencia de sesión.
- **Por qué:** cero dependencias, funciona igual en la app y en las pruebas, y cancelar la suscripción cancela la «petición». Descartadas: MSW (service worker y configuración extra) y json-server (no soporta cursor, idempotencia ni los totales del contrato).

## Arquitectura
Angular 21, componentes standalone, `OnPush` y Signals; carga diferida por ruta; sin librerías de estado ni de UI.

```
src/
  app/
    core/                 transversal, sin pantallas
      api/                modelos del contrato (api.models.ts) y mensajes de error (errores.ts)
      config/             constantes con nombre (límites, tiempos, alturas)
      format/             dinero, fechas, enmascarado y cálculo de la ventana virtual (funciones puras)
      http/               interceptores: credenciales + CSRF y lectura de X-Sesion-Expira-En
      session/            SesionService (cuenta regresiva) y SesionAviso (diálogo «Extender sesión»)
    features/             una carpeta por pantalla
      movimientos/        página, store (estado + cursor + cancelación), servicio, tabla virtual, resumen
      transferencia/      página (formulario → resumen → envío), validadores, errores, servicio, resumen
    shared/               pipes (monto, fecha), app-campo (etiqueta + ayuda + error), directiva noPegar
    mock-api/             API simulada: interceptor, lógica pura, generador de datos, panel de control
  testing/                utilidades de prueba (axe-core); no entra en el paquete de producción
```

**Reglas de dependencia:** `features` usa `core` y `shared`; `core` y `shared` no conocen a las features; `mock-api` es el único lugar que simula el servidor y las features nunca lo importan (solo ven `HttpClient`). Para pasar a la API real se retira `mockApiInterceptor` de [app.config.ts](src/app/app.config.ts).

```mermaid
flowchart LR
  P[Página<br/>OnPush + Signals] --> S[Store / Servicio]
  S --> H[HttpClient]
  H --> I1[credenciales<br/>+ CSRF]
  I1 --> I2[sesión<br/>X-Sesion-Expira-En]
  I2 --> M[mock-api<br/>interceptor]
  M --> A[MockApi<br/>contrato /api/v1]
  I2 -. segundos restantes .-> SS[SesionService] --> D[SesionAviso]
```

- La consulta modela su estado como `cargando | vacio | error | ok`; el store cancela la consulta anterior al iniciar otra.
- La transferencia es una máquina de pasos `edicion → resumen → enviando → exito | incierto`; la clave de idempotencia vive con la operación (D-07).
- Los montos se mantienen como **texto decimal** y los totales se calculan en centavos enteros; nunca flotantes.
- Decisiones y alternativas: [DECISIONES.md](./DECISIONES.md).

## Transferencia a tercero (Parte 2)
Un único formulario → resumen → confirmación → comprobante, con pasos que mueven el foco al encabezado.
- **Sesión:** cada respuesta trae `X-Sesion-Expira-En`; a los 60 s del vencimiento un diálogo modal ofrece «Extender sesión» (`POST /sesion/renovar`) sin tocar lo escrito. El POST envía `X-CSRF-Token` desde la cookie `csrf` y nunca se manejan tokens de sesión.
- **Doble débito (INC-4471):** la clave `Idempotency-Key` se genera una vez por operación y se reutiliza en «Reintentar envío»; no hay reintentos automáticos de POST. Ver [DECISIONES.md](./DECISIONES.md) D-07 y D-08.
- **Datos sensibles:** solo en memoria; sin `localStorage`/`sessionStorage` ni `console`; comprobante con cuenta enmascarada.
- **Probar errores a mano:** en el panel de simulación elija «504 – Timeout del gateway», confirme una transferencia y vea el estado incierto; vuelva a «Sin error» y pulse «Reintentar envío». Para ver el aviso de sesión ponga la vigencia en 70 s, haga cualquier consulta (la cuenta regresiva arranca con la respuesta) y espere 10 s. Para otros errores 422 use OTP `000000` (OTP_INVALIDO), cuenta destino terminada en `0000` (CUENTA_DESTINO_INVALIDA) o monto de 45.000.000 (FONDOS_INSUFICIENTES).

## Pruebas
`npm test -- --watch=false` ejecuta todo (Vitest + jsdom): unitarias de formato, validadores, errores y API simulada; componentes de ambas pantallas; revisión de accesibilidad con **axe-core** (WCAG 2.2 AA) sobre el formulario en cada estado, el diálogo de sesión y la tabla virtual; la regresión de INC-4471 de punta a punta contra la API simulada; y la medición de rendimiento con 50.000 filas.

## Volumen y búsqueda (Parte 3)
- La consulta muestra los 50.000 movimientos con una **ventana virtual**: solo se dibujan las filas visibles (`core/format/ventana.ts`, `movimientos-tabla.ts`). Los totales y la cantidad vienen del `resumen` del servidor.
- Las filas se piden **por cursor y bajo demanda** (primera página de 50, siguientes de 200) para respetar el límite de 60 peticiones/min; los fallos de una página (p. ej. 429) conservan lo cargado y ofrecen «Reintentar carga».
- La búsqueda por texto filtra mientras se escribe (debounce de 300 ms, mínimo 3 caracteres) y **siempre prevalece el último texto**: cada consulta cancela la anterior. Ver D-15 a D-18.

## Medir en el navegador
Las pruebas automáticas miden en jsdom (`npm test -- --watch=false --reporters verbose` imprime las líneas `[rendimiento]`). Para confirmar en un navegador real:
1. `npm run build` y servir `dist/baf-empresas/browser` (por ejemplo `npx serve dist/baf-empresas/browser`).
2. Chrome o Edge → DevTools → **Performance**: grabar mientras se desplaza la lista y se escribe en la búsqueda; ninguna tarea de interacción debe superar 200 ms (INP).
3. DevTools → **Memory** → Heap snapshot tras cargar varias páginas: debe quedar muy por debajo de 150 MB.
4. Repetir en Firefox (Performance y Memory) y comprobar visualmente en los tres navegadores.

## Entregables
Archivos obligatorios de la entrega (§11): [README.md](./README.md) · [DECISIONES.md](./DECISIONES.md) · [INCIDENTE.md](./INCIDENTE.md) · [RIESGOS.md](./RIESGOS.md) · [GUIA-EXTENSION.md](./GUIA-EXTENSION.md). El enunciado está en [enunciado-candidato.md](./enunciado-candidato.md).

## Limitaciones actuales
- No se puede saltar a una fila lejana sin cargar las anteriores (el cursor solo avanza); ver R-14.
- Pendiente: verificación manual en Chrome, Edge y Firefox y con lector de pantalla (ver «Qué probé y qué no» en DECISIONES.md).
