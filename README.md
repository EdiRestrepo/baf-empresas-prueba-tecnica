# BAF Empresas — Cliente web (DS-FE-20261119-oix3)

Cliente Angular 21 con dos pantallas: **Consulta de movimientos** y **Transferencia a tercero**, construido contra una API simulada del contrato `/api/v1`.

> Estado: las tres partes están completas. Ver los entregables al final.

## Requisitos
- Node.js 22 o superior y npm 10 o superior.

## Comandos
| Acción | Comando |
|---|---|
| Instalar | `npm install` |
| Ejecutar (http://localhost:4200) | `npm start` |
| **Probar (un solo comando)** | `npm test -- --watch=false` |
| Compilar | `npm run build` |

## Cómo se simula la API y por qué
La API se simula **dentro del navegador** con un `HttpInterceptor` ([mock-api.interceptor.ts](src/app/mock-api/mock-api.interceptor.ts)) que atiende toda URL que empiece por `/api/v1`, sin llamadas de red reales.

- **Qué simula:** `GET /cuentas/{n}/movimientos` (filtros, cursor, `resumen` sobre todo el filtro), `POST /transferencias` (idempotencia 201/200/409, 422, 504), `POST /sesion/renovar`, cabecera `X-Sesion-Expira-En`, CSRF en POST, 401 por inactividad y 429 con `Retry-After`.
- **Datos:** 50.000 movimientos con semilla fija (mulberry32) según la regla del enunciado 4.1 ([movimientos.generator.ts](src/app/mock-api/movimientos.generator.ts)).
- **Lógica pura y probada:** [mock-api.ts](src/app/mock-api/mock-api.ts) no depende de Angular; el interceptor solo adapta peticiones y respuestas.
- **Demoras y errores:** el «Panel de simulación de la API» al pie de la pantalla permite forzar 500, 504, 429, 401, error de red, demora en ms y vigencia de sesión.
- **Por qué:** cero dependencias, funciona igual en la app y en las pruebas, y cancelar la suscripción cancela la «petición». Descartadas: MSW (service worker y configuración extra) y json-server (no soporta cursor, idempotencia ni los totales del contrato).

## Arquitectura
```
src/app/
  core/       constantes, modelos de la API, mensajes de error, formato de dinero y fechas
  features/   movimientos/ (página, servicio, tabla, resumen)
  shared/     pipes reutilizables (monto, fecha)
  mock-api/   API simulada (aislada: las features solo ven HttpClient)
```
- Componentes standalone, `OnPush` y Signals; ruta con lazy loading.
- La vista es una unión discriminada `cargando | vacio | error | ok`; `switchMap` cancela la consulta anterior.
- Los montos se mantienen como **texto decimal** y los totales se calculan en centavos enteros; nunca flotantes.

## Transferencia a tercero (Parte 2)
Un único formulario → resumen → confirmación → comprobante, con pasos que mueven el foco al encabezado.
- **Sesión:** cada respuesta trae `X-Sesion-Expira-En`; a los 60 s del vencimiento un diálogo modal ofrece «Extender sesión» (`POST /sesion/renovar`) sin tocar lo escrito. El POST envía `X-CSRF-Token` desde la cookie `csrf` y nunca se manejan tokens de sesión.
- **Doble débito (INC-4471):** la clave `Idempotency-Key` se genera una vez por operación y se reutiliza en «Reintentar envío»; no hay reintentos automáticos de POST. Ver [DECISIONES.md](./DECISIONES.md) D-07 y D-08.
- **Datos sensibles:** solo en memoria; sin `localStorage`/`sessionStorage` ni `console`; comprobante con cuenta enmascarada.
- **Probar errores a mano:** en el panel de simulación elija «504 – Timeout del gateway», confirme una transferencia y vea el estado incierto; vuelva a «Sin error» y pulse «Reintentar envío». Para ver el aviso de sesión ponga la vigencia en 70 s, haga cualquier consulta (la cuenta regresiva arranca con la respuesta) y espere 10 s. Para otros errores 422 use OTP `000000` (OTP_INVALIDO), cuenta destino terminada en `0000` (CUENTA_DESTINO_INVALIDA) o monto de 45.000.000 (FONDOS_INSUFICIENTES).

## Pruebas
`npm test -- --watch=false` ejecuta todo (Vitest + jsdom): unitarias de formato, validadores, errores y API simulada; componentes de ambas pantallas; revisión de accesibilidad con **axe-core** (WCAG 2.2 AA) sobre el formulario en cada estado; y la regresión de INC-4471 de punta a punta contra la API simulada.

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
[README.md](./README.md) · [DECISIONES.md](./DECISIONES.md) · [INCIDENTE.md](./INCIDENTE.md) · [RIESGOS.md](./RIESGOS.md) · [GUIA-EXTENSION.md](./GUIA-EXTENSION.md)

## Limitaciones actuales
- No se puede saltar a una fila lejana sin cargar las anteriores (el cursor solo avanza); ver R-14.
- Pendiente: verificación manual en Chrome, Edge y Firefox y con lector de pantalla (ver «Qué probé y qué no» en DECISIONES.md).

## Documentación relacionada
- [DECISIONES.md](./DECISIONES.md) · [INCIDENTE.md](./INCIDENTE.md) · [RIESGOS.md](./RIESGOS.md) · [GUIA-EXTENSION.md](./GUIA-EXTENSION.md)
