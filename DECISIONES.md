# Registro de decisiones — DS-FE-20261119-oix3
Inicio: 17:23:10 · Fin de la Parte 1: 18:40:06 · Fin: 19:03:28

## Supuestos
| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|
| S-01 | La cuenta de consulta es siempre 0457-332190-88; otra cuenta responde 404 | El enunciado solo define esa cuenta | Parametrizar la cuenta y su selector |
| S-02 | El orden «por fecha» es ascendente por fecha de transacción (igual al orden por id) | El enunciado no fija el sentido | Cambiar el orden del cursor y de la tabla |
| S-03 | Las fechas del filtro se interpretan por fecha de transacción, no contable | Es la fecha del hecho y la que usa el registro del piloto | Filtrar por `fechaContable` |
| S-04 | Valores de la API simulada: saldo 40.000.000 y OTP `000000` rechazado | Necesarios para provocar FONDOS_INSUFICIENTES y OTP_INVALIDO | Los define el back-end real |
| S-05 | Documento del beneficiario: solo dígitos; CC y CE de 6 a 10, NIT de 9 a 10 (sin dígito de verificación) | El enunciado no fija longitudes; el ejemplo del contrato usa un NIT de 9 dígitos | Ajustar `LONGITUD_DOCUMENTO` en `transferencia.validators.ts` |
| S-06 | El monto se escribe en formato colombiano (punto de miles, coma decimal) y la moneda siempre es COP | «Monto en pesos» y requisito de formato colombiano | Aceptar también USD y selector de moneda |
| S-07 | No existe pantalla de login: ante 401 se avisa que debe iniciar sesión de nuevo y se conserva lo escrito | La autenticación real está fuera de alcance | Redirigir al flujo de autenticación del banco |
| S-08 | «Actividad» de la sesión = petición a la API (la API simulada la mide así); escribir en el formulario no la renueva | El contrato solo informa `X-Sesion-Expira-En` | Si el servidor contara interacción, bastaría con no mostrar el aviso |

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

### D-07 Una Idempotency-Key por operación, reutilizada en todo reintento; sin reintentos automáticos de POST
- **Tema:** seguridad
- **Contexto:** en el piloto (INC-4471) el cliente reintentó solo un POST tras un 504 y generó una clave nueva; el core ya había aplicado el débito de la primera y aplicó el segundo.
- **Alternativas consideradas:** (a) reintento automático con la misma clave (arregla el duplicado pero el usuario no sabe qué pasó y puede chocar con el límite de 60 peticiones/min); (b) no reintentar y pedir verificar manualmente (seguro pero deja al usuario sin salida); (c) reintento manual con la misma clave y mensaje claro.
- **Decisión:** la pantalla crea `{clave, solicitud}` al confirmar y los reutiliza idénticos en «Reintentar envío». No hay reintentos automáticos de POST; el servicio hace un único `POST` con timeout de 20 s.
- **Por qué:** con la misma clave y cuerpo el contrato responde 200 con el resultado original, así que reintentar es seguro; la decisión queda en manos del usuario, informado.
- **Consecuencias y trade-offs:** si el usuario cierra la pestaña tras un 504 pierde la clave; por eso el mensaje lo manda a verificar en Consulta de movimientos. La clave solo vive en memoria.
- **Dónde se ve:** `transferencia-page.ts` (`Intento`, `confirmar`, `reintentar`), `transferencia.service.ts`; prueba de regresión `transferencia-incidente.spec.ts`.

### D-08 Los fallos se clasifican en «rechazada» y «reintentable» y el mensaje dice qué pasó con el dinero
- **Tema:** diseño
- **Contexto:** el enunciado pide que ante error o falta de respuesta la pantalla diga qué pasó con la transferencia y qué hacer.
- **Alternativas consideradas:** un único mensaje genérico de error; un mensaje por código HTTP sin distinguir certeza; clasificación por certeza.
- **Decisión:** 422/400/401/403/409 = «NO se realizó» y se vuelve al formulario conservando los datos (se borra solo el OTP, que vence en 60 s) y con una operación nueva; 504/5xx/red/timeout = «PUEDE haberse realizado», se bloquea editar y crear otra, y se ofrece reintentar la misma o verificar; 429 = no se aplicó, esperar `Retry-After`.
- **Por qué:** lo que el tesorero necesita saber es si debe volver a intentar o verificar antes; un error mal clasificado produce el doble débito del piloto.
- **Consecuencias y trade-offs:** el estado incierto no permite editar; si el 504 persiste, la salida es verificar en movimientos.
- **Dónde se ve:** `transferencia.errores.ts`, `transferencia-page.html`.

