---
name: ds-competencias-ias
description: Guía para escribir, revisar y documentar código Angular/TypeScript cumpliendo las 9 competencias de evaluación del cargo Desarrollador de Software (IAS). Úsalo al implementar pantallas, componentes, servicios, API simulada, pruebas, seguridad del cliente, accesibilidad, documentación o al revisar código de la prueba técnica front-end.
---

# Desarrollador de Software (DS) – Competencias de evaluación

Stack de la prueba: **solo Angular + TypeScript (front-end)**. No hay back-end real: la API se simula en el cliente (interceptor HTTP) a partir del contrato dado. No crear código Java/Spring.
Navegadores aprobados por IAS: **Google Chrome, Microsoft Edge, Mozilla Firefox**.

Pesos: Críticas 51 % (Diseño 18, Diagnóstico 18, Pruebas 15) · Importantes 36 % (Construcción 10, Seguridad 10, Integración 8, Cambios/Doc 8) · Complementarias 13 % (Riesgo 7, Coordinación 6).
Prioriza en este orden: Diseño → Diagnóstico → Pruebas → Construcción/Seguridad → Integración/Documentación → Riesgo/Coordinación.

## Flujo de trabajo obligatorio

1. **Entender y diseñar** antes de codificar: requisitos, restricciones, entidades, casos borde. Anotar decisiones (ADR corto).
2. **Evaluar riesgos** de la solución (técnicos, datos, seguridad, rendimiento).
3. **Implementar en incrementos pequeños** con pruebas (TDD cuando sea viable).
4. **Revisar contra el checklist** de abajo antes de dar por terminado.
5. **Documentar** (README, contratos de API, decisiones, cómo ejecutar/probar).
6. **Commits pequeños y trazables** (Conventional Commits).

---

## 1. Diseño de software — CRÍTICA (18 %)

- Aplicar **POO y SOLID**; clases cohesionadas, bajo acoplamiento, inyección de dependencias.
- **Capas en el cliente**: `core` (interceptores, sesión, servicios transversales) · `features/<pantalla>` (componentes, servicio de datos, modelos) · `shared` (componentes y utilidades reutilizables) · `mock-api` (API simulada aislada, que no se filtra a las features). La lógica de negocio va en servicios/funciones puras, no en las plantillas.
- Patrones solo cuando aporten valor (Adapter para la API, Strategy/Factory, Observer vía RxJS); sin sobre-ingeniería. Modelos tipados (`interface`) separados de los DTOs de la API cuando difieran; montos como `string` decimal (nunca flotantes para dinero).
- **Estructuras de datos y complejidad**: `Map`/`Set` para búsquedas O(1), evitar bucles anidados innecesarios, paginar o virtualizar en lugar de renderizar todo. Indicar complejidad en lógica no trivial.
- **Concurrencia/asincronía**: **RxJS** (`switchMap`, `debounceTime`, `takeUntilDestroyed`, `async` pipe) sin fugas de suscripciones; cancelar peticiones obsoletas; evitar condiciones de carrera (siempre prevalece el último texto buscado).
- **Memoria y rendimiento**: `ChangeDetectionStrategy.OnPush`, `@for ... track`, virtual scroll (CDK) para listas grandes, lazy loading de rutas, `@defer`, bundle optimizado, rendimiento percibido (skeletons, estados de carga). Respetar los presupuestos del enunciado (interacción ≤ 200 ms, pestaña ≤ 150 MB).
- **Angular**: componentes **standalone**, smart/presentational, servicios para acceso a datos, gestión de estado explícita (**Signals** por defecto; NgRx solo si se justifica), estructura por *features*, CSR; micro-frontends y SSR fuera de alcance.

## 2. Diagnóstico y resolución de problemas — CRÍTICA (18 %)

- Ante un fallo: **reproducir → aislar → formular hipótesis → verificar con evidencia → corregir → prueba de regresión**.
- Conclusiones basadas en evidencia: logs, stack traces, métricas, debugger, `EXPLAIN` de consultas, DevTools (Network/Performance).
- **Logging** con un servicio único (niveles correctos, sin datos sensibles: enmascarar cuentas, montos y OTP). Manejo global de errores (`ErrorHandler` + interceptor HTTP) con mensajes útiles para el usuario.
- Documentar causa raíz y alternativas descartadas; elegir soluciones **sostenibles** (no parches) según restricciones (tiempo, compatibilidad, rendimiento).
- Observabilidad básica en el cliente: métricas de rendimiento (LCP/INP, `performance.measure`) y correlación de peticiones.

