---
name: ds-competencias-ias
description: Guía para escribir, revisar y documentar código (Angular + Java/Spring) cumpliendo las 9 competencias de evaluación del cargo Desarrollador de Software (IAS). Úsalo al implementar features, endpoints, componentes, pruebas, modelos de datos, seguridad, documentación o al revisar código de la prueba técnica.
---

# Desarrollador de Software (DS) – Competencias de evaluación

Stack de la prueba: **Angular (front-end)** + **Java / Spring Boot (back-end)**.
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
- **Back-end**: arquitectura por capas o **limpia/hexagonal** (`domain` → `application` → `infrastructure`/`adapters`); el dominio no depende de frameworks. Controladores delgados, lógica en servicios/casos de uso, puertos/adaptadores para persistencia y servicios externos. DTOs separados de entidades (MapStruct).
- Patrones cuando aporten valor (Strategy, Factory, Builder, Repository, Adapter, Observer); sin sobre-ingeniería. Justificar monolito modular vs. microservicios vs. orientada a eventos.
- **Estructuras de datos y complejidad**: colecciones adecuadas (`Map`/`Set` para búsquedas O(1)), evitar bucles anidados innecesarios, paginar en lugar de cargar todo. Indicar complejidad en lógica no trivial.
- **Concurrencia/asincronía**: código thread-safe, inmutabilidad, `@Transactional` bien delimitado, `CompletableFuture`/`@Async` con pools configurados; en Angular, **RxJS** (`switchMap`, `takeUntilDestroyed`, `async` pipe) sin fugas de suscripciones.
- **Memoria y rendimiento**: streams/paginación para grandes volúmenes, evitar N+1, caché con criterio; en front: `ChangeDetectionStrategy.OnPush`, `@for ... track`, lazy loading de rutas, `@defer`, bundle optimizado, rendimiento percibido (skeletons, estados de carga).
- **Front-end Angular**: componentes **standalone**, smart/presentational, servicios para acceso a datos, gestión de estado explícita (**Signals**, NgRx o servicios con `BehaviorSubject`), estructura por *features*, estrategia de renderizado (CSR/SSR) justificada; micro-frontends solo si el alcance lo exige.

## 2. Diagnóstico y resolución de problemas — CRÍTICA (18 %)

- Ante un fallo: **reproducir → aislar → formular hipótesis → verificar con evidencia → corregir → prueba de regresión**.
- Conclusiones basadas en evidencia: logs, stack traces, métricas, debugger, `EXPLAIN` de consultas, DevTools (Network/Performance).
- **Logging estructurado** (SLF4J + MDC con `traceId`), niveles correctos, sin datos sensibles. Manejo global de errores (`@RestControllerAdvice`; `ErrorHandler`/interceptor en Angular) con mensajes útiles.
- Documentar causa raíz y alternativas descartadas; elegir soluciones **sostenibles** (no parches) según restricciones (tiempo, compatibilidad, rendimiento).
- Observabilidad básica: Actuator (`/health`, `/metrics`).

## 3. Pruebas y calidad — CRÍTICA (15 %)

- **Pirámide de pruebas**: muchas unitarias, algunas de integración, pocas E2E.
- **Back-end**: JUnit 5 + Mockito/AssertJ; `@WebMvcTest`/`@DataJpaTest`/`@SpringBootTest`; **Testcontainers** para BD real; pruebas de contrato. Cobertura ≥ 80 % en lógica de negocio (JaCoCo). Casos: camino feliz, bordes, errores, concurrencia.
- **Front-end**: pruebas de **componentes** (Jest/Karma + Testing Library/TestBed), servicios con `HttpTestingController`, **accesibilidad** (axe-core / `jest-axe`), **visuales** (Storybook/Playwright snapshots) y **compatibilidad entre navegadores** (Playwright: Chromium, Firefox, Edge).
- E2E con Playwright o Cypress para flujos críticos.
- Pruebas determinísticas e independientes, nombres descriptivos (`should_<resultado>_when_<condición>`), patrón Arrange-Act-Assert.
- Criterios verificables: cada requisito con al menos una prueba que lo demuestre. CI ejecutando build + tests + lint + cobertura.

