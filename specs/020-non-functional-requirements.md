# 020 — Requisitos não funcionais

| ID | Categoria | Requisito | Verificação |
|---|---|---|---|
| RNF-01 | Corretude financeira | Dinheiro em decimal.js / `NUMERIC`; JSON serializa dinheiro como **string** com ponto decimal (`"508.40"`); exibição pt-BR `R$ 508,40`; arredondamento de exibição HALF_UP 2 casas. | Vitest literais; lint |
| RNF-02 | Tempo | Armazenamento UTC (`timestamptz`); exibição `America/Sao_Paulo`, `dd/MM/yyyy HH:mm`. | Testes de fuso |
| RNF-03 | Performance | JS inicial ≤ 170 KB gzip; gráficos lazy; LCP ≤ 2,5 s e INP ≤ 200 ms (4G lento, CPU 4×); CLS < 0,1. | Lighthouse CI, bundle analyzer |
| RNF-04 | Acessibilidade | WCAG 2.2 AA; foco visível; teclado completo; alvos ≥ 44 px; cor nunca é o único indicador; gráficos com tabela alternativa. | axe-core + revisão manual (NVDA/VoiceOver) |
| RNF-05 | Responsividade | 320/360/375/390/430/768/1024/1280/1440/1920 px sem overflow horizontal; bottom nav < 1024 px, sidebar ≥ 1024 px. | Playwright screenshots por viewport |
| RNF-06 | Disponibilidade de dados | Falha do provedor nunca derruba a UI; mostra último dado rotulado. | Fixtures de erro |
| RNF-07 | Idempotência | Jobs e webhooks reexecutáveis sem efeitos duplicados. | Testes de concorrência (2 workers) |
| RNF-08 | Segurança | Ver [080](080-security-privacy-and-threat-model.md). | Revisão + `pnpm audit` |
| RNF-09 | Observabilidade | Logs JSON (pino) com `correlationId`; sem segredos/PII; métricas de jobs em `job_runs`. | Revisão de logs |
| RNF-10 | Portabilidade dev | `pnpm dev` em Windows/macOS/Linux; Node 22 LTS (instalado v22.13.0), pnpm 9.12.0 fixado em `packageManager`; Docker para PostgreSQL. | Onboarding limpo documentado |
| RNF-11 | Cota de dados | Consumo do provedor ≤ 25% da cota gratuita mensal. | Métrica `provider_requests` |
| RNF-12 | Privacidade | Dados mínimos; exportação e exclusão; retenção de logs 30 dias; snapshots 24 meses. | Checklist LGPD |
| RNF-13 | Idioma | UI e documentação funcional em pt-BR; código e contratos em inglês. | Revisão |
