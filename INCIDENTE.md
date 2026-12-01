# INC-4471 — Dos débitos de 12.500.000 COP en una sola transferencia (piloto, 15-oct-2026)

Las referencias «L##» son las líneas numeradas del registro de [enunciado-candidato.md](./enunciado-candidato.md) §4.1. Hora de Colombia.

## Resumen
El tesorero TES-0192 confirmó **una** transferencia y el banco aplicó **dos**: `TRF-20261015-000812` (que el usuario nunca vio) y `TRF-20261015-000813` (el comprobante que sí vio). Causa raíz en el cliente: la configuración `http-cliente v0.9.3` reintentó automáticamente un `POST` tras un 504 y **generó una `Idempotency-Key` nueva** para el reintento, así que el core no pudo reconocerlo como la misma operación. El 504 no significaba «no aplicado»: el core siguió trabajando y debitó igual.

## Cronología
| Hora | Líneas | Qué pasó |
|---|---|---|
| 10:12:40 | L01–L03 | El usuario abre Transferencia; la sesión se renueva (204, 300 s); LCP 1,9 s. |
| 10:13:05 | L04 | Formulario válido: 12.500.000,00 COP. |
| 10:13:31.120 | L05–L08 | Pulsa Confirmar; el botón se deshabilita en 2 ms; se genera la clave **A** `7c1e4a90…` y se envía el POST. |
| 10:13:31.188 | L09–L11 | Gateway reenvía al core (`G-88120`, timeout 15 s). El core: «clave A sin registro previo, inicia la operación»; OTP válido. |
| 10:13:33.902 | L12 | Segundo clic del usuario: **ignorado**. |
| 10:13:40.300 | L13 | El core consulta las listas restrictivas (servicio externo): lenta. |
| 10:13:46.190 | L15–L16 | Pasan 15 s sin respuesta: el gateway devuelve **504** (el navegador lo ve a los 15.074 ms). |
| 10:13:46.215 | L17–L18 | `http-cliente`: «504 reintentable, reintento 1 de 2 en 800 ms» y **genera la clave B** `b42d9f17…`. |
| 10:13:47.020 | L19–L22 | POST con la clave B (`G-88131`). El core: «clave B sin registro previo, inicia la operación»; OTP válido otra vez. |
| 10:13:48.977 | L23–L25 | **La operación original (`G-88120`) sigue viva en el core**: listas sin coincidencias y **débito aplicado `…000812`**. La respuesta se descarta porque el gateway ya cerró. |
| 10:13:50.612 | L26–L28 | La operación B toma el resultado en caché y **aplica el segundo débito `…000813`**; gateway responde 201. |
| 10:13:50.701 | L29–L30 | El navegador muestra el comprobante `…000813`. El usuario cree que hizo una sola transferencia. |
| 10:16:40 | L36 | Soporte abre INC-4471: dos débitos al mismo beneficiario. |
| 10:21:12 | L37–L38 | Conciliación: mismo origen, destino y monto con claves distintas; la regla de duplicados por clave «no encuentra nada». |
| 10:22:05 | L39–L40 | Se confirma la configuración: gateway 15 s sin reintentos propios; **cliente con 2 reintentos para todos los métodos**. |

## Hipótesis descartadas (con la evidencia que las descarta)
| Hipótesis | Evidencia en contra |
|---|---|
| **Doble clic del usuario** | L06: el botón se deshabilita 2 ms después del clic. L12: el segundo clic «se ignora». Los dos POST (L08, L19) están separados por el reintento automático (L17–L18), no por una acción del usuario. |
| **El gateway reintentó** | L39: «sin reintentos propios». `G-88120` y `G-88131` son peticiones distintas que nacen en el navegador (L08, L19). |
| **El core no respeta la idempotencia** | L10 y L21: «sin registro previo» para **cada** clave, que es lo correcto porque eran claves distintas (L07 ≠ L18). El contrato solo promete 200 con la *misma* clave. |
| **El primer intento no se aplicó** | L24: el débito `…000812` sí se aplicó, 2 s después del 504. |
| **Falló la red o el dispositivo del usuario** | L16: el 504 lo emite el gateway por su timeout de 15 s (L09 + 15 s ≈ L15); no es un error de red. L14: la otra pestaña obtuvo 200 en 640 ms en ese mismo momento. |
| **Problema de rendimiento del front-end** | L03 LCP 1,9 s, L31 INP 96 ms, L35 50 filas en 41 ms: dentro de los presupuestos. |
| **Sesión vencida u OTP inválido** | L02 y L32: renovaciones 204 con `X-Sesion-Expira-En=300`. L11 y L22: OTP válido en ambos intentos. |
| **Fallo de la regla de conciliación por defecto** | L38: la regla funciona como fue diseñada (por clave); el problema es que el diseño no cubre este caso (ver «Prevención»). |

