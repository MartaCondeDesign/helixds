# Objetivos de Helix

Fijados por Marta (dueña del design system) el 22 de diciembre de 2026. Cada resultado va ligado a una métrica
que Helix ya mide, así que el avance se lee en `pnpm helix dashboard` y en la sección Metrics de Storybook, no
se estima. Cambiar un objetivo o una meta es decisión de la dueña (CLAUDE.md › Governance).

## Propósito

Que un agente de IA construya interfaces con Helix sin adivinar y que el resultado salga bien a la primera,
igual que si lo hiciera alguien del equipo.

## Resultados

| # | Resultado | Métrica | Punto de partida (22 dic 2026) | Meta |
|---|---|---|---|---|
| 1 | Los agentes usan Helix bien | Agent reliability (evals, `pnpm eval:report`) | Sin medir: 0 ejecuciones desde el último cambio que rompe | Primero, medir 5 tareas o más, 3 de ellas pantallas. Después, ≥ 90 % de respuestas que compilan y no inventan props |
| 2 | Figma refleja el código | Figma alignment (`pnpm verify:stable`) | 68 %: 9 componentes desactualizados, 3 sin hacer | 100 % de los componentes que están en Figma |
| 3 | Los componentes están listos | Componentes `stable` (`pnpm verify:stable`) | 29 de 41 (los otros 12 solo esperan a Figma) | 41 de 41, que llega con el resultado 2 |
| 4 | Construir es rápido | TTFW mediano (`pnpm eval:speed`) | 98 s en Figma, 88 s en código | Por debajo de 2 min |
| 5 | Nadie se queda fuera | Accesibilidad (`pnpm a11y`) | 100 % | Mantener el 100 % |

## Prioridades, en orden

1. **Medir la fiabilidad de los agentes.** Es la única señal del Health Score sin datos.
2. **Un proceso de deprecation**: el área que falta en la evaluación AI-Ready Roadmap
   ([ai-ready-roadmap-assessment.md](ai-ready-roadmap-assessment.md) › Deprecation).
3. **Poner al día en Figma los 9 componentes desactualizados.** Figma solo se toca cuando la dueña lo pide
   (CLAUDE.md › Governance 4).

## Para los agentes

Cuando ningún contrato, ADR o pattern decide una elección, elige la opción que sirve a estos resultados y di
cuál. Un objetivo nunca pasa por encima de un contrato ni de un ADR, y nunca deja que un agente elija un token
o una propiedad de Figma por su cuenta: eso sigue siendo decisión de la dueña.
