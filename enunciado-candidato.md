# Prueba técnica — Desarrollador de Software (front-end) — DS-FE-20261119-oix3

## 1. Antes de empezar

- Tienes 120 minutos desde que abres este documento. Registra en DECISIONES.md la hora de inicio, la hora en que terminaste la Parte 1 y la hora de fin.
- Lee todo el enunciado antes de empezar. Las tres partes son obligatorias.
- Tiempo sugerido: Parte 1 30 min · Parte 2 25 min · Parte 3 20 min · DECISIONES.md 12 min.
- Si el tiempo no alcanza, trabaja en este orden: Parte 1, Parte 2, Parte 3. Entrega lo que tengas y explica en DECISIONES.md qué faltó y cómo lo resolverías.
- No se espera: back-end real; diseño visual propio de alta fidelidad; despliegue en la nube; integración con proveedores reales de autenticación; más endpoints, pantallas o entidades de los indicados.
- Si algo es ambiguo, no preguntes: decide, documenta el supuesto en DECISIONES.md y sigue.
- Se valora la solución más adecuada para el contexto descrito: rendimiento, seguridad, mantenibilidad y buenas prácticas. Que funcione no basta.

## 2. Contexto de negocio

El Banco Andino de Fomento (BAF), banco ficticio colombiano, reemplaza el cliente web de BAF Empresas, su portal empresarial, donde los tesoreros de pymes consultan movimientos y transfieren a terceros. El portal anterior se volvía inutilizable con cuentas de alto volumen y su piloto de transferencias dejó un reclamo abierto.

Back-end publicó el contrato de la API, pero aún no hay ambiente: el cliente se construye contra una API simulada. Los tesoreros trabajan en equipos de oficina con 4 GB de RAM; varios navegan solo con teclado o con lector de pantalla. El segundo factor de autenticación es el código de la aplicación Token Andino.

## 3. Objetivo

Construir el nuevo cliente web de BAF Empresas con dos pantallas, Consulta de movimientos y Transferencia a tercero, con pruebas, el incidente del piloto analizado y documentación para que el equipo lo extienda.

## 4. Datos iniciales y glosario

Estos son los únicos insumos de la prueba. No necesitas buscar información externa.

### 4.1 Datos de ejemplo

Cuenta de la consulta: 0457-332190-88, cuenta de compensación de Distribuidora Cafetal S.A.S. (NIT 901555123-4). En octubre de 2026 registró 50.000 movimientos.

La API simulada genera esos movimientos con una semilla fija y esta regla: id secuencial de MOV-000001 a MOV-050000; fechaTransaccion repartida entre el 1 y el 31 de octubre de 2026; fechaContable igual a fechaTransaccion, salvo los de sábado y domingo, que toman la del lunes siguiente; 46.000 movimientos en COP (montos entre 1000.00 y 80000000.00) y 4.000 en USD (montos entre 50.00 y 120000.00); 70 % débitos; descripciones: Recaudo PSE, Pago proveedor, Pago nómina, Comisión transferencia, GMF 4x1000, Transferencia recibida, Abono exportación y Pago proveedor exterior (estas dos solo en USD).

Ejemplo de movimientos tal como los devuelve la API:

```json
[
  {
    "id": "MOV-031204",
    "fechaContable": "2026-10-19",
    "fechaTransaccion": "2026-10-18",
    "descripcion": "Recaudo PSE",
    "referencia": "PSE-88213004",
    "naturaleza": "C",
    "monto": "1850000.00",
    "moneda": "COP"
  },
  {
    "id": "MOV-031205",
    "fechaContable": "2026-10-19",
    "fechaTransaccion": "2026-10-19",
    "descripcion": "Abono exportación",
    "referencia": "SWF-20261019-0071",
    "naturaleza": "C",
    "monto": "18420.50",
    "moneda": "USD"
  },
  {
    "id": "MOV-031206",
    "fechaContable": "2026-10-19",
    "fechaTransaccion": "2026-10-19",
    "descripcion": "Pago proveedor",
    "referencia": "TRF-20261019-001145",
    "naturaleza": "D",
    "monto": "27350000.00",
    "moneda": "COP"
  },
  {
    "id": "MOV-031207",
    "fechaContable": "2026-10-19",
    "fechaTransaccion": "2026-10-19",
    "descripcion": "Comisión transferencia",
    "referencia": "COM-001145",
    "naturaleza": "D",
    "monto": "8900.00",
    "moneda": "COP"
  },
  {
    "id": "MOV-031208",
    "fechaContable": "2026-10-19",
    "fechaTransaccion": "2026-10-19",
    "descripcion": "Pago proveedor exterior",
    "referencia": "SWF-20261019-0072",
    "naturaleza": "D",
    "monto": "4300.00",
    "moneda": "USD"
  },
  {
    "id": "MOV-031209",
    "fechaContable": "2026-10-19",
    "fechaTransaccion": "2026-10-19",
    "descripcion": "GMF 4x1000",
    "referencia": "GMF-001145",
    "naturaleza": "D",
    "monto": "109400.00",
    "moneda": "COP"
  }
]
```

