# Alcance de Helix

Qué cubre Helix, qué deja fuera a propósito y qué está aplazado, en un solo sitio. Sirve para que un agente
(o una persona) que no encuentra algo sepa si **no existe todavía**, **no entra en Helix** o **se hace con otra
pieza**, en vez de inventarlo. Cambiar lo que entra o sale es decisión de la dueña (CLAUDE.md › Governance).

La lista de componentes se genera desde `contracts/manifest.json` y `pnpm docs:scope` comprueba el resto en
cada commit: que cada hueco que citan las familias (`gaps` en `.ai/maps/archetypes/`) esté clasificado aquí y que
cada paquete del monorepo esté en Cubierto (si se publica) o en Aplazado (si es privado).

**Si lo que buscas no está en ninguna lista:** no lo inventes. Compónlo con componentes de Helix; si no se puede,
haz un componente local `[CUSTOM]` con su razón (`pnpm helix scaffold:custom <Name> --reason "…"`) y avisa de
que falta.

## Cubierto

### Componentes

<!-- helix:scope-covered:start -->
41 componentes, todos en `@helixds/react`.

| Familia | Componentes |
|---|---|
| Acciones y navegación (`actions-navigation`) | `Button`, `FAB`, `IconButton`, `NavItem`, `Tabs` |
| Escribir texto (`text-input`) | `DatePicker`, `DateRangePicker`, `Input`, `Textarea` |
| Elegir en un formulario (`form-selection`) | `Calendar`, `Checkbox`, `CheckboxGroup`, `Combobox`, `MultiSelect`, `RadioButton`, `RadioGroup`, `SegmentedControl`, `Select`, `Switch` |
| Mensajes y estado (`feedback-status`) | `Alert`, `Badge`, `Chip`, `ChipGroup`, `Spinner`, `Toast` |
| Mostrar datos y contenido (`data-display`) | `Accordion`, `Avatar`, `AvatarGroup`, `Card`, `Chart`, `Table` |
| Capas superpuestas (`overlays`) | `Menu`, `Modal`, `Popover`, `SidePanel`, `Tooltip` |
| Estructura de página (`layout`) | `AppShell`, `PageHeader`, `SideNav`, `TopBar` |
| Iconos y símbolos (`foundation`) | `Icon` |
<!-- helix:scope-covered:end -->

Para elegir entre ellos, el playbook de cada familia (`.ai/maps/archetypes/{familia}.md`) tiene el árbol de
decisión y el "no uses X, usa Y".

### Plataforma

| Qué | Alcance | Dónde se decide |
|---|---|---|
| Framework | React 19, TypeScript estricto: `@helixds/react` | CLAUDE.md › Stack |
| Destino | Web, sobre elementos HTML nativos y WAI-ARIA escrito a mano | ADR-001 › Native HTML |
| Tokens | `@helixds/tokens`: DTCG 2025.10 → variables CSS, `@theme` de Tailwind v4 y constantes TS | ADR-002 |
| Temas | Claro y oscuro (`tokens.dark.json` y el resolver) | ADR-002 › Token architecture |
| Iconos | Tabler Icons, siempre a través de `Icon` o de la prop `icon` de un componente | ADR-002 › Icons |
| Gráficos | Solo `Chart` (Apache ECharts por debajo): `line`, `bar`, `stacked-bar`, `donut`, `timeline` | ADR-001 › Charts |
| Accesibilidad | WCAG 2.2 AA en claro y oscuro, con teclado | ADR-006 |
| Figma | Cada componente de Core, con sus propiedades iguales a las props del código | ADR-004 |

### Herramientas para agentes y equipos

| Paquete | Para qué |
|---|---|
| `@helixds/mcp` | Contratos, búsqueda de tokens y validación de código para agentes (`npx @helixds/mcp`) |
| `@helixds/eslint-plugin` | Props canónicas, tokens semánticos y componentes de Helix en vez de controles nativos |
| `@helixds/storybook-addon-tokens` | La pestaña Tokens de cada componente en Storybook |
| `@helixds/proof` | Ver lo que construyeron los agentes en las evals, en un `proof.html` |

## Fuera de alcance

Helix no lo tiene ni lo va a tener. Cada fila dice qué usar en su lugar.

| Qué | Por qué | Qué usar |
|---|---|---|
| Otra librería de gráficos, o ECharts directamente | Un solo renderer con los tokens de Helix | `Chart` (ADR-001 › Charts) |
| Otro set de iconos, o un icono de Tabler como etiqueta suelta | Tamaño y trazo salen del `Icon` | `Icon` (ADR-002 › Icons) |
| Un control nativo (`button`, `input`, `select`, `textarea`) donde Helix tiene componente | Pierde estados, tokens y accesibilidad | El componente de Helix; si no hay, un `[CUSTOM]` (`helix/no-raw-control`) |
| `<div>` para maquetar | La estructura va en los componentes de layout | `AppShell`, `PageHeader`, `SideNav`, `TopBar` (ADR-001) |
| Más tamaños en los campos de formulario | `Input`, `Textarea`, `Select` y `MultiSelect` comparten un solo tamaño, `m` | `verify:field-sizes` (ADR-002) |
| Otros frameworks (Vue, Angular, Svelte) y plataformas nativas (iOS, Android) | Helix es web y React | Solo los tokens (`@helixds/tokens/helix.css`) sirven fuera de React |

## Aplazado

Se hará, o se decidirá si se hace, más adelante. Cada fila dice de qué depende.

| Qué | Estado hoy | De qué depende |
|---|---|---|
| `@helixds/wc` (Web Components con Lit) | Piloto privado de 4 componentes: `Icon`, `Badge`, `Button`, `Tooltip` | Revisar el piloto y decidir si crece (ADR-001 › Web Components, en Proposed) |
| Layout y Pages en Figma | Solo en código y Storybook | Decisión de la dueña (ADR-004 › "Layout and Pages are not built in Figma, for now") |
| Code Connect (Dev Mode muestra el import y las props reales) | No hay ningún `*.figma.ts` | Que la dueña pida tocar Figma (CLAUDE.md › Governance 4) |
| Un token para cada valor que hoy no lo tiene | Listados en Foundation › Missing Tokens | Que la dueña cree el token (ADR-002) |

## Huecos: los citan los contratos y Helix no los tiene

Nombres que aparecen en el `neverUseFor` de algún contrato. Clasificados por Marta el 25 de diciembre de 2026. `pnpm docs:scope` falla si una familia declara un
hueco que no está en esta tabla, o si una fila ya no es un hueco.

| Nombre | Decisión | Qué usar hoy | Citado por |
|---|---|---|---|
| `FileInput` | Aplazado | Un componente local `[CUSTOM]` | `Input`, `Textarea` |
| `List` | Aplazado | `Table` | `Card`, `AvatarGroup` |
| `Image` | Fuera de alcance | Un `<img>` con su `alt` | `Avatar`, `Icon` |
| `Logo` | Fuera de alcance | Un `<img>` o un SVG inline con su nombre accesible | `Avatar`, `Icon` |
| `Illustration` | Fuera de alcance | Un SVG inline o un `<img>`, con `alt=""` si es decorativa | `Icon` |