### D-09 Aviso de sesión con `<dialog>` nativo a los 60 s y botón «Extender sesión»
- **Tema:** diseño
- **Contexto:** la sesión vence a los 5 min sin actividad, el tesorero puede extenderla y no debe perder lo escrito; WCAG 2.2.1 exige avisar y permitir extender.
- **Alternativas consideradas:** banner fijo (un usuario de teclado debería recorrer toda la página para llegar al botón); modal propio con trampa de foco manual; `<dialog>` con `showModal()`.
- **Decisión:** `SesionAviso` en el shell: se abre cuando faltan ≤ 60 s (leídos de `X-Sesion-Expira-En`), con `role="alertdialog"`; extender llama a `POST /sesion/renovar`. Si vence, informa sin ofrecer extender.
- **Por qué:** el modal nativo atrapa el foco, cierra con Esc y devuelve el foco al campo que se estaba llenando, sin código extra; el formulario sigue montado así que no se pierde nada.
- **Consecuencias y trade-offs:** interrumpe a quien escribe, aceptable por ser un vencimiento inminente; jsdom no implementa `showModal`, el componente tiene un respaldo con el atributo `open`.
- **Dónde se ve:** `core/session/`, `core/http/seguridad.interceptors.ts`.

### D-10 Datos sensibles solo en memoria, sin consola y con el navegador sin autocompletar
- **Tema:** seguridad
- **Contexto:** beneficiarios, montos y OTP nunca pueden ir al almacenamiento del navegador ni, sin enmascarar, a consola o registros.
- **Alternativas consideradas:** persistir el borrador en `sessionStorage` para sobrevivir recargas (prohibido por el requisito); registrar eventos con datos enmascarados; no registrar nada sensible.
- **Decisión:** estado en señales y `FormGroup` en memoria; ningún `console.*` en el código; `autocomplete="off"` y `spellcheck="false"` en cuenta, documento, monto y concepto (el corrector ortográfico de algunos navegadores envía el texto a un servicio); OTP con `autocomplete="one-time-code"`; el comprobante muestra la cuenta destino enmascarada (`XXXXXXX3154`); al terminar con éxito se borran formulario, solicitud y clave.
- **Por qué:** es la forma más simple de cumplir el requisito sin depender de disciplina futura; una prueba verifica storage y consola.
- **Consecuencias y trade-offs:** una recarga de página pierde lo escrito (se acepta y se avisa en el mensaje de sesión vencida). El resumen previo sí muestra la cuenta completa para que pueda verificarla.
- **Dónde se ve:** `transferencia-page.ts`, `enmascarar.ts`; prueba «should_not_write_to_browser_storage_nor_to_the_console».

### D-11 La confirmación de cuenta no admite pegar; el código OTP sí
- **Tema:** diseño
- **Contexto:** escribir la cuenta dos veces busca detectar errores de digitación, pero los tesoreros de escritorio copian el OTP desde Token Andino con «Copiar código».
- **Alternativas consideradas:** permitir pegar en ambos (anula la confirmación); bloquear en ambos (rompe WCAG 3.3.8 y el flujo de escritorio); bloquear solo la confirmación.
- **Decisión:** directiva `noPegar` solo en la confirmación; el OTP acepta pegado y tolera espacios («482 913»). El texto de ayuda lo dice en pantalla.
- **Por qué:** WCAG 3.3.7 exceptúa la reentrada esencial para verificar; 3.3.8 exige no bloquear el pegado en la autenticación.
- **Consecuencias y trade-offs:** quien usa gestor de contraseñas debe teclear la confirmación.
- **Dónde se ve:** `shared/no-pegar.ts`, `transferencia-page.html`.