Registro del piloto de transferencias del 15 de octubre de 2026 (hora de Colombia), consolidado por soporte para el reclamo INC-4471:

```text
01 10:12:40.020 | navegador | sesión S-5521, usuario TES-0192 abre Transferencia a tercero
02 10:12:40.310 | navegador | POST /api/v1/sesion/renovar → 204, X-Sesion-Expira-En=300
03 10:12:41.002 | navegador | métrica LCP=1,9 s pantalla=transferencia
04 10:13:05.447 | navegador | formulario válido: cuenta destino confirmada, monto=12500000.00 COP
05 10:13:31.120 | navegador | el usuario pulsa Confirmar en el resumen
06 10:13:31.122 | navegador | botón Confirmar deshabilitado mientras hay un envío en curso
07 10:13:31.125 | navegador | http-cliente genera Idempotency-Key=7c1e4a90-0d2b-4f61-9a55-1b8e33f0c2a1
08 10:13:31.140 | navegador | POST /api/v1/transferencias Idempotency-Key=7c1e4a90… destino=XXXXX231540 monto=12500000.00
09 10:13:31.188 | gateway   | req=G-88120 POST /transferencias reenviada a core, timeout=15000 ms
10 10:13:31.640 | core      | req=G-88120 clave 7c1e4a90… sin registro previo, inicia la operación
11 10:13:32.015 | core      | req=G-88120 OTP válido para TES-0192
12 10:13:33.902 | navegador | el usuario pulsa Confirmar (botón deshabilitado, evento ignorado)
13 10:13:40.300 | core      | req=G-88120 consulta de listas restrictivas del beneficiario en curso (servicio externo)
14 10:13:44.118 | navegador | pestaña 2: GET /api/v1/cuentas/0457-332190-88/movimientos → 200 en 640 ms
15 10:13:46.190 | gateway   | req=G-88120 sin respuesta de core en 15000 ms → 504 al cliente
16 10:13:46.214 | navegador | POST /api/v1/transferencias → 504 en 15074 ms
17 10:13:46.215 | navegador | http-cliente: 504 reintentable, reintento 1 de 2 en 800 ms
18 10:13:46.216 | navegador | http-cliente genera Idempotency-Key=b42d9f17-6c3e-4e0a-8f2b-77a1c5d90e64
19 10:13:47.020 | navegador | POST /api/v1/transferencias Idempotency-Key=b42d9f17… destino=XXXXX231540 monto=12500000.00
20 10:13:47.061 | gateway   | req=G-88131 POST /transferencias reenviada a core, timeout=15000 ms
21 10:13:47.402 | core      | req=G-88131 clave b42d9f17… sin registro previo, inicia la operación
22 10:13:47.690 | core      | req=G-88131 OTP válido para TES-0192
23 10:13:48.511 | core      | req=G-88120 listas restrictivas sin coincidencias
24 10:13:48.977 | core      | req=G-88120 débito aplicado TRF-20261015-000812 monto=12500000.00 COP
25 10:13:49.003 | core      | req=G-88120 respuesta descartada: el gateway cerró la conexión
26 10:13:50.240 | core      | req=G-88131 listas restrictivas sin coincidencias (resultado en caché)
27 10:13:50.612 | core      | req=G-88131 débito aplicado TRF-20261015-000813 monto=12500000.00 COP
28 10:13:50.660 | gateway   | req=G-88131 201 al cliente en 3599 ms
29 10:13:50.701 | navegador | POST /api/v1/transferencias → 201 idTransferencia=TRF-20261015-000813
30 10:13:50.705 | navegador | muestra el comprobante TRF-20261015-000813
31 10:13:51.010 | navegador | métrica INP=96 ms pantalla=transferencia
32 10:14:20.333 | navegador | POST /api/v1/sesion/renovar → 204, X-Sesion-Expira-En=300
33 10:15:02.870 | navegador | el usuario abre Consulta de movimientos
34 10:15:03.912 | navegador | GET /api/v1/cuentas/0457-332190-88/movimientos?desde=2026-10-15&hasta=2026-10-15&limite=50 → 200 en 1032 ms
35 10:15:03.950 | navegador | la lista renderizó 50 filas en 41 ms
36 10:16:40.115 | soporte   | ticket INC-4471: tesorería reporta dos débitos de 12.500.000 COP al mismo beneficiario
37 10:21:12.400 | core      | conciliación: TRF-20261015-000812 y TRF-20261015-000813 con igual origen, destino y monto, claves distintas
38 10:21:12.401 | core      | regla de duplicados por clave de idempotencia: sin hallazgos
39 10:22:05.700 | gateway   | configuración vigente: timeout hacia core 15000 ms, sin reintentos propios
40 10:22:05.701 | navegador | configuración http-cliente piloto v0.9.3: 2 reintentos ante 502, 503, 504 y error de red, para todos los métodos
```

