# Helix frente a la guía AI-Ready Roadmap (Design Systems Surf)

Evaluación del 22 de diciembre de 2026. No cambia nada de Helix: cada carencia lleva una propuesta para que
Marta decida, y ninguna está aplicada.

## De dónde sale

La guía [AI-Ready Roadmap](https://designsystems.surf/products/ai-ready-roadmap) es un PDF gratuito de 80
páginas, de Design Systems Surf, que se descarga con un formulario. Ordena el ciclo de vida de un design system
en 20 áreas y cuatro fases. Cada área tiene la misma forma:

- **Focus**: cuatro o cinco aspectos, cada uno con su papel, la carencia típica y una pregunta.
- **Checkpoints**: qué tiene que cumplirse, y un listón de "Ready enough".
- **AI readiness**: qué debe saber la IA, dónde va a adivinar si no lo sabe, y un test con un prompt.

Esta primera versión se basa en la parte pública de la página: la lista de las 20 áreas, la tabla de Define,
las páginas de Foundations (focus, checkpoints y test de IA) y la de Tokens (focus). Para las otras 18 áreas
se usa el papel que la guía les da y la pregunta que se deduce de él. Cuando llegue el PDF, cada área se
revisará contra sus checkpoints reales (ver "Qué falta").

La idea central de la guía, en su página final ("Clarity over completeness"): la IA es fiable cuando las
decisiones son explícitas, están conectadas y al día, no cuando hay más documentación. La IA debe **aplicar**
las decisiones aprobadas, **preservar** reglas y límites y **señalar** lo que falta en vez de inventarlo.

## Resumen

Leyenda: ✅ listo · 🟡 parcial · ❌ falta.

| Fase | Área | Estado | En una frase |
|---|---|---|---|
| Define | Goals | 🟡 | El propósito está en el README; faltan resultados medibles y prioridades escritas. |
| Define | Principles | 🟡 | Las reglas están en los ADR, pero no hay una lista corta de principios con sus compromisos. |
| Define | Scope | 🟡 | Lo que no existe está repartido (gaps de archetypes, ADR-004, @helixds/wc privado). |
| Define | Architecture | ✅ | Paquetes, capas de tokens, jerarquía de componentes y grafo de dependencias. |
| Define | Ownership | ✅ | Gobernanza en CLAUDE.md, CODEOWNERS y hooks que piden el ok de Marta. |
| Create | Foundations | ✅ | ADR-002 y ADR-006 dan intención, reglas y límites; Pages las prueba en contexto real. |
| Create | Tokens | ✅ | Tres capas, DTCG 2025.10, resolver claro/oscuro, gramática de nombres validada. |
| Create | Components | ✅ | 41 contratos, todos con `neverUseFor` y `rationale`, estado calculado. |
| Create | Design–Code Alignment | 🟡 | Propiedades de Figma = props de código y diff; falta Code Connect. |
| Create | Documentation | ✅ | Storybook, AGENTS.md, llms.txt, MCP y `pnpm helix brief`. |
| Adopt | Release | 🟡 | Changesets y release.yml funcionan, pero el estado publicado no se lee bien. |
| Adopt | Communication | 🟡 | El changelog se genera solo, sin notas de migración para los cambios que rompen. |
| Adopt | Enablement | ✅ | `setup:ai` instala contexto y guardarraíles en Claude, Cursor, Codex y Gemini. |
| Adopt | Contribution | ✅ | CONTRIBUTING, plantillas de componente y token, `scaffold:custom`. |
| Adopt | Governance | ✅ | Las reglas se hacen cumplir con lint, hooks y pre-commit, no solo se escriben. |
| Evolve | Metrics | ✅ | Health Score con cinco señales, TTFW, evals y su historia en Storybook. |
| Evolve | Feedback | 🟡 | Se mide el uso dentro del repo; el de las apps que usan Helix no vuelve. |
| Evolve | Maintenance | ✅ | Verificadores en pre-commit, `drift` del manifest y la tarea mensual de errores. |
| Evolve | Deprecation | ❌ | Existe el estado `deprecated`, pero no hay proceso, sustituto ni plazo. |
| Evolve | Prioritization | 🟡 | Hay señales (missing tokens, errores, impacto), pero no un roadmap que las ordene. |

Resultado: 11 áreas listas, 8 parciales y 1 que falta. Helix está fuerte donde la guía pone el peso de la IA
(Create, Governance, Metrics) y flojo en lo que conecta Define con Evolve: objetivos medibles, alcance
explícito, retirada de piezas y priorización.

## Define: dirección y límites

La tabla de la guía dice qué contexto necesita la IA en cada paso de Define: propósito, resultados y
prioridades (Goals); intención, compromisos y excepciones (Principles); cobertura, exclusiones y trabajo
aplazado (Scope); capas, dependencias y fuentes (Architecture); dueños, derechos de decisión y escalado
(Ownership).

### Goals 🟡

- **Qué hay**: el README dice el propósito ("The design system an AI agent can use without guessing") y el
  Health Score mide cinco señales.
- **Carencia**: no hay un sitio que diga qué resultados busca Helix este trimestre ni en qué orden. Un agente
  sabe qué es Helix, pero no qué es prioritario.
- **Propuesta**: una sección "Objetivos" de pocas líneas (propósito, tres resultados medibles con la métrica
  de Metrics que los mide, y prioridades). Los objetivos los escribe Marta.

### Principles 🟡

- **Qué hay**: seis ADR con reglas y su contexto; principios sueltos como "el contrato gana a Figma", "HTML
  nativo primero", "solo tokens que existen" o "Two-audience principle" (ADR-003).
- **Carencia**: están mezclados con reglas de detalle. La guía pide la intención, el compromiso que se acepta
  y las excepciones de cada principio, para que la IA decida en casos que ninguna regla cubre.
- **Propuesta**: una lista de cinco a siete principios sacados de los ADR, cada uno con "a cambio de" y
  "excepción", enlazando a su ADR. No añade reglas nuevas.

### Scope 🟡

- **Qué hay**: `gaps` en cada archetype (componentes que los contratos citan y Helix no tiene), ADR-004
  ("Layout y Pages no se construyen en Figma, por ahora"), `@helixds/wc` privado, la Missing Tokens page.
- **Carencia**: la cobertura, las exclusiones y lo aplazado no están juntos. Un agente que no encuentra un
  componente no sabe si es "no existe todavía", "no entra en Helix" o "se compone con otros".
- **Propuesta**: un `scope` generado desde `contracts/manifest.json` y los `gaps` (como hace
  `docs:missing-tokens`), con tres listas: cubierto, fuera de alcance (con qué usar en su lugar) y aplazado.

### Architecture ✅

Paquetes del monorepo, capas primitive → semantic → component (ADR-002), jerarquía de componentes (ADR-001)
y `contracts/manifest.json` con `dependsOn`, `dependents` e impacto. `pnpm check:impact` dice a qué llega un
cambio.

### Ownership ✅

CLAUDE.md separa lo que decide Marta y lo que hace Claude; CODEOWNERS pide su revisión; el owner gate y el
hook de propiedades de Figma lo hacen cumplir. Único riesgo: todo pasa por una persona, sin camino de escalado
si no está. Es una decisión de Marta, no una carencia que arreglar.

## Create: decisiones e implementación

### Foundations ✅

La guía tiene aquí sus checkpoints públicos. Helix contra cada uno:

| Checkpoint | Helix |
|---|---|
| Relevant areas are covered | Color, espacio, radio, tamaños, elevación, motion, iconos y tipografía en ADR-002. |
| Foundation logic is explicit | Cada sección de ADR-002 tiene contexto, decisión y consecuencias. |
| Usage rules are explicit | Patterns (`.ai/maps/patterns/`), escalas de control y campo, reglas de grupo. |
| Relationships are coherent | Tokens semánticos sobre primitivos; `verify:spacing-split` y `verify:field-sizes`. |
| Constraints are built in | AA en claro y oscuro (ADR-006), límites de tokens con lint y owner gate. |
| Decisions are validated | Stories de Pages con pantallas reales y `a11y:flows` con teclado. |

"Ready enough" de la guía: los equipos toman decisiones comunes sin crear reglas locales. Helix lo cumple y
además lo mide (Missing Tokens, `scaffold:custom` con su razón).

**Test de AI readiness** de la guía, para correrlo cuando Marta quiera: *"Apply our foundations to [design
scenario]. Identify the relevant decisions, rules, and constraints. Flag missing guidance. Do not invent
values or rules."* Encaja con las evals `screen-*` que ya existen; se podría añadir como una eval más.