### D-12 Validación con funciones puras, errores visibles al salir del campo y foco en el primer error
- **Tema:** patrón
- **Contexto:** 8 campos con reglas propias (11 dígitos, coincidencia, documento según tipo, límite de 50 M, concepto ≤ 80, OTP de 6 dígitos).
- **Alternativas consideradas:** `Validators.pattern` en línea (reglas dispersas y mensajes poco útiles); validación solo al enviar; validadores puros en un archivo + mapa de mensajes.
- **Decisión:** validadores en `transferencia.validators.ts`, mensajes en `transferencia.mensajes.ts`; error visible al salir del campo (con prefijo «Error:» y no solo color), `aria-invalid` + `aria-describedby`, y al enviar con errores se cuenta cuántos hay y se enfoca el primero. El monto se interpreta con `parsearMontoCop` y se envía como texto decimal; el límite se compara en centavos.
- **Por qué:** pruebas unitarias baratas y mensajes que dicen cómo corregir. Los errores no se muestran mientras se escribe por primera vez, para no gritarle al usuario.
- **Consecuencias y trade-offs:** el servidor sigue siendo la barrera real (`LIMITE_EXCEDIDO`, etc.).
- **Dónde se ve:** `transferencia.validators.ts`, `shared/campo.ts`.

### D-13 CSRF y credenciales en interceptores; la API simulada se inicializa al arrancar
- **Tema:** seguridad
- **Contexto:** la sesión viaja en cookie HttpOnly y los POST exigen `X-CSRF-Token` con el valor de la cookie legible `csrf`; el cliente no maneja tokens de sesión.
- **Alternativas consideradas:** añadir la cabecera en cada servicio (se olvida); interceptor único.
- **Decisión:** `credencialesInterceptor` (withCredentials + CSRF solo en POST) y `sesionInterceptor` (lee `X-Sesion-Expira-En` de éxitos y errores); `provideAppInitializer` crea la API simulada al arrancar para que la cookie `csrf` exista antes del primer POST.
- **Por qué:** una sola ubicación, imposible olvidarla en una pantalla nueva.
- **Consecuencias y trade-offs:** la cookie simulada se crea desde JS porque no hay servidor; la real la emite la API.
- **Dónde se ve:** `core/http/seguridad.interceptors.ts`, `app.config.ts`.

### D-14 Accesibilidad: componente de campo, HTML nativo y revisión con axe-core
- **Tema:** pruebas
- **Contexto:** WCAG 2.2 AA en ambas pantallas y revisión automática obligatoria.
- **Alternativas consideradas:** librería de UI (peso y personalización); pa11y/Lighthouse (requieren navegador y levantar el servidor); axe-core dentro de las pruebas de componentes.
- **Decisión:** `app-campo` (etiqueta, ayuda y error asociados por id), `<select>`/`<dialog>` nativos, objetivos de 44 px, foco visible, enlace «Saltar al contenido», enfoque del encabezado al cambiar de paso, y `axe-core` ejecutado sobre el formulario vacío, con errores, resumen y estado incierto.
- **Por qué:** corre con el mismo comando que el resto de pruebas y falla el build si aparece una violación.
- **Consecuencias y trade-offs:** jsdom no calcula contraste ni diseño; el contraste se verificó a mano con la paleta (todos los pares ≥ 4,5:1) y queda pendiente una revisión en navegador real.
- **Dónde se ve:** `src/testing/axe.ts`, `transferencia-page.spec.ts`, `sesion.spec.ts`.