## 3. Pruebas y calidad — CRÍTICA (15 %)

- **Pirámide de pruebas**: muchas unitarias, algunas de integración, pocas E2E.
- Pruebas de **componentes** (TestBed + Testing Library), servicios con `HttpTestingController`, funciones puras (validadores, formato de montos, generador de datos) con unitarias. Casos: camino feliz, bordes, errores, concurrencia.
- **Accesibilidad** automática (axe-core) y **compatibilidad entre navegadores** (Playwright: Chromium, Firefox, Edge) solo para lo imprescindible.
- Verificación no funcional de **rendimiento** de la vista con más registros (medición reproducible).
- E2E con Playwright solo para flujos críticos y si el tiempo alcanza. Cobertura razonable en lógica de negocio (≥ 80 %).
- Pruebas determinísticas e independientes, nombres descriptivos (`should_<resultado>_when_<condición>`), patrón Arrange-Act-Assert.
- Criterios verificables: cada requisito con al menos una prueba que lo demuestre. CI ejecutando build + tests + lint + cobertura.

## 4. Construcción y mantenibilidad — IMPORTANTE (10 %)

- Código **legible, consistente y reutilizable**: nombres significativos, funciones cortas, DRY, sin valores mágicos, sin código muerto ni comentarios obvios.
- Estándares: ESLint + Prettier, *Angular Style Guide*, TypeScript `strict: true`.
- **Control de versiones**: Git con ramas (`feature/*`, `fix/*`), commits atómicos, PRs pequeños, `.gitignore` correcto.
- **Interfaces accesibles WCAG 2.2 nivel AA**: HTML semántico, ARIA solo cuando haga falta, navegación por teclado y foco visible, contraste ≥ 4.5:1, etiquetas en formularios, errores asociados a campos, objetivos táctiles ≥ 24×24 px, textos alternativos, `lang`, respetar `prefers-reduced-motion`.
- **Responsive** (mobile-first, Grid/Flex, unidades relativas) y compatible con **Chrome, Edge y Firefox** (`browserslist` configurado, sin APIs no soportadas).
- **Fidelidad al sistema de diseño**: tokens/variables (color, tipografía, espaciado) y componentes compartidos; sin estilos ad-hoc.
- Configuración externalizada (`environment.ts`, constantes nombradas); nada hardcodeado.

## 5. Seguridad de software — IMPORTANTE (10 %)

Seguridad por diseño (OWASP Top 10 / ASVS):

- **Validación de entradas** en el cliente (listas blancas, formato, límites) como ayuda al usuario; el servidor sigue siendo la barrera real.
- **Secretos**: nunca en el repositorio. **Datos sensibles** (cuentas, beneficiarios, montos, OTP): nunca en `localStorage`/`sessionStorage`/IndexedDB; enmascarados en consola y logs; `autocomplete` adecuado en campos sensibles.
- **Sesión**: la cookie `HttpOnly; Secure; SameSite=Strict` la maneja la API; el cliente no toca tokens (`withCredentials`). Enviar `X-CSRF-Token` en POST (interceptor), manejar 401, avisar antes del vencimiento y permitir extender la sesión sin perder lo escrito.
- **Operaciones críticas**: `Idempotency-Key` generada una vez por intento y **reutilizada** en los reintentos; no reintentar POST automáticamente sin ella; evitar doble envío (deshabilitar botón + estado en vuelo).
- **XSS**: no usar `innerHTML`/`bypassSecurityTrust*` sin sanitizar; **Content Security Policy** configurada.
- Guards en rutas (no como única barrera) e interceptor de credenciales/errores.
- **Dependencias**: `npm audit`, OWASP Dependency-Check / Dependabot; versiones fijas, eliminar no usadas, SRI para recursos de CDN.
- Despliegue: imágenes mínimas, usuario no root, sin credenciales en pipelines.

## 6. Integración y datos — IMPORTANTE (8 %)

- **Contrato de API primero** (el del enunciado, `/api/v1`): la API simulada lo respeta exactamente (códigos HTTP, cabeceras, formato de errores `{codigo, mensaje}`, cursor, idempotencia, 429 con `Retry-After`).
- **Capa de datos tipada**: interfaces TypeScript del contrato, un servicio por recurso, mapeo explícito DTO → modelo, tolerar campos desconocidos.
- **Estado del cliente**: estados de carga/vacío/error explícitos, **caché** y sincronización cuando aporten valor, cancelar peticiones obsoletas (`switchMap`), control de peticiones concurrentes.
- **Resiliencia**: reintentos con backoff solo en operaciones seguras (GET); respetar `Retry-After`; mensajes claros ante 401/429/5xx/timeout.
- Modo sin conexión/Service Worker: fuera de alcance salvo que el enunciado lo pida.