### Tokens ✅

| Focus | Pregunta de la guía | Helix |
|---|---|---|
| Layers | ¿Qué capas separan valores de roles? | primitive, semantic y component (ADR-002). |
| Naming | ¿Qué debe comunicar cada nombre? | Gramática `{role}[-interactive][-modifier][-state]` validada por schema. |
| References | ¿Qué tokens referencian fuentes compartidas? | Semánticos y de componente son alias; `component-token-exceptions.md` lista los que no. |
| Contexts | ¿Qué contextos cambian valores? | `tokens.dark.json` y el resolver 2025.10, sin un sistema paralelo. |
| Format | ¿Cómo viajan entre herramientas? | DTCG 2025.10 validado con el schema oficial; CSS, Tailwind y variables de Figma. |

Detalle menor: los 174 semánticos tienen `$description`, pero solo 4 de 567 tokens de componente la tienen.
Su uso sí está en el contrato de cada componente (`tokens`), así que la IA lo encuentra por ahí. Añadir
descripciones tocaría `tokens.json`, que es decisión de Marta; no lo propongo como prioridad.

### Components ✅

41 contratos, todos con `purpose`, `neverUseFor` y `rationale`; archetypes con árbol de decisión; estado
draft, beta o stable calculado por `verify:stable`. Los ejemplos de uso viven en las stories, no en el
contrato, y el MCP los sirve aparte.