## 4. Construcción y mantenibilidad — IMPORTANTE (10 %)

- Código **legible, consistente y reutilizable**: nombres significativos, funciones cortas, DRY, sin valores mágicos, sin código muerto ni comentarios obvios.
- Estándares: Java (Google Java Style / Checkstyle, SpotBugs, Sonar); Angular (ESLint + Prettier, *Angular Style Guide*, TypeScript `strict: true`).
- **Control de versiones**: Git con ramas (`feature/*`, `fix/*`), commits atómicos, PRs pequeños, `.gitignore` correcto.
- **Interfaces accesibles WCAG 2.2 nivel AA**: HTML semántico, ARIA solo cuando haga falta, navegación por teclado y foco visible, contraste ≥ 4.5:1, etiquetas en formularios, errores asociados a campos, objetivos táctiles ≥ 24×24 px, textos alternativos, `lang`, respetar `prefers-reduced-motion`.
- **Responsive** (mobile-first, Grid/Flex, unidades relativas) y compatible con **Chrome, Edge y Firefox** (`browserslist` configurado, sin APIs no soportadas).
- **Fidelidad al sistema de diseño**: tokens/variables (color, tipografía, espaciado) y componentes compartidos; sin estilos ad-hoc.
- Configuración externalizada (`application.yml` por perfil, `environment.ts`); nada hardcodeado.

## 5. Seguridad de software — IMPORTANTE (10 %)

Seguridad por diseño (OWASP Top 10 / ASVS):

- **Validación de entradas** en servidor (Bean Validation `@Valid`) y cliente; listas blancas; nunca confiar en el front.
- **Inyección**: consultas parametrizadas / JPA; jamás concatenar SQL.
- **AuthN/AuthZ**: Spring Security, JWT/OAuth2/OIDC, mínimo privilegio, `@PreAuthorize`, verificar propiedad del recurso (evitar IDOR).
- **Secretos**: nunca en el repositorio; variables de entorno / vault. Contraseñas con BCrypt/Argon2. Datos sensibles cifrados y fuera de logs.
- **Back-end**: CORS restrictivo, CSRF según el modelo de sesión, cabeceras de seguridad, rate limiting, errores sin detalles internos, HTTPS.
- **Front-end**: prevenir **XSS** (no usar `innerHTML`/`bypassSecurityTrust*` sin sanitizar), **Content Security Policy**, **sesión y tokens** seguros (preferir cookies `HttpOnly; Secure; SameSite` a `localStorage`; expiración y refresh), interceptor de credenciales, guards en rutas (no como única barrera).
- **Dependencias**: `npm audit`, OWASP Dependency-Check / Dependabot; versiones fijas, eliminar no usadas, SRI para recursos de CDN.
- Despliegue: imágenes mínimas, usuario no root, sin credenciales en pipelines.

## 6. Integración y datos — IMPORTANTE (8 %)

- **Contratos de API primero**: OpenAPI/Swagger (springdoc), versionado (`/api/v1`), códigos HTTP correctos, errores uniformes (RFC 7807 `ProblemDetail`), paginación/filtro/orden estándar, idempotencia en operaciones críticas.
- **Modelado de datos**: normalización adecuada, PK/FK/UNIQUE/CHECK, **índices** justificados por consultas, tipos correctos.
- **Transacciones y atomicidad**: `@Transactional` con aislamiento apropiado; **concurrencia** con bloqueo optimista (`@Version`) o pesimista según el caso; manejo de errores y reintentos.
- **Migraciones** versionadas (Flyway/Liquibase); nunca `ddl-auto=update` en producción.
- Evitar N+1 (`JOIN FETCH`, `@EntityGraph`); proyecciones para lecturas.
- **Compatibilidad de versiones**: cambios aditivos, no romper consumidores, tolerar campos desconocidos.
- **Front-end**: capa de datos tipada (modelos generados desde OpenAPI), estado del cliente, **caché** y sincronización (invalidar/refrescar), almacenamiento local y **modo sin conexión** si aplica (Service Worker/IndexedDB), cancelar peticiones obsoletas (`switchMap`), control de peticiones concurrentes, reintentos con backoff, estados de carga/error/vacío.

