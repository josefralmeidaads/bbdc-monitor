# ADR-0001 — React como baseline; Preact/compat somente com prova

- **Status:** Aceito (baseline React). Experimento Preact adiado para a Fase 5.
- **Data:** 09/11/2026

## Contexto
O frontend usa shadcn/ui + Radix (acessibilidade), Recharts (gráficos), TanStack Query e `vite-plugin-pwa`. Público: um usuário; dispositivos modernos. Preact/compat poderia reduzir o runtime em dezenas de KB, mas Radix e Recharts dependem de APIs do React (portals, `useSyncExternalStore`, refs, eventos sintéticos) cuja compatibilidade não é garantida.

## Opções
1. **React + Vite** — ecossistema-alvo das bibliotecas escolhidas; menor risco.
2. **Preact + preact/compat via alias** — bundle menor; risco de bugs sutis em foco/teclado (Radix) e em gráficos.
3. Ambos instalados — rejeitado (duplicação sem propósito).

## Decisão
React + Vite como baseline. O experimento com Preact só ocorre na Fase 5 (ticket S-07), em branch isolada, com estes **critérios de aprovação, todos obrigatórios**:
- 100% dos testes unitários, E2E e axe verdes, sem exceções novas.
- Navegação por teclado e leitor de tela manual equivalentes (Dialog, Select, Tooltip, Tabs).
- Recharts renderiza todos os gráficos sem regressão visual (screenshots).
- Ganho ≥ 25 KB gzip no JS inicial **e** melhora mensurável de LCP/INP em CPU 4× lenta.

## Consequências
- O orçamento de performance é atingido por lazy-loading de gráficos e code-splitting por rota, não pela troca de runtime.
- Se o experimento falhar, registrar o resultado neste ADR e encerrar.