## 7. Gestión de cambios y documentación técnica — IMPORTANTE (8 %)

- Cambios **trazables**: commits convencionales (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`) vinculados a tarea/requisito; PRs con motivación, pruebas realizadas y riesgos.
- `README.md`: propósito, arquitectura, requisitos, cómo instalar/ejecutar/probar, variables de entorno, decisiones y limitaciones.
- **ADRs** breves (`docs/adr/NNN-titulo.md`) para decisiones relevantes.
- Contrato de la API simulada documentado en el README y diagramas (secuencia/componentes) en Mermaid cuando ayuden.
- TSDoc solo en API pública o lógica no obvia.
- Otro desarrollador debe poder **entender, operar y evolucionar** el entregable sin ayuda.

## 8. Riesgo técnico — COMPLEMENTARIA (7 %)

- Incluir sección **"Riesgos y mitigaciones"** (README/ADR): identificar (probabilidad × impacto), evaluar y mitigar. Considerar deuda técnica, dependencias, rendimiento, seguridad, pérdida/inconsistencia de datos, compatibilidad, puntos únicos de falla.
- Reducir riesgo con cambios incrementales, pruebas automatizadas, validaciones tempranas, *timeouts*, idempotencia y mitigaciones **verificables** (cada una con una prueba o medición).
- Declarar supuestos y límites de lo entregado.

## 9. Coordinación técnica y desarrollo de otros — COMPLEMENTARIA (6 %)

- Código y PRs **fáciles de revisar** (pequeños, con contexto); dar y recibir retroalimentación constructiva.
- Dejar guía de contribución, convenciones y plantillas (PR, issue) que faciliten el trabajo de otros.
- Dividir el trabajo en tareas claras con criterios de aceptación; compartir conocimiento (docs, ejemplos, decisiones explicadas).
- En la prueba: explicar en el README el razonamiento y cómo escalaría/repartiría el trabajo en equipo.

---

## Checklist de entrega (verificar antes de finalizar)

**Diseño**
- [ ] Estructura `core` / `features` / `shared` / `mock-api`; SOLID; modelos tipados; lógica fuera de las plantillas
- [ ] Estructuras de datos y complejidad justificadas; listas grandes virtualizadas
- [ ] Angular: standalone, OnPush, lazy loading, estado explícito (Signals), sin fugas RxJS

**Diagnóstico**
- [ ] Manejo global de errores y logging sin datos sensibles
- [ ] Causa raíz documentada en bugs corregidos + prueba de regresión

**Pruebas**
- [ ] Unitarias (funciones puras, servicios) + componentes; un solo comando documentado
- [ ] Revisión automática de accesibilidad (axe) y medición de rendimiento de la vista con más registros
- [ ] Compatibilidad Chrome, Edge y Firefox verificada o declarada como no probada

**Construcción**
- [ ] Linter/formatter sin errores; nombres claros; sin duplicación ni valores mágicos
- [ ] WCAG 2.2 AA; responsive; tokens del sistema de diseño

**Seguridad**
- [ ] Validación de entradas en el cliente; sin datos sensibles en storage ni en consola
- [ ] Sin secretos en repo; XSS/CSP/CSRF/sesión tratados; Idempotency-Key correcta; dependencias auditadas (`npm audit`)

**Integración y datos**
- [ ] API simulada fiel al contrato (códigos, cabeceras, errores, cursor, idempotencia)
- [ ] Capa de datos tipada; estados carga/vacío/error; cancelación de peticiones obsoletas
- [ ] Reintentos solo en operaciones seguras

**Cambios y documentación**
- [ ] Commits convencionales y pequeños; README, DECISIONES, INCIDENTE, RIESGOS y GUIA-EXTENSION al día

**Riesgo y coordinación**
- [ ] Sección de riesgos/mitigaciones y supuestos
- [ ] PRs/código fáciles de revisar y de continuar por otros

## Formato de respuesta al usar este skill

Al implementar una tarea, entregar: (1) breve diseño y decisiones, (2) código con pruebas, (3) notas de seguridad y riesgos, (4) documentación actualizada, (5) checklist con lo cumplido y lo pendiente.