### D-15 Ventana virtual propia en lugar de renderizar 50.000 filas o usar una librería
- **Tema:** rendimiento
- **Contexto:** 50.000 movimientos, interacción ≤ 200 ms y pestaña ≤ 150 MB en equipos de 4 GB; cada fila del DOM cuesta memoria y layout.
- **Alternativas consideradas:** (a) `@for` con todo: ~300.000 nodos, inutilizable (el problema del portal anterior); (b) paginación con botones: cumple la memoria pero rompe el desplazamiento continuo y obliga a pedir cada página al navegar; (c) `@angular/cdk` virtual scroll: probado, pero está pensado para listas de `div` y complica la tabla semántica con cabecera fija; (d) ventana virtual propia sobre `<table>`.
- **Decisión:** `calcularVentana` (función pura, O(1)) decide qué filas dibujar según `scrollTop`; filas de relleno `aria-hidden` mantienen la altura; `aria-rowcount`/`aria-rowindex` conservan la semántica; las señales con `equal` evitan redibujar dentro de una fila; se mide la altura real de la fila.
- **Por qué:** conserva `<table>` nativo (lectores de pantalla, cabecera sticky) sin dependencia nueva y es fácil de probar; la medición con 50.000 filas dio render de 46 ms, scroll de 35 ms máximo y 10 filas en el DOM.
- **Consecuencias y trade-offs:** debo mantener la altura de fila fija (CSS 44 px + `ALTURA_FILA_PX`); el «buscar con Ctrl+F» del navegador solo ve las filas dibujadas, por eso existe el buscador propio.
- **Dónde se ve:** `core/format/ventana.ts`, `features/movimientos/movimientos-tabla.ts`, `movimientos-rendimiento.spec.ts`.

### D-16 Carga por cursor bajo demanda en lugar de bajar los 50.000 de una vez
- **Tema:** datos
- **Contexto:** el límite es de 60 peticiones/min por sesión y la página máxima es de 200 filas: bajar todo exige 250 peticiones (≥ 4 min y varios 429); el cursor además solo avanza hacia adelante.
- **Alternativas consideradas:** precargar todo en segundo plano (consume el cupo de la sesión y bloquea la transferencia, que comparte límite); paginación clásica; primera página de 50 filas y luego páginas de 200 cuando el usuario se acerca al final.
- **Decisión:** la primera consulta trae 50 filas para pintar rápido; al llegar a 20 filas del final se pide la siguiente página de 200. Una sola página en vuelo; un fallo (p. ej. 429) conserva lo cargado, muestra el mensaje y espera «Reintentar carga» (sin reintento automático). Los totales vienen del `resumen` del servidor, no de lo cargado.
- **Por qué:** respeta el límite y deja cupo para otras acciones, y el usuario ve resultados al instante; el total «50.000» es exacto aunque solo haya 400 filas cargadas.
- **Consecuencias y trade-offs:** no se puede saltar al final sin cargar lo anterior (R-14); las 50.000 filas se «muestran» progresivamente.
- **Dónde se ve:** `movimientos.store.ts`, `movimientos-page.html`.

### D-17 Búsqueda: debounce de 300 ms, mínimo 3 caracteres y cancelación de la consulta anterior
- **Tema:** patrón
- **Contexto:** la búsqueda filtra mientras se escribe y debe respetar siempre el último texto; el contrato exige mínimo 3 caracteres y hay límite de peticiones.
- **Alternativas consideradas:** filtrar en el cliente sobre lo cargado (resultados y totales incorrectos: no están los 50.000); una petición por tecla; debounce + cancelación.
- **Decisión:** `debounceTime(300)` → mínimo 3 caracteres (vacío limpia el filtro) → `distinctUntilChanged`; `MovimientosStore.consultar` cancela la consulta y la página pendiente anteriores, así una respuesta tardía nunca pisa a una nueva. El filtro lo aplica el servidor, que también recalcula los totales.
- **Por qué:** correctitud (el último texto manda) y poca carga; la cancelación es del mismo flujo RxJS, sin banderas ni contadores.
- **Consecuencias y trade-offs:** 300 ms de espera antes de ver el resultado; un texto de 1 o 2 caracteres no filtra y la ayuda lo explica.
- **Dónde se ve:** `movimientos-page.ts`, `movimientos.store.ts`; pruebas «last search», «debounce» y «cancel the pending next page».

