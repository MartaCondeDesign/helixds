# Principios de Helix

Aprobados por Marta (dueña del design system) el 25 de diciembre de 2026. Son siete principios, cada uno con lo
que se acepta a cambio y su excepción. No añaden reglas: resumen las que ya están en los ADR y en CLAUDE.md, y
enlazan a ellas. Sirven para decidir los casos que ninguna regla cubre. Cambiar un principio o su orden es
decisión de la dueña (CLAUDE.md › Governance).

## Los siete principios

### 1. El contrato manda

El contrato define qué es un componente, y gana a Figma y al código cuando no coinciden.

- **A cambio de:** todo cambio empieza por el contrato y pasa por la dueña, así que va más despacio.
- **Excepción:** ninguna.
- **Fuente:** CLAUDE.md › Governance 5 y 6, [ADR-001 › A new component starts with its contract](ADR/ADR-001-component-foundation.md).

### 2. HTML nativo primero

Cada componente usa el elemento HTML real y añade ARIA a mano solo donde el elemento no llega.

- **A cambio de:** no hay una librería de primitivas debajo, así que que el ARIA esté bien depende de Helix.
- **Excepción:** un componente sin equivalente nativo (Modal, Popover, Menu…) elige su primitiva y la explica en
  el `rationale` de su contrato antes de construirse.
- **Fuente:** [ADR-001 › Native HTML](ADR/ADR-001-component-foundation.md).

### 3. Solo tokens que existen, y los elige la dueña

Un valor sale siempre de un token que ya existe. Si falta, se compone con tokens existentes anidando
contenedores (6px = 4 + 2), nunca se inventa. Un token nuevo, o cuál usar, lo decide la dueña.

- **A cambio de:** algunos valores tardan o quedan algo rígidos.
- **Excepción:** min y max de ancho y alto, y las distancias de más de 128px, van como valor manual.
- **Fuente:** CLAUDE.md › Governance 1, [ADR-002 › Token policy](ADR/ADR-002-tokens-and-visual-foundations.md).

### 4. Nadie se queda fuera

Todo texto e icono pasa WCAG 2.2 AA en claro y en oscuro, y un componente no está terminado hasta que pasa todas
las comprobaciones de accesibilidad.

- **A cambio de:** hay menos colores posibles, y un componente no se termina hasta que pasa.
- **Excepción:** lo que está dentro de un componente disabled no cuenta para el contraste (WCAG 1.4.3).
- **Fuente:** CLAUDE.md › Governance 7, [ADR-006](ADR/ADR-006-accessibility.md).

### 5. Lo que no se comprueba no cuenta

El estado y las puntuaciones se calculan, nunca se escriben a mano, y las reglas se hacen cumplir con lint, hooks
y pre-commit.

- **A cambio de:** hay más herramientas y los commits son más lentos. La revisión de una persona se ve, pero no
  puntúa.
- **Excepción:** Figma es el único paso manual del estado.
- **Fuente:** CLAUDE.md › Governance 8, [ADR-005](ADR/ADR-005-status-and-quality.md).

### 6. Un nombre en todas partes

Las propiedades de Figma son las props de código, con el mismo nombre, el mismo vocabulario (`prop-map.md`) y el
mismo orden.

- **A cambio de:** Figma se adapta al código y no al revés.
- **Excepción:** `state` es la única propiedad que solo está en Figma.
- **Fuente:** [ADR-004](ADR/ADR-004-naming-and-figma.md).

### 7. Escrito para personas y agentes

Las decisiones son explícitas y legibles por máquina (contratos, `.ai/`, MCP), y lo que falta se señala en vez de
inventarse.

- **A cambio de:** hay que mantener al día los contratos, `.ai/` y los documentos generados.
- **Excepción:** los ADR viven solo en `docs/ADR/`, no en Storybook.
- **Fuente:** [ADR-003](ADR/ADR-003-ai-context.md), [goals.md](goals.md) › Para los agentes.

## Si dos principios chocan

Gana el primero de esta lista:

1. **Nadie se queda fuera** (4).
2. **El contrato manda** (1).
3. **Solo tokens que existen** (3).
4. El resto, en su orden: 2, 5, 6 y 7.

Ningún orden permite que un agente elija un token o una propiedad de Figma por su cuenta: si la salida pasa por
ahí, se pregunta a la dueña con las opciones y una recomendación.

## Para los agentes

Cuando ninguna regla decide una elección, aplica estos principios en este orden y di cuál has seguido. Si un
principio no basta, señala el hueco en vez de inventar una regla.