### Design–Code Alignment 🟡

- **Qué hay**: propiedades de Figma = props de código (ADR-004), `figma-map`, `figma:diff` graduado,
  `figma:rehearse` y la conversión estándar en `contracts/figma-conversion.json`.
- **Carencia**: no hay Code Connect (ningún `*.figma.ts`). En Dev Mode, quien inspecciona un componente de
  Helix en Figma, o un agente que lee Figma por MCP, no ve el import y las props reales de `@helixds/react`,
  así que tiene que traducir.
- **Propuesta**: generar Code Connect desde `figma-map.json`, que ya tiene la tabla prop → propiedad. Toca
  Figma, así que solo si Marta lo pide (CLAUDE.md, regla 4).

### Documentation ✅

Storybook con la cabecera de cada story, `.doc.ts` por componente, AGENTS.md, llms.txt, el MCP
(`npx @helixds/mcp`) y `pnpm helix brief`. Lo que DS ARC diga sobre cómo la lee un agente va en su propio PR.

## Adopt: uso en los equipos

### Release 🟡

- **Qué hay**: changesets, `release.yml` con Trusted Publishing, seis paquetes en npm (0.2.1, publicado el 15
  de diciembre).
- **Carencia**: CHANGELOG.md muestra 0.2.1 como "unreleased" aunque ya está en npm, y no hay tags de git por
  versión. Un agente en una app no puede saber qué cambios trae la versión que tiene instalada.
- **Propuesta**: que la release cree el tag `vX.Y.Z` y cierre la sección del changelog con la fecha de
  publicación.

### Communication 🟡

- **Qué hay**: el changelog se genera de `git log` en cada commit y PR, con una etiqueta major, minor o patch
  por palabras clave (CLAUDE.md avisa de que es aproximada).
