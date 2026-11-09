# Domain Docs

Como as skills de engenharia devem consumir a documentação de domínio deste repositório.

## Layout: single-context

```
/
├── GLOSSARY.md              ← vocabulário do domínio (pt-BR termo ↔ identificador em inglês)
├── specs/adr/               ← decisões de arquitetura (ADR-0001 …)
└── specs/030-domain-and-financial-rules.md  ← regras financeiras (DR-xx)
```

(Os ADRs ficam em `specs/adr/`, não em `docs/adr/`, por decisão do briefing mestre §10.2.)

## Antes de explorar, ler

- `GLOSSARY.md` na raiz.
- `specs/adr/` — ADRs que tocam a área de trabalho.
- `specs/030-domain-and-financial-rules.md` para qualquer cálculo financeiro ou regra de alerta.

## Usar o vocabulário do glossário

Nomes de testes, tickets e identificadores usam os termos de `GLOSSARY.md`. Conceito ausente ⇒ inventando linguagem (reconsiderar) ou lacuna real (adicionar ao glossário no mesmo PR).

## Sinalizar conflitos com ADR

> _Contradiz ADR-000X (…), mas vale reabrir porque…_