## 7. Gestión de cambios y documentación técnica — IMPORTANTE (8 %)

- Cambios **trazables**: commits convencionales (`feat:`, `fix:`, `docs:`, `test:`, `refactor:`) vinculados a tarea/requisito; PRs con motivación, pruebas realizadas y riesgos.
- `README.md`: propósito, arquitectura, requisitos, cómo instalar/ejecutar/probar, variables de entorno, decisiones y limitaciones.
- **ADRs** breves (`docs/adr/NNN-titulo.md`) para decisiones relevantes.
- API documentada (Swagger UI) y diagramas (C4/secuencia/ER) en Mermaid.
- `CHANGELOG.md` y notas de despliegue/rollback. Javadoc/TSDoc solo en API pública o lógica no obvia.
- Otro desarrollador debe poder **entender, operar y evolucionar** el entregable sin ayuda.

## 8. Riesgo técnico — COMPLEMENTARIA (7 %)

- Incluir sección **"Riesgos y mitigaciones"** (README/ADR): identificar (probabilidad × impacto), evaluar y mitigar. Considerar deuda técnica, dependencias, rendimiento, seguridad, pérdida/inconsistencia de datos, compatibilidad, puntos únicos de falla.
- Reducir riesgo con feature flags, cambios incrementales, pruebas automatizadas, rollback, validaciones tempranas, *timeouts* y *circuit breakers* (Resilience4j) en integraciones.
- Declarar supuestos y límites de lo entregado.

## 9. Coordinación técnica y desarrollo de otros — COMPLEMENTARIA (6 %)

- Código y PRs **fáciles de revisar** (pequeños, con contexto); dar y recibir retroalimentación constructiva.
- Dejar guía de contribución, convenciones y plantillas (PR, issue) que faciliten el trabajo de otros.
- Dividir el trabajo en tareas claras con criterios de aceptación; compartir conocimiento (docs, ejemplos, decisiones explicadas).
- En la prueba: explicar en el README el razonamiento y cómo escalaría/repartiría el trabajo en equipo.

---

## Checklist de entrega (verificar antes de finalizar)

**Diseño**
- [ ] Capas/hexagonal claras; SOLID; DTOs separados de entidades
- [ ] Estructuras de datos y complejidad justificadas; sin N+1
- [ ] Angular: standalone, OnPush, lazy loading, estado explícito, sin fugas RxJS

**Diagnóstico**
- [ ] Manejo global de errores y logging estructurado sin datos sensibles
- [ ] Causa raíz documentada en bugs corregidos + prueba de regresión

**Pruebas**
- [ ] Unitarias + integración (Testcontainers) + componentes + E2E de flujos críticos
- [ ] Pruebas de accesibilidad y multi-navegador (Chrome, Edge, Firefox)
- [ ] CI ejecuta build, lint, tests y cobertura

**Construcción**
- [ ] Linter/formatter sin errores; nombres claros; sin duplicación ni valores mágicos
- [ ] WCAG 2.2 AA; responsive; tokens del sistema de diseño

**Seguridad**
- [ ] Validación server-side; consultas parametrizadas; authN/authZ correctos
- [ ] Sin secretos en repo; XSS/CSP/tokens/sesión tratados; dependencias auditadas

**Integración y datos**
- [ ] OpenAPI versionado; errores RFC 7807; migraciones Flyway/Liquibase
- [ ] Índices, transacciones y concurrencia (`@Version`) considerados
- [ ] Front: caché, estados carga/error, cancelación de peticiones, offline si aplica

**Cambios y documentación**
- [ ] Commits convencionales; README, ADRs, diagramas, CHANGELOG

**Riesgo y coordinación**
- [ ] Sección de riesgos/mitigaciones y supuestos
- [ ] PRs/código fáciles de revisar y de continuar por otros

## Formato de respuesta al usar este skill

Al implementar una tarea, entregar: (1) breve diseño y decisiones, (2) código con pruebas, (3) notas de seguridad y riesgos, (4) documentación actualizada, (5) checklist con lo cumplido y lo pendiente.