### 4.2 Contrato de API o sistema bajo prueba

Base: /api/v1. La sesión viaja solo en una cookie HttpOnly, Secure, SameSite=Strict que emite la API; el cliente no recibe ni maneja tokens. Toda respuesta incluye la cabecera X-Sesion-Expira-En (segundos que faltan para que la sesión venza). Las peticiones POST exigen la cabecera X-CSRF-Token con el valor de la cookie legible csrf. Límite: 60 peticiones por minuto por sesión; al superarlo responde 429 con Retry-After. Los montos viajan como texto decimal con dos decimales. Errores: {"codigo": "...", "mensaje": "..."}.

1. GET /cuentas/{numeroCuenta}/movimientos
   Parámetros: desde y hasta (AAAA-MM-DD, obligatorios, rango máximo 31 días), texto (opcional, mínimo 3 caracteres, busca en descripción y referencia), cursor (opcional), limite (1 a 200, por defecto 50).
   200:
```json
{
  "movimientos": [
    "… elementos como los de 4.1 …"
  ],
  "siguienteCursor": "eyJwIjoiTU9WLTAzMTIwOSJ9",
  "resumen": [
    {
      "moneda": "COP",
      "cantidad": 46000,
      "totalDebitos": "1291500233400.00",
      "totalCreditos": "553820110750.00"
    },
    {
      "moneda": "USD",
      "cantidad": 4000,
      "totalDebitos": "168230110.25",
      "totalCreditos": "72110490.75"
    }
  ]
}
```
   resumen se calcula sobre todos los movimientos que cumplen los filtros, no solo sobre la página. siguienteCursor es null en la última página. Errores: 400, 401 (sesión vencida), 429.

2. POST /transferencias
   Cabecera Idempotency-Key (UUID, obligatoria). Cuerpo:
```json
{
  "cuentaOrigen": "0457-332190-88",
  "cuentaDestino": "77810023154",
  "tipoDocumentoBeneficiario": "NIT",
  "numeroDocumentoBeneficiario": "900123456",
  "nombreBeneficiario": "Empaques del Eje S.A.S.",
  "monto": "12500000.00",
  "moneda": "COP",
  "concepto": "Factura FE-2290",
  "otp": "482913"
}
```
   201: {"idTransferencia": "TRF-…", "estado": "APLICADA" | "EN_PROCESO", "fechaHora": "…"}. Si llega de nuevo la misma Idempotency-Key con el mismo cuerpo, responde 200 con el resultado original; con otro cuerpo, 409. 422 con codigo OTP_INVALIDO, FONDOS_INSUFICIENTES, LIMITE_EXCEDIDO o CUENTA_DESTINO_INVALIDA. 401 si la sesión venció. El gateway responde 504 si el core no contesta en 15 segundos.

3. POST /sesion/renovar
   Sin cuerpo. 204 con la cookie renovada y X-Sesion-Expira-En=300. 401 si la sesión ya venció.

