# axe MCP Server (Deque) en Helix: prueba

Fecha: 22 de diciembre de 2026. Nada de Helix cambia con esta prueba: solo este informe y el script que la repite.

## Qué es

[axe MCP Server](https://www.deque.com/axe/mcp-server/) deja que un agente (Claude Code, Cursor, Copilot) analice la
accesibilidad de una página ya renderizada, en un navegador real, también en `localhost`.

| Herramienta | Qué hace | Plan |
|---|---|---|
| `analyze` | Abre una URL y pasa las reglas de axe-core | **Gratis** (escaneos ilimitados, reglas estándar) |
| `analyze` con `igtTools` | Tests guiados (IGT) | De pago |
| Reglas avanzadas | Reglas propietarias de Deque, más allá de axe-core | De pago |
| `remediate` | Propone el arreglo en el código | De pago |

Fuentes: [anuncio del plan gratuito](https://www.deque.com/blog/axe-mcp-server-now-has-a-free-plan/),
[documentación](https://docs.deque.com/devtools-server/4.0.0/en/axe-mcp-server),
[plugin de Claude Code](https://docs.deque.com/devtools-server/4.0.0/en/claude-code-plugin).

El plan gratuito pide una cuenta en [axe.deque.com](https://axe.deque.com) y una API key (o OAuth). El comando
`/axe-accessibility:mcp-audit` del plugin (analizar, arreglar, volver a analizar) usa `remediate`, así que es de pago.

## Lo que Helix ya tiene

`pnpm a11y` ya ejecuta **el mismo motor** (axe-core 4.13) en cada story de `Components/` y `Layout/`, en claro y
oscuro, con las etiquetas WCAG 2.2 AA, y le suma lo que axe no mira: teclado, retorno del foco, foco visible,
tamaño de objetivo, reflow, lector de pantalla y revisión humana (ADR-006). `pnpm a11y:flows` añade los flujos
de formulario con teclado.

Por eso, el `analyze` gratuito aporta a Helix lo mismo que axe-core, salvo dos cosas: un agente puede lanzarlo a
demanda sobre **cualquier URL** (una app que use Helix, una página de producto), y Deque mantiene la
configuración del motor.

## La prueba

Sin cuenta de Deque no se puede llamar a `analyze`. Como el plan gratuito usa las reglas de axe-core, el script
[`scan.cjs`](scan.cjs) hace lo mismo que haría: abre **las 291 stories** del Storybook construido y pasa axe-core
con **todas las reglas** (WCAG y buenas prácticas), y marca si `pnpm a11y:axe` vería cada fallo.

### Fallos WCAG que Helix no ve hoy (fuera de Components/ y Layout/)

| Story | Regla | WCAG | Qué pasa |
|---|---|---|---|
| Pages/Form (Form, Keyboard only, Failed submit) | `link-in-text-block` | 1.4.1 | Los enlaces "Terms" y "Privacy Policy" dentro del texto se distinguen solo por el color |
| Metrics/AI/Evals › Overview | `aria-allowed-attr` | 4.1.2 | `#helix-input-1` lleva un atributo ARIA que su rol no admite |
| Metrics/Accessibility › Table | `scrollable-region-focusable` | 2.1.1 | La tabla con scroll no se alcanza con el teclado |
| Metrics/Usage › Graph | `definition-list` | 1.3.1 | Un `<dl>` con hijos que no son `<dt>`/`<dd>` |
| Assets/Icons › Browse | `label` | 4.1.2 | El campo numérico de tamaño (`input[min="16"]`) no tiene etiqueta |
| Foundation/Theme › Color | `color-contrast` | 1.4.3 | Dos textos de la tabla de colores no llegan a AA |

### Lo que coincide con Helix

En `Components/` y `Layout/` solo salen tres fallos de contraste, todos en stories **Disabled** (CheckboxGroup,
Input, RadioGroup). Helix ya los descarta a propósito: WCAG 1.4.3 exime el texto de un componente inactivo
(ADR-006). Es decir, en los componentes el escaneo completo no encuentra nada nuevo.

### Reglas de buenas prácticas (no WCAG)

| Regla | Stories | Valor para Helix |
|---|---|---|
| `landmark-one-main` | 281 | Ruido: una story aislada no es una página, no tiene `<main>` |
| `page-has-heading-one` | 242 | Ruido, por lo mismo |
| `region` | 211 | Ruido, por lo mismo |
| `heading-order` | 8 (Foundation) | Útil: las páginas de Foundation saltan un nivel de encabezado (aparece un h3 sin h2 delante) |

Helix hace bien en no usar las buenas prácticas en las stories de componentes. Sí tendrían sentido en `Pages/`.

## Conclusión

1. **En los componentes, axe MCP gratuito no añade nada**: es el mismo motor que Helix ya pasa, en menos temas
   (Helix mira claro y oscuro) y sin las comprobaciones extra.
2. **Lo que sí destapa es el hueco de alcance**: `pnpm a11y` solo mira `Components/` y `Layout/`. Las páginas de
   ejemplo (`Pages/`), la documentación (`Foundation/`, `Metrics/`, `Assets/`) tienen 6 fallos WCAG reales.
3. **Donde puede servir el plan gratuito**: en las apps que consumen Helix (`pnpm setup:ai`), para que el agente
   compruebe la pantalla que acaba de construir sin montar Playwright. Esa es la parte que Helix no cubre.
4. **El plan de pago** (reglas avanzadas, IGT, `remediate`) es lo único que iría más allá de axe-core. Para
   valorarlo habría que pedir una prueba a Deque.

## Propuestas (sin aplicar, pendientes de Marta)

- **A.** Ampliar `pnpm a11y:axe` a `Pages/` (WCAG y, solo ahí, buenas prácticas como `region` y `heading-order`).
- **B.** Un escaneo axe de la documentación (`Foundation/`, `Metrics/`, `Assets/`) que avise sin bloquear.
- **C.** Arreglar los 6 fallos de la tabla de arriba. Los de contraste y enlaces dependen de tokens: se proponen
  antes de tocar nada (CLAUDE.md, regla 1).
- **D.** Añadir axe MCP como opción en `pnpm setup:ai` para las apps, si Marta lo quiere tras probarlo.

## Cómo probar el MCP de verdad

No se añade a `.mcp.json` del repo: sin API key el servidor no arranca y aparecería como fallido en todas las
sesiones. Cada persona lo instala para sí:

1. Crear una cuenta gratuita en [axe.deque.com](https://axe.deque.com) y una API key para "Axe MCP Server" en
   el portal de la cuenta.
2. En Claude Code: `/plugin install axe-accessibility` y luego `/axe-accessibility:mcp-setup claude-code`
   (elige npm o Docker, guarda la configuración y hace un escaneo de prueba).
3. Con la clave en el entorno (`export AXE_API_KEY=...`), arrancar Storybook (`pnpm --filter @helixds/storybook dev`)
   y pedir: "analiza http://localhost:6006/iframe.html?id=pages-form--form con axe".

La versión npm (`npx -y axe-mcp-server`) necesita Node 22.19 o superior y Chromium de Playwright; la de Docker
usa la imagen `dequesystems/axe-mcp-server`.

## Repetir el escaneo

```
pnpm --filter @helixds/storybook build
(cd apps/storybook/dist && python3 -m http.server 6011) &
node docs/tools/axe-mcp/scan.cjs http://localhost:6011 /tmp/axe-all-rules.json        # todas las stories
node docs/tools/axe-mcp/scan.cjs http://localhost:6011 /tmp/axe-pages.json Pages        # solo un grupo
```

Tarda unos 5 minutos para las 291 stories, solo en tema claro.
