# 090 — Estratégia de testes e evidências E2E

## 1. Princípios (skill `tdd`)
- Testar comportamento em **seams públicos**, nunca internals. Valores esperados vêm de fonte independente (tabela DR-19, capturas, exemplos do briefing), nunca recalculados da mesma forma que o código.
- RED → GREEN por fatia vertical; refatoração na etapa de review (`code-review`).
- **Seams aprovados pelo investidor em 09/11/2026:**
  1. `packages/domain` — funções puras: `computePortfolio`, `classifyFreshness`, `evaluatePlan`, `buildDedupKey`. Pega erros de matemática e de regras; não pega integração.
  2. API HTTP via Fastify `inject` com PostgreSQL real (Docker) e `FakeProvider`. Pega contratos, transações, idempotência; não pega UI.
  3. Playwright contra o app completo com API mockada/fixtures. Pega fluxos, a11y e responsividade; não pega entrega real de push.

## 2. Ferramentas
Vitest (unit/integração), Fastify `inject`, Testcontainers ou Docker Compose de teste, Playwright + `@axe-core/playwright`, Lighthouse CI. Pact não será usado no MVP (sem separação de versionamento consumidor/provedor).

## 3. Casos TDD obrigatórios
**Financeiro:** 13,10 ⇒ 524,00 / 15,60 / 3,07%; 13,03 ⇒ 521,20 / 12,80 / 2,52%; 13,28 ⇒ 531,20 / 22,80 / 4,48% (captura XP); 12,71 ⇒ P&L zero; 11,50, 12,00, 12,40, 13,40, 14,00, 14,50, 18,00, 20,00 (DR-19); resultado do dia 13,28 × 13,03 ⇒ 10,00 / 1,92%; venda 10 × 142,00 ⇒ realizado 14,90; múltiplas posições futuras; custo zero ⇒ “—”.
**Frescor (ADR-0006):** feed de 15 min recebido agora ⇒ `ATRASADO`; quote sem timestamp ⇒ `INDISPONIVEL` + “NÃO INFORMADO”; relógio divergente (timestamp +2 min no futuro) ⇒ rejeitado; payload fora de ordem não substitui elegível; BBDC3F sem negócios recentes ⇒ `DESATUALIZADO`/`INDISPONIVEL` sem afetar BBDC3; mudança visual sem mudança de `marketTimestamp` não renova idade; dia sem pregão ⇒ `ULTIMO_FECHAMENTO`; 429 ⇒ fallback `DESATUALIZADO` + `Retry-After` respeitado; grade B3 com e sem DST dos EUA; Brasil sem horário de verão.
**Alertas:** default `MANTER`; < 12,40 por fechamento ⇒ `REVISAR_RISCO` uma vez por episódio; preliminar intradiário sem push; `AVALIAR_COMPRA` bloqueado com `DESATUALIZADO` ⇒ `DADOS_INSUFICIENTES`; histerese R$ 0,10; nova versão do plano não reescreve eventos antigos.
**Concorrência:** dois workers simultâneos ⇒ um snapshot e um evento (advisory lock + unique); retry do outbox não duplica push.
**Contratos:** schemas Zod × respostas reais; `Idempotency-Key` repetida; `If-Match` em `PUT /plan`.
**Autorização:** rotas protegidas sem sessão ⇒ 401; CSRF ausente ⇒ 403.

## 4. Fixtures (`packages/testing`)
`quote.normal`, `quote.delayed15m`, `quote.delayed30m`, `quote.marketClosed`, `quote.noTimestamp`, `quote.futureTimestamp`, `quote.outOfOrder`, `quote.fractionalNoTrades`, `provider.timeout`, `provider.http429`, `provider.unavailable`, `alert.duplicateEvent`, `migration.failure`, `push.http410`, `push.http429`, e `xp-screens-2026-11-09` (de [research/fixtures](research/fixtures/xp-screens-2026-11-09.json), sem dados pessoais).

## 5. E2E e captura de evidências
- Projetos Playwright: Desktop Chrome 1920×1080, 1280, 1024; iPhone SE (320/375), iPhone 15 (390/393), Pixel 7 (412), iPad (768).
- Fluxos: login, Visão geral, Entender motivo, Transparência, transação com confirmação, editar plano, silenciar alerta, offline, opt-in push (permissão concedida via contexto de teste), a11y (axe em cada tela).
- Captura: `trace: 'retain-on-failure'`, `video: 'retain-on-failure'`, screenshots por viewport, HAR **sanitizado** e log de requests (método, rota, status, duração, `content-type`, `x-correlation-id`).
- **Sanitização obrigatória** antes de salvar em `specs/evidence/e2e/`: remover `Authorization`, `Cookie`, `Set-Cookie`, `x-csrf-token`, chaves `p256dh`/`auth` de push, tokens e qualquer PII. Teste unitário do sanitizador.
- Codegen só para exploração; testes finais determinísticos e revisados.

## 6. Performance e a11y
Lighthouse CI com budgets do RNF-03; rede “Slow 4G” + CPU 4×; análise de bundle por PR. Revisão manual com NVDA (Windows) e VoiceOver (iOS).

## 7. Evidência por ticket (Definition of Done)
Comandos executados com saída, testes verdes, screenshots relevantes, trade-offs, resultado do `code-review`. **Nunca declarar teste executado sem saída real.**

Quando a alteração for relevante pelos critérios do [protocolo de revisão §4](../docs/agents/review-protocol.md#4-quando-auditar-proporcional-ao-risco) (regra financeira, livros, migrations, auth/CSP, segredos, provedores, contratos, bloco antes de push), inclua também o **relatório de auditoria** no [modelo](review/TEMPLATE.md). O relatório **reaproveita** as execuções acima (comando, exit code, contagem, commit, sha256 do log) e não exige repetir teste cujo escopo não mudou ([protocolo §9](../docs/agents/review-protocol.md#9-política-contra-ciclos-repetitivos), regra 6).
