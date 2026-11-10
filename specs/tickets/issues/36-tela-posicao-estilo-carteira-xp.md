# 36: Tela “Posição” no menu (cartão da carteira no estilo do app XP)

**What to build:** uma opção **Posição** no menu (barra lateral e barra inferior do celular) que abre uma tela igual à “Carteira” do app XP (print do investidor de 10/11/2026, 14:27). Ela não substitui nada: a tela do ativo continua com o gráfico e a tabela no PC e no celular. Serve para conferir a posição no celular de relance.

**Blocked by:** 35 (ordem do investidor: segurança → porta → cantos da tabela → 35 → 36)

**Status:** done (10/11/2026, sessão 8) · [evidências](../../evidence/36-tela-posicao/README.md)

- **Prioridade/estimativa:** P2 · 3 pts · **Épico:** [EPIC-02-portfolio](../EPIC-02-portfolio.md) · origem: adendo do investidor em 10/11/2026

**Layout pedido (de cima para baixo, como no print; o print com dados da conta não vai para o repositório):**
1. Cabeçalho: voltar + título da tela.
2. “Total em Bolsa de Valores” (com ícone de informação) e o valor grande da posição (ex.: R$ 530,80 = 40 × R$ 13,27).
3. ▲/▼ **Resultado total** em R$ e % (sobre R$ 508,40) e ▲/▼ **Resultado do dia** em R$ e % (`computeDayResult`, ticket 13), na cor de alta/baixa.
4. Divisor + “Valor aplicado” → R$ 508,40.
5. “Meus ativos (1)” + “Ordenar”.
6. Cartão do BBDC3: logo do emissor (Wikimedia Commons, nunca da XP), “BBDC3 / BRADESCO”; linhas Quantidade 40 · Preço médio R$ 12,71 · Preço atual · Posição · Resultado total (R$ e %); botões **“Detalhes”** (tela do ativo, tabela) e **“Ver no gráfico”** (tela do ativo, gráfico). Decisão do investidor: **sem “Negociar”**, porque o app nunca envia ordem (CLAUDE.md, ADR-0010).

**CA:**
- [x] Item “Posição” no menu do PC e do celular, rota `/posicao`. Decisão do investidor (seleção, 10/11): **Notícias vai para “Mais”** (barra: Início · Posição · Ativo · Plano · Mais).
- [x] Todos os números vêm do `GET /api/v1/portfolio` existente (mesma consulta de 2 s da Início; o resultado do dia entrou nele como `holdings[].day`, decisão do investidor): custo médio **R$ 12,71** (nunca R$ 12,65 da XP), dinheiro só pelo `@bbdc/domain`, web só formata texto.
- [x] Preço atual com fonte e idade (ADR-0006); sem preço elegível ⇒ “NÃO INFORMADO”/`DADOS_INSUFICIENTES`, nunca valor inventado; sem rótulo “ao vivo”.
- [x] Paleta XP com a marca JFA (tokens de `packages/ui`), temas claro/escuro/Automático; cartão com o raio do design system.
- [x] Nenhum botão ou link de ordem; nada da XP é chamado.
- [x] E2E + axe em 320, 390 e 1440 px, sem overflow; comparação por print com o app XP (visual, sem dados reais no repositório).
**Testes:** E2E (menu → Posição, valores do fixture DR-19, botões levam à tela do ativo), axe, unitário de formatação se surgir função nova.

## Comments
- 10/11/2026 (sessão 8, fechamento): ordem final pedida pelo investidor: **Conselheiro JFA → Total em Bolsa (resultado total, do dia, procedência, Valor aplicado) → Meus ativos**. Resultado do dia calculado no servidor (`computeDayResult`, mesmo preço da posição, base = última M1 do lote padrão do pregão anterior). Caso independente do print: 13,27 contra 13,42 ⇒ −R$ 6,00; app −1,12% (DR-07), corretora −1,18% (valor aplicado), explicado no (i). Montada só com componentes do design system (ticket 37). `code-review` (Standards + Spec) aplicado: alvo do (i) 44 px, `rounded-pill`, data do pregão em `format.ts` (`"2026-11-09"` lido como Date daria 08/11), procedência/aviso/estado vazio compartilhados com a Início, axe em 320/390/1440. Ficou como julgamento: classes de tipografia/cor (tokens) direto na tela; `day` (portfolio) e `position` (bars) com a mesma forma em dois schemas.
- 10/11/2026 (sessão 9, auditoria impeccable 27/40): correções aprovadas para o bloco 1 — Conselheiro sem “(ticket 14)” e com a mesma redação da Início; procedência com um só vocabulário (“horário do tick” × “negócio”, decidir por seleção) + (i) explicando “atrasado”; largura máxima do cartão no PC; “·” órfão no rodapé do gráfico. Mantidos por decisão do investidor: “Detalhes” → tabela e seta voltar.