### D-18 Estado de la consulta en un store por página, no global
- **Tema:** arquitectura
- **Contexto:** la página necesita primera página, páginas siguientes, errores parciales y cancelación; antes estaba en un `switchMap` dentro del componente.
- **Alternativas consideradas:** NgRx (excesivo para dos pantallas); servicio `root` (estado compartido entre visitas); `@Injectable()` provisto por el componente.
- **Decisión:** `MovimientosStore` en `providers` del componente, con señales de solo lectura hacia la plantilla.
- **Por qué:** nace y muere con la pantalla (cancela todo en `ngOnDestroy`) y se prueba sin montar el componente.
- **Consecuencias y trade-offs:** al volver a la pantalla se vuelve a consultar; no hay caché entre visitas.
- **Dónde se ve:** `movimientos.store.ts` y `movimientos.store.spec.ts`.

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
- **Backend real, login y diseño de alta fidelidad:** el enunciado dice que no se esperan.
- **E2E con Playwright en Chrome, Edge y Firefox:** el tiempo no alcanzó; quedó como riesgo R-11 y se declara en «Qué probé y qué no».
- **Prueba con lector de pantalla (NVDA/JAWS):** requiere sesión manual; riesgo R-12.
- **NgRx, SSR, `@angular/cdk`, librería de UI, Service Worker/modo sin conexión:** no aportan a dos pantallas y añaden peso o configuración.
- **Reintento automático de cualquier POST:** decisión deliberada por INC-4471 (D-07).
- **Persistir el borrador del formulario:** prohibido por el requisito de datos sensibles (D-10).
- **Más endpoints (detalle de movimiento) o pantallas:** el enunciado lo excluye; solo se documentó cómo hacerlo en GUIA-EXTENSION.md.
- **Internacionalización y tema oscuro:** sin requisito.

## Si tuviera más tiempo
1. Ejecutar la misma suite y una de humo con Playwright en Chrome, Edge y Firefox, y medir INP y memoria con DevTools (README, «Medir en el navegador»).
2. Pasar NVDA y teclado solo por ambas pantallas.
3. Correr las pruebas de contrato de `mock-api.spec.ts` contra la API real cuando exista el ambiente y reemplazar el interceptor.
4. Mover el interceptor de simulación detrás de una bandera de `environment` y agregar CI (build + tests + `npm audit`).
5. Linter con las reglas de `codigo-limpio` (longitud de método, parámetros) y presupuesto de tamaño de bundle.
6. Pedir al back-end orden descendente o salto por fecha para evitar R-14.

## Qué probé y qué no
**Probé (automatizado, `npm test -- --watch=false`)**
- Formato de dinero y fechas; generador de datos (cantidades, fechas contables, rangos); contrato de la API simulada (cursor, resumen, 400/401/403/409/422/429/504, idempotencia).
- Pantalla de consulta: carga, vacío, error con reintento, rango inválido, cancelación de la petición anterior.
- Formulario: validaciones y límite de 50 M, flujo resumen → envío → comprobante, doble clic, reintento con la misma clave tras 504, nueva clave tras rechazo, sin storage ni consola, y regresión de INC-4471 contra la API simulada con la cadena real de interceptores.
- Sesión: lectura de `X-Sesion-Expira-En`, aviso a los 60 s, extender y vencida.
- Rendimiento de la tabla con 50.000 filas (`movimientos-rendimiento.spec.ts`, jsdom): render inicial 45,9 ms, scroll máx 35 ms, 10 filas en el DOM, heap +16,7 MB; página de 200 de la API simulada en 24 ms. Todos con presupuesto (200 ms / 150 MB) que hace fallar la prueba.
- Búsqueda: debounce, mínimo de 3 caracteres, solo gana el último texto y cancelación de la página pendiente.
- Accesibilidad automática: también sobre la tabla virtualizada con `aria-rowcount`/`aria-rowindex`.

**No probé**
- Navegación real en Chrome, Edge y Firefox ni lector de pantalla (NVDA/JAWS): las pruebas corren en jsdom. Mitigación: HTML nativo y `browserslist` por defecto de Angular.
- Contraste de color con axe (jsdom no lo calcula): lo calculé a mano con la paleta (menor razón 5,3:1).
- Rendimiento y memoria en un navegador real: los números son de jsdom/Node y solo acotan el costo de JavaScript y DOM; falta medir layout, pintura e INP (README, «Medir en el navegador»).
