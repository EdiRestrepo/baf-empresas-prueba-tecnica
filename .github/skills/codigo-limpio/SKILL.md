---
name: codigo-limpio
description: Reglas de código limpio y mantenible para Angular/TypeScript (aplicables también a Java/Spring) al escribir o revisar código. Úsalo al implementar o refactorizar métodos, clases, servicios, componentes o pruebas, para limitar la longitud de métodos, evitar magic numbers, reducir parámetros y favorecer la reutilización.
---

# Código limpio – Reglas de escritura

Aplica estas reglas a todo código nuevo o modificado. Si una regla se incumple
por una razón válida, documéntala en un comentario breve.

## Límites duros (verificar antes de terminar)

| Regla | Límite | Cómo corregir |
|---|---|---|
| Líneas por método/función | **≤ 30** (sin contar líneas en blanco ni comentarios) | Extraer métodos privados con nombre que explique la intención |
| Parámetros por método | **≤ 4** | Agrupar en un objeto (record/DTO/Builder, interfaz en TS) |
| Magic numbers / strings | **0** | Constante nombrada, enum o configuración |
| Anidación (if/for) | **≤ 3 niveles** | Cláusulas guarda (early return), extraer métodos |
| Complejidad ciclomática | **≤ 10** | Strategy, polimorfismo, tablas/mapas de decisión |
| Líneas por clase | **≤ 300** | Separar responsabilidades (SRP) |

## 1. Métodos cortos (≤ 30 líneas)
- Un método hace **una sola cosa** y opera en un único nivel de abstracción.
- Si necesitas un comentario para explicar un bloque, extráelo a un método con ese nombre.
- Nombres con verbo que expresen intención: `calcularDescuento`, `validarEmail`.
- Evita flags booleanos como parámetro; crea dos métodos.

## 2. Constantes en lugar de magic numbers
- Todo literal con significado de negocio o técnico va a una constante:
  - Java: `private static final int MAX_INTENTOS_LOGIN = 3;`
  - TS: `export const MAX_ITEMS_POR_PAGINA = 20;`
- Excepciones aceptadas: `0`, `1`, `-1`, `""` en contextos obvios (índices, incrementos).
- Agrupa constantes relacionadas: clase `final` con constructor privado o `enum` en Java; `as const` u `enum` en TS.
- Valores que cambian por entorno (timeouts, URLs, límites) → `application.yml` / `environment.ts` (`@ConfigurationProperties`), no constantes.
- Strings repetidos (mensajes, claves, roles, rutas) también son constantes.

## 3. Máximo 4 parámetros
- Si necesitas más, crea un **objeto de parámetros**:
  - Java: `record CrearPedidoCommand(Long clienteId, List<Item> items, String moneda, String cupon)`.
  - TS: `interface CrearPedidoParams { ... }`.
- Para objetos con muchos opcionales, usa **Builder**.
- Muchos parámetros suelen indicar que el método hace demasiado: revisa SRP.

## 4. Reutilización y mantenibilidad
- **DRY**: si copias lógica una segunda vez, extrae (método, utilitario, servicio, pipe, directiva).
- **SRP / SOLID**: una clase, una razón de cambio; depender de abstracciones e inyectar dependencias.
- Preferir **composición sobre herencia**; Strategy/Factory en vez de cadenas de `if/else` o `switch` extensos.
- Funciones puras e inmutabilidad (`final`, `record`, `readonly`) siempre que sea posible.
- Sin código muerto, sin comentarios que repitan el código, sin `TODO` sin dueño.
- Nombres descriptivos y consistentes (sin abreviaturas crípticas); booleanos como `esActivo`, `tienePermiso`.
- Manejo de errores con excepciones específicas; nunca capturar y ocultar (`catch` vacío).
- Evita devolver/aceptar `null`: usa `Optional` (Java) o tipos estrictos/`undefined` explícito (TS).

## 5. Ejemplo de refactor

Antes:
```java
public double calcular(double base, int tipo, boolean vip, String pais, String cupon) {
    if (tipo == 1) { base = base * 0.9; }
    else if (tipo == 2) { base = base * 0.8; }
    if (vip) { base = base - 50; }
    return base;
}
```
Después:
```java
private static final double DESCUENTO_ESTANDAR = 0.10;
private static final double DESCUENTO_PREMIUM = 0.20;
private static final double BONO_VIP = 50.0;

public double calcular(PrecioRequest request) {
    double precio = request.base() * (1 - descuentoPorTipo(request.tipo()));
    return request.vip() ? precio - BONO_VIP : precio;
}

private double descuentoPorTipo(TipoCliente tipo) {
    return switch (tipo) {
        case ESTANDAR -> DESCUENTO_ESTANDAR;
        case PREMIUM -> DESCUENTO_PREMIUM;
    };
}
```

## Checklist final
- [ ] Ningún método supera 30 líneas.
- [ ] Ningún método tiene más de 4 parámetros.
- [ ] No quedan magic numbers ni strings repetidos.
- [ ] Anidación ≤ 3 y sin duplicación de lógica.
- [ ] Nombres claros; sin código muerto.
- [ ] Pruebas unitarias cubren los métodos extraídos.

## Herramientas de apoyo (opcional)
- Java: Checkstyle (`MethodLength max=30`, `ParameterNumber max=4`, `MagicNumber`), SonarQube/SonarLint.
- Angular/TS: ESLint:
  ```json
  "max-lines-per-function": ["error", { "max": 30, "skipBlankLines": true, "skipComments": true }],
  "max-params": ["error", 4],
  "no-magic-numbers": ["error", { "ignore": [0, 1, -1] }],
  "complexity": ["error", 10]
  ```
