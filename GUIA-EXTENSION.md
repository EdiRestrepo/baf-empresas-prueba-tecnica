# Guía de extensión — agregar la pantalla «Detalle de movimiento»

Para un desarrollador junior. Sigue los pasos en orden; cada uno dice **qué archivo tocar**, **qué copiar como modelo** y **cómo comprobarlo**. (La pantalla no está construida: esta guía es lo que se entrega.)

**Meta:** desde la lista de Consulta de movimientos, un enlace «Ver detalle» abre `/movimientos/MOV-031204` con todos los datos de ese movimiento, con estados de carga y error, accesible y con pruebas.

## 0. Antes de empezar
1. `npm install` y `npm start` (http://localhost:4200); `npm test -- --watch=false` debe estar en verde antes de tocar nada.
2. Lee el [README.md](./README.md) (arquitectura) y [DECISIONES.md](./DECISIONES.md) D-01 (API simulada), D-02 (montos), D-04 (estados de la vista).
3. Regla de oro de carpetas (`src/app/`):

| Carpeta | Qué va ahí | Qué NO |
|---|---|---|
| `core/` | modelos de la API, constantes, formato, sesión, interceptores | pantallas |
| `features/<pantalla>/` | página, servicio de datos y componentes de esa pantalla | importar de otra feature |
| `shared/` | pipes y componentes reutilizables (`monto`, `fecha`, `app-campo`) | lógica de una sola pantalla |
| `mock-api/` | simulación del servidor | importarla desde `features/` (solo se ve `HttpClient`) |

## 1. Contrato y API simulada
El contrato actual no trae «detalle». **Antes de codificar, confirma con Back-end** el endpoint `GET /api/v1/cuentas/{numeroCuenta}/movimientos/{id}` (200 con un `Movimiento`; 404 si no existe; 401 y 429 como los demás). Mientras llega, se simula:

1. En [movimientos.handler.ts](./src/app/mock-api/movimientos.handler.ts) agrega `manejarDetalle(id, todos)`: busca por `id` y devuelve `respuesta(200, movimiento)` o `errorApi(404, 'MOVIMIENTO_NO_ENCONTRADO', 'El movimiento no existe.')`. Cópiate de `manejarMovimientos` (usa `respuesta` y `errorApi` de `mock-api.types.ts`).
2. En [mock-api.ts](./src/app/mock-api/mock-api.ts), método `enrutar`, añade un patrón junto a `PATRON_MOVIMIENTOS`:
   `const PATRON_DETALLE = /^\/cuentas\/([\d-]+)\/movimientos\/(MOV-\d{6})$/;` y atiende `GET` con él. Valida que la cuenta sea `CUENTA_CONSULTA`, igual que el listado.
3. Prueba en [mock-api.spec.ts](./src/app/mock-api/mock-api.spec.ts): 200 con un id existente (`MOV-000001`) y 404 con `MOV-999999`.

## 2. Servicio de datos
Crea `src/app/features/detalle-movimiento/detalle-movimiento.service.ts` copiando [movimientos.service.ts](./src/app/features/movimientos/movimientos.service.ts):
```ts
@Injectable({ providedIn: 'root' })
export class DetalleMovimientoService {
  private readonly http = inject(HttpClient);
  obtener(id: string): Observable<Movimiento> {
    return this.http.get<Movimiento>(`${API_BASE}/cuentas/${CUENTA_CONSULTA}/movimientos/${id}`);
  }
}
```
- El modelo `Movimiento` ya existe en [api.models.ts](./src/app/core/api/api.models.ts): **no lo dupliques**.
- No agregues cookies, tokens ni cabeceras: los interceptores de `core/http/` ya envían credenciales y CSRF.

## 3. La página
Crea `detalle-movimiento-page.ts` (+ `.html`) como [movimientos-page.ts](./src/app/features/movimientos/movimientos-page.ts): componente `standalone`, `ChangeDetectionStrategy.OnPush`, estado con Signals.
1. El `id` viene de la ruta: `inject(ActivatedRoute).paramMap`.
2. Convierte a señal con `toSignal` y usa `switchMap` para pedir el detalle (cancela la petición anterior si el id cambia y no deja suscripciones abiertas).
3. Modela el estado como la unión `cargando | error | ok` (D-04); en error usa `describirError` de [errores.ts](./src/app/core/api/errores.ts) (un 404 debe decir «El movimiento no existe»; agrega ese caso a `describirError` con su prueba).
4. Plantilla: un `<h1>` («Detalle del movimiento MOV-…»), una lista `<dl>` con fecha de transacción, fecha contable, descripción, referencia, tipo y monto, y un enlace «Volver a la consulta» (`routerLink="/movimientos"`).
5. Formato: usa los pipes `monto` y `fecha` de `shared/`. **Nunca** conviertas el monto a `number`.
6. Accesibilidad: un solo `h1`; el estado de carga se anuncia con `role="status"`; el error con `role="alert"`; no uses `innerHTML`.

## 4. Ruta
En [app.routes.ts](./src/app/app.routes.ts) agrega, después de `movimientos`:
```ts
{
  path: 'movimientos/:id',
  title: 'Detalle de movimiento · BAF Empresas',
  loadComponent: () => import('./features/detalle-movimiento/detalle-movimiento-page').then((m) => m.DetalleMovimientoPage),
},
```
`loadComponent` mantiene la pantalla fuera del paquete inicial (carga diferida).

## 5. Enlace desde la lista (cuidado: la tabla es virtualizada)
En [movimientos-tabla.ts](./src/app/features/movimientos/movimientos-tabla.ts):
1. Añade una columna «Detalle» (`<th scope="col">`) y, en cada fila, `<a [routerLink]="['/movimientos', movimiento.id]">Ver detalle<span class="solo-lectores"> de {{ movimiento.id }}</span></a>`. Importa `RouterLink`.
2. Sube `colspan="6"` a `7` en las dos filas de relleno.
3. **Reglas por la virtualización:** la fila debe seguir midiendo ~44 px (no uses saltos de línea ni contenido alto) y el enlace debe tener un área táctil de al menos 24×24 px. Si cambias la altura, ajusta `ALTURA_FILA_PX` en [app.constants.ts](./src/app/core/config/app.constants.ts).
4. Ajusta los anchos de columna en `src/styles.css` (`table-layout: fixed`).

## 6. Pruebas (obligatorias)
Crea `detalle-movimiento-page.spec.ts` copiando el patrón de [movimientos-page.spec.ts](./src/app/features/movimientos/movimientos-page.spec.ts): sustituye el servicio con `{ provide: DetalleMovimientoService, useValue: { obtener } }` y cubre:
- cargando (`NEVER`), correcto (datos con formato `1.850.000,00 COP`), error 404 y error 500 con mensaje claro;
- que cambiar el `id` cancela la petición anterior;
- accesibilidad: `await verificarAccesibilidad(fixture.nativeElement)` de [src/testing/axe.ts](./src/testing/axe.ts).

Ejecuta `npm test -- --watch=false`: todo debe pasar, incluidas las pruebas de rendimiento de la tabla (siguen dentro de presupuesto).

## 7. Lista de verificación antes del commit
- [ ] No hay `console.log` ni datos de cuentas o montos en `localStorage`/`sessionStorage`.
- [ ] No importaste nada de `mock-api/` desde `features/`.
- [ ] Sin números mágicos: las constantes van en `app.constants.ts`.
- [ ] Probé con el teclado (Tab, Enter) y con el panel de simulación: error 500, 401 y demora.
- [ ] Documenté en [DECISIONES.md](./DECISIONES.md) lo que decidiste y las alternativas que descartaste, y actualicé el README si cambió algo.
- [ ] Commits pequeños con prefijo (`feat:`, `test:`, `docs:`), por ejemplo: `feat(mock-api): endpoint de detalle`, `feat(detalle): pagina`, `test(detalle): estados y accesibilidad`.

## Errores frecuentes
| Error | Por qué está mal | Qué hacer |
|---|---|---|
| Suscribirse en el componente y olvidar cancelar | Fuga de memoria y respuestas viejas pisando la nueva | `toSignal`, `switchMap`, `takeUntilDestroyed` |
| Usar `number` para el monto | Pierde precisión con valores grandes | Mantener texto y usar los pipes |
| Reintentar un `POST` o crear una clave nueva por intento | Provocó el doble débito de INC-4471 | Ver [INCIDENTE.md](./INCIDENTE.md) |
| Dibujar toda la lista con `@for` | Con 50.000 filas bloquea la interfaz | Mantener la ventana virtual de la tabla |