### 4.3 Glosario del dominio

- Movimiento: débito (naturaleza D) o crédito (naturaleza C) registrado en una cuenta. El monto siempre llega positivo; la naturaleza da el sentido.
- Fecha de transacción: cuándo ocurrió la operación. Fecha contable: el día hábil en que el banco la registra.
- Cuenta de compensación: cuenta autorizada para recibir y pagar operaciones de comercio exterior. En BAF un mismo número de cuenta maneja saldos en COP y en USD, y sus movimientos se consultan juntos.
- GMF 4x1000: gravamen a los movimientos financieros que el banco debita automáticamente.
- Beneficiario: titular de la cuenta destino de una transferencia, identificado con CC, CE o NIT.
- Token Andino: aplicación del banco que muestra un código de 6 dígitos vigente por 60 segundos. La versión de escritorio, la que usa la mayoría de los tesoreros, tiene un botón Copiar código y la versión móvil ofrece el código como sugerencia del teclado.
- Tesorero: usuario de la empresa con permiso para consultar y transferir.
- Límite transaccional: monto máximo que la empresa puede transferir, pactado con el banco.


## 5. Lo que debes resolver

### 5.1 Parte 1: Aplicación y flujo de datos (30 min)

Construir desde cero la aplicación cliente, simular la API a partir del contrato de 3 endpoints y la pantalla de consulta con sus estados de carga, vacío y error, con pruebas de componentes.

La pantalla Consulta de movimientos muestra, para la cuenta 0457-332190-88 y un rango de fechas, los movimientos con fecha, descripción, referencia, monto como débito o crédito y moneda, ordenados por fecha. Encima de la lista van los totales de débitos y de créditos del periodo filtrado y la cantidad de movimientos. La API simulada responde los tres endpoints de 4.2, genera los movimientos con la regla de 4.1 y permite forzar demoras y errores. En esta parte basta con la primera página de resultados; el volumen completo se resuelve en la Parte 3.

Entregables de esta parte: código de la aplicación, API simulada, pruebas de componentes, README.md.

### 5.2 Parte 2: Formulario seguro y accesible (25 min)

Construir el formulario descrito, con datos sensibles, validación, manejo de la sesión, accesibilidad WCAG 2.2 AA y funcionamiento en Google Chrome, Microsoft Edge y Mozilla Firefox.

La pantalla Transferencia a tercero tiene un único formulario: cuenta destino de 11 dígitos, que el tesorero escribe dos veces para confirmarla; tipo y número de documento del beneficiario; nombre; monto en pesos; concepto de hasta 80 caracteres, y código del Token Andino. Antes de enviar, revisa un resumen y confirma. La empresa tiene un límite transaccional de 50.000.000 COP. Si la sesión está por vencer, no debe perder lo escrito. Ante un error o falta de respuesta, la pantalla dice qué pasó con la transferencia y qué hacer.

Entregables de esta parte: código del formulario, pruebas del formulario.

### 5.3 Parte 3: Rendimiento, incidente y extensión (20 min)

Mostrar los 50000 registros descritos sin degradar la experiencia, controlar las búsquedas concurrentes, analizar el incidente descrito, registrar los riesgos técnicos y dejar una guía para que un desarrollador junior agregue una pantalla.

La consulta muestra los 50.000 movimientos de octubre y una búsqueda por texto que filtra mientras se escribe, siempre según el último texto. En INCIDENTE.md analiza el reclamo INC-4471 con el registro de 4.1: cronología, hipótesis descartadas con la evidencia que las descarta, causa raíz con las líneas que la prueban, corrección y prevención; indica si tu Parte 2 ya lo evita y, si no, corrígela. Si encuentras algo que no se resuelve en el cliente, di a quién lo escalas y por qué. En RIESGOS.md, riesgos técnicos con probabilidad, impacto y mitigación verificable. En GUIA-EXTENSION.md, la guía para que un desarrollador junior agregue sin ayuda una pantalla Detalle de movimiento (no la construyas).

Entregables de esta parte: INCIDENTE.md, RIESGOS.md, GUIA-EXTENSION.md.


## 6. Requisitos no funcionales y restricciones