- **Carencia**: los cambios que rompen no traen cómo migrar. Ejemplo: "FAB: actions pasa a options" (#96). Un
  agente que actualiza una app ve el error de tipos, pero no la regla de sustitución.
- **Propuesta**: una nota de migración por cambio que rompe ("antes → ahora"), legible por agentes y servida
  por el MCP. Se une a Deprecation, abajo.

### Enablement ✅

`docs/getting-started.md`, AGENTS.md, la skill `use-helix` y `pnpm setup:ai`, que instala el contexto y los
hooks en Claude Code, Cursor, Codex y Gemini CLI, probado en apps desechables (`test:setup-ai`).

### Contribution ✅

CONTRIBUTING.md, plantillas de issue para componente, token y bug, plantilla de PR y
`helix scaffold:custom` para componentes locales con su razón.

### Governance ✅

Es el punto más fuerte frente a la guía: las reglas no solo están escritas, se hacen cumplir (lint en el
editor y en cada edición de Claude, owner gate, hook de contratos, pre-commit, estado calculado).

## Evolve: evidencia y mejora

### Metrics ✅

Health Score con readiness, Figma, evals, cumplimiento de reglas y gobernanza; TTFW y tiempos por proceso;
historia en Storybook › Metrics.

### Feedback 🟡

- **Qué hay**: `quality/session-errors` y `eval:traces` dentro del repo; issues en GitHub.
- **Carencia**: en las apps que usan Helix, los hooks guardan trazas en local (git-ignored) y no vuelven. No
  se sabe qué reglas rompen los equipos consumidores ni qué componentes echan en falta.
- **Propuesta**: un `pnpm helix feedback` en la app que resuma sus trazas (sin código, como hace
  `eval:traces`) y abra un issue con la plantilla, siempre con el ok de quien lo envía.

### Maintenance ✅

Más de veinte verificadores en pre-commit, `drift` del manifest, `docs:*` regenerados, y la tarea mensual
`eval:errors` que propone arreglos con un PR.

### Deprecation ❌

- **Qué hay**: el schema acepta el estado `deprecated`, puesto a mano (ADR-005). Ningún contrato lo usa.
- **Carencia**: no hay proceso. Las piezas se quitan directamente (Chip `xs`, "Remove the helix MCP server",
  FAB `actions`). La guía lo pone en Evolve porque un agente entrenado o con contexto viejo seguirá usando lo
  retirado si nada le dice qué lo sustituye.
- **Propuesta** (necesita el ok de Marta, toca el schema de contratos y un ADR):
  1. En el contrato, `deprecated: { since, replacement, removeIn, reason }`, también por prop y por valor.
  2. Una regla de `@helixds/eslint-plugin` que avise al usar algo retirado y diga el sustituto.
  3. El MCP devuelve el sustituto cuando un agente pide algo retirado.
  4. Una sección en ADR-005: cuánto dura un aviso antes de quitar la pieza.

### Prioritization 🟡

- **Qué hay**: muchas señales (Missing Tokens, errores de sesión con propuestas, `check:impact`, gaps del
  Health Score).
- **Carencia**: no hay un sitio donde se ordenen contra los objetivos. Es el hueco que cierra el ciclo de la
  guía: Evolve debería alimentar Define.
- **Propuesta**: cuando existan los objetivos, un roadmap corto que tome esas señales y las ordene. El MCP del
  estudio State of AI in Design Systems trae un prompt para crear ese roadmap; está en su propio hilo.

## Por dónde empezaría

1. **Deprecation** (la única área que falta): proceso, campo en el contrato y regla de lint.
2. **Notas de migración** para cambios que rompen, junto con lo anterior.
3. **Scope** generado desde el manifest: es barato y evita que un agente invente componentes.
4. **Goals y Principles**: unas pocas líneas que escribe Marta y que luego ordenan la priorización.
5. **Code Connect**, cuando Marta quiera tocar Figma.

## Qué falta

- El PDF completo: con él, cada área se revisa contra sus checkpoints y su test de IA reales, no contra su
  papel. Esta evaluación se actualizará en este mismo PR.
- Correr los tests de AI readiness de la guía sobre Helix (por ejemplo, el de Foundations) como evals.