## Causa raíz
1. **Defecto en el cliente (causa raíz):** `http-cliente v0.9.3` reintenta **cualquier método**, incluido `POST` (L40), y **crea una `Idempotency-Key` por intento** (L07 y L18) en lugar de una por operación. Con claves distintas el core (L10, L21) ve dos operaciones legítimas y las ejecuta (L24, L27). Si la clave hubiera sido la misma, el contrato habría respondido 200 con el resultado original.
2. **Condición que lo disparó (fuera del cliente):** el core tardó ~17,3 s en completar la operación (L10 → L24) porque la consulta de listas restrictivas es externa y lenta (L13, L23), mientras el gateway corta a 15 s (L15, L39). Además el core **no cancela** una operación cuando el gateway abandona (L25).
3. **Defensas que no frenaron el daño:** la regla de duplicados solo compara claves (L38) y el OTP fue aceptado dos veces (L11, L22) aunque debería ser de un solo uso.

## Corrección (cliente)
- Una `Idempotency-Key` por **operación**: se genera al confirmar y se conserva idéntica, junto con el cuerpo, para cualquier reenvío.
- **Sin reintentos automáticos de POST.** Ante 504/5xx/red/timeout la pantalla dice «la transferencia PUEDE haberse realizado», impide crear otra y ofrece «Reintentar envío» (misma clave, seguro) o verificar en Consulta de movimientos.
- Los GET sí pueden reintentarse con *backoff* respetando `Retry-After`.
- Retirar la política de `http-cliente v0.9.3` (reintento para todos los métodos): publicar una versión que no reintente métodos no idempotentes sin clave estable.

## Prevención
- **Prueba de regresión automatizada** (ya incluida): [transferencia-incidente.spec.ts](./src/app/features/transferencia/transferencia-incidente.spec.ts) reproduce el 504 con la API simulada (el core aplica y el gateway responde 504) y comprueba que el reintento devuelve `…000812` y **no** crea `…000813`. [transferencia-page.spec.ts](./src/app/features/transferencia/transferencia-page.spec.ts) comprueba que la clave y el cuerpo del reintento son idénticos y que tras un rechazo definitivo la clave es nueva.
- Revisión de código: toda petición no segura debe pasar por una clave de idempotencia estable; ningún interceptor genérico reintenta `POST`.
- Mensajes de error que distingan «no se realizó» de «puede haberse realizado» (D-08).

## ¿La Parte 2 ya lo evita?
**Sí.** En [transferencia-page.ts](./src/app/features/transferencia/transferencia-page.ts) `confirmar()` crea `{clave, solicitud}` una sola vez y `reintentar()` reutiliza ambos; [transferencia.service.ts](./src/app/features/transferencia/transferencia.service.ts) hace un único POST sin reintentos; durante el envío el único botón desaparece y un segundo clic se ignora (`paso() !== 'resumen'`). Límite residual: si el usuario cierra o recarga la pestaña después de un 504, la clave (solo en memoria por D-10) se pierde y podría crear una operación nueva; el mensaje lo manda a verificar en movimientos antes de repetir, y la defensa completa debe estar en el servidor (abajo).

## Lo que no se resuelve en el cliente y a quién se escala
| A quién | Qué | Por qué no es del cliente |
|---|---|---|
| **Equipo del core (Back-end)** | (a) Cancelar o compensar la operación cuando el gateway abandona, o responder `202/EN_PROCESO` con consulta de estado en lugar de bloquear > 15 s; (b) poner timeout o caché a la consulta externa de listas restrictivas (≈ 8 s en L13 → L23); (c) regla de duplicados **semántica** (origen + destino + monto en una ventana de minutos), que habría retenido el segundo débito; (d) OTP de un solo uso (L11 y L22 lo aceptaron dos veces). | El cliente no ve el estado interno del core ni puede impedir que siga ejecutando tras un 504. |
| **Equipo del gateway** | Alinear el timeout (15 s) con el tiempo real del core (~17 s) o exponer `GET` de estado por `Idempotency-Key` para que el cliente pueda consultar en lugar de adivinar. | La frontera de timeout y el contrato de la API son del gateway. |
| **Plataforma / dueño de `http-cliente`** | Publicar la corrección de la política de reintentos y avisar a los otros consumidores de v0.9.3. | La librería es compartida; corregir solo esta app dejaría a las demás expuestas. |
| **Operaciones y soporte** | Revertir el débito `TRF-20261015-000812`, conciliar el caso con el cliente y revisar otros pilotos con la misma configuración (buscar pares con igual origen, destino y monto y claves distintas). | Es una remediación contable y de atención al cliente. |