- Stack: Angular, React o Vue, con TypeScript o JavaScript. La API se simula como prefieras; explica cómo y por qué.
- Navegadores: Chrome, Edge y Firefox, dos últimas versiones.
- Accesibilidad: WCAG 2.2 AA en ambas pantallas.
- Rendimiento con 4 GB de RAM: ninguna interacción de la consulta tarda más de 200 ms y la pestaña no supera 150 MB.
- Sesión: vence tras 5 minutos sin actividad; el tesorero puede extenderla antes.
- Datos de beneficiarios, montos y códigos del Token Andino: nunca en el almacenamiento del navegador ni sin enmascarar en consola o registros.
- Montos en formato colombiano con el código de la moneda.

## 7. Verificación y calidad

Tu entrega debe incluir pruebas automatizadas que se ejecuten con un solo comando documentado en el README, y al menos una verificación no funcional: una revisión automática de accesibilidad y una medición de rendimiento de la vista con más registros. Indica en DECISIONES.md qué probaste, qué no y por qué.

## 8. Registro de decisiones

DECISIONES.md es obligatorio y se evalúa tanto como la solución. Registra cada decisión que tomes, no solo las grandes: tecnología, arquitectura, patrones, diseño, datos, seguridad, rendimiento, pruebas y lo que decidiste no hacer. Para cada una explica qué alternativas consideraste y por qué elegiste la tuya en este contexto. En la sustentación tendrás que defender cada decisión registrada.

```markdown
# Registro de decisiones — DS-FE-20261119-oix3
Inicio: <hora> · Fin de la Parte 1: <hora> · Fin: <hora>

## Supuestos
| # | Supuesto | Por qué lo asumí | Qué cambiaría si es falso |
|---|---|---|---|

## Decisiones
### D-01 <Título corto>
- **Tema:** stack | arquitectura | patrón | diseño | datos | seguridad | rendimiento | pruebas | operación | proceso | otro
- **Contexto:** qué problema o restricción obliga a decidir.
- **Alternativas consideradas:** al menos dos, con pros y contras en este contexto.
- **Decisión:** qué elegí.
- **Por qué:** la razón determinante, con datos del enunciado si aplica.
- **Consecuencias y trade-offs:** qué gano, qué sacrifico, qué deuda acepto.
- **Dónde se ve:** archivo, componente, commit o artefacto.

(Una entrada por cada decisión: no solo las grandes. Incluye lo que decidiste no hacer.)

## Lo que dejé fuera y por qué

## Si tuviera más tiempo
```

## 9. Uso de IA

Puedes usar asistentes de IA durante la prueba. No necesitas entregar tus conversaciones con la IA.
Ten presente que la evaluación no termina con la entrega. En una sustentación de 30 minutos, sin asistencia de IA, tendrás que:
- explicar tu solución de memoria y recorrerla sin ayuda;
- defender cada decisión de DECISIONES.md y las alternativas que descartaste;
- adaptar tu solución en vivo a un cambio que se te planteará;
- responder por cualquier parte de lo que entregaste.

Lo que no puedas explicar o defender en la sustentación no cuenta como evidencia, aunque esté en la entrega. Usa la IA como apoyo, pero toma tú cada decisión y asegúrate de entender todo lo que entregas.

## 10. Criterio de completitud

Tu prueba está completa cuando se cumple todo lo siguiente:
- Parte 1: La pantalla de consulta funciona contra la API simulada en sus tres estados y las pruebas de componentes pasan con un solo comando.
- Parte 2: El formulario valida, protege los datos sensibles y la sesión, y pasa la revisión automática de accesibilidad.
- Parte 3: La vista maneja el volumen sin bloquear la interfaz, INCIDENTE.md tiene causa raíz con evidencia y GUIA-EXTENSION.md permite agregar una pantalla sin ayuda.
- DECISIONES.md registra cada decisión con sus alternativas y las tres horas.

Una parte incompleta se evalúa por lo que muestra; lo que no alcanzaste a hacer se explorará en la sustentación.

## 11. Entrega

Entrega un repositorio Git con commits pequeños y descriptivos (la historia de commits se revisa) y un README con los comandos para instalar, ejecutar y probar.

Archivos obligatorios:
- `README.md`
- `DECISIONES.md`
- `INCIDENTE.md`
- `RIESGOS.md`
- `GUIA-EXTENSION.md`
