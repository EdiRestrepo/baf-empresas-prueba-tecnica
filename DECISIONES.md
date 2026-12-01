# Registro de decisiones — DS-FE-20261119-oix3
Inicio: 17:23:10 · Fin de la Parte 1: 18:40:06 · Fin: <HH:MM>

## Supuestos
| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|
| S-01 | La cuenta de consulta es siempre 0457-332190-88; otra cuenta responde 404 | El enunciado solo define esa cuenta | Parametrizar la cuenta y su selector |
| S-02 | El orden «por fecha» es ascendente por fecha de transacción (igual al orden por id) | El enunciado no fija el sentido | Cambiar el orden del cursor y de la tabla |
| S-03 | Las fechas del filtro se interpretan por fecha de transacción, no contable | Es la fecha del hecho y la que usa el registro del piloto | Filtrar por `fechaContable` |
| S-04 | Valores de la API simulada: saldo 40.000.000 y OTP `000000` rechazado | Necesarios para provocar FONDOS_INSUFICIENTES y OTP_INVALIDO | Los define el back-end real |

## Decisiones
### D-01 API simulada con HttpInterceptor
- **Tema:** arquitectura
- **Contexto:** no hay ambiente de back-end; hay que respetar cursor, idempotencia, 401, 429 y poder forzar demoras y errores.
- **Alternativas consideradas:** MSW (realista en Network, pero requiere service worker y configuración); json-server (rápido, pero no soporta cursor, resumen ni idempotencia); interceptor en memoria.
- **Decisión:** interceptor Angular que delega en una clase pura `MockApi`.
- **Por qué:** cero dependencias, mismo código en app y pruebas, y la cancelación RxJS funciona igual que con una petición real.
- **Consecuencias y trade-offs:** las peticiones no aparecen en la pestaña Network; el generador de 50.000 registros corre en el hilo principal la primera vez.
- **Dónde se ve:** `src/app/mock-api/`.

### D-02 Montos como texto decimal y totales en centavos enteros
- **Tema:** datos
- **Contexto:** el contrato envía montos como texto con dos decimales; totales de hasta 1,29 billones.
- **Alternativas consideradas:** `number` (pierde precisión y suma con error); `BigInt`/decimal.js (exacto, pero dependencia o complejidad extra); texto + centavos enteros.
- **Decisión:** el modelo conserva `string`; el formato colombiano se aplica sobre el texto y las sumas se hacen en centavos enteros.
- **Por qué:** 1,29 billones en centavos (~1,3e14) cabe en los 9e15 enteros seguros de `number`.
- **Consecuencias y trade-offs:** no sirve para montos mayores a ~9e13 unidades; basta para el contrato.
- **Dónde se ve:** `core/format/dinero.ts`, `mock-api/movimientos.handler.ts`.

### D-03 Angular 21 standalone, Signals, OnPush y Vitest
- **Tema:** stack
- **Contexto:** hay que elegir entre Angular, React o Vue; el equipo del candidato usa Angular.
- **Alternativas consideradas:** NgRx (estado global innecesario con dos pantallas); servicios con BehaviorSubject; Signals.
- **Decisión:** componentes standalone con `OnPush`, Signals para estado derivado y RxJS solo para la asincronía. Pruebas con Vitest, que es el runner por defecto de Angular 21.
- **Por qué:** menos código y menos suscripciones que gestionar; sin librería de estado ni de UI.
- **Consecuencias y trade-offs:** Angular 22 requiere Node 22.22+, por eso se fijó Angular 21 con el Node 22.13 disponible.
- **Dónde se ve:** `package.json`, `src/app/`.

### D-04 Vista de consulta como unión discriminada con switchMap
- **Tema:** patrón
- **Contexto:** la pantalla tiene cuatro estados y puede lanzar consultas superpuestas.
- **Alternativas consideradas:** banderas booleanas `cargando/error` (permiten estados imposibles); unión discriminada.
- **Decisión:** `VistaMovimientos = cargando | vacio | error | ok` y `switchMap` sobre un `BehaviorSubject` de filtros.
- **Por qué:** estados exclusivos y cancelación de la consulta anterior sin código extra.
- **Consecuencias y trade-offs:** el reintento reenvía el último filtro aplicado, no lo escrito en el formulario.
- **Dónde se ve:** `features/movimientos/movimientos-page.ts`.

### D-05 Mensajes de error sin detalles internos
- **Tema:** seguridad
- **Contexto:** los errores del servidor no deben filtrarse a la interfaz.
- **Alternativas consideradas:** mostrar `error.mensaje` del servidor; mapear por código HTTP.
- **Decisión:** `describirError` traduce 0/400/401/429/5xx a textos fijos; el 400 usa el mensaje del contrato porque es de validación.
- **Por qué:** mensajes accionables y consistentes; el 401 no ofrece reintento.
- **Consecuencias y trade-offs:** se pierde el detalle técnico en pantalla.
- **Dónde se ve:** `core/api/errores.ts`.

### D-06 Fuera de alcance en la Parte 1: paginación y virtualización
- **Tema:** otro
- **Contexto:** el enunciado limita la Parte 1 a la primera página.
- **Alternativas consideradas:** adelantar la virtualización; esperar a la Parte 3.
- **Decisión:** mostrar 50 filas y avisarlo en pantalla.
- **Por qué:** priorizar el orden Parte 1 → 2 → 3 por el tiempo.
- **Consecuencias y trade-offs:** la tabla actual no escala a 50.000 filas y se rehace en la Parte 3.
- **Dónde se ve:** `movimientos-tabla.ts`.

<!-- Plantilla por decisión (copiar y diligenciar):
### D-XX <Título corto>
- **Tema:** stack | arquitectura | patrón | diseño | datos | seguridad | rendimiento | pruebas | operación | proceso | otro
- **Contexto:**
- **Alternativas consideradas:**
- **Decisión:**
- **Por qué:**
- **Consecuencias y trade-offs:**
- **Dónde se ve:**
-->

## Lo que dejé fuera y por qué

## Si tuviera más tiempo

## Qué probé y qué no
