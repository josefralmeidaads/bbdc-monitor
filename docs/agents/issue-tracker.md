# Issue tracker: Local Markdown (em `specs/`)

Issues e specs deste repositório vivem como arquivos markdown em `specs/` (decisão do briefing mestre §10.2; GitHub remoto só com aprovação explícita do investidor).

## Convenções

- **Spec de síntese** (saída da skill `to-spec`): `docs/spec.md`. Specs detalhadas numeradas: `specs/NNN-*.md`.
- **Épicos** (índice e ordem): `specs/tickets/EPIC-NN-<slug>.md`.
- **Tickets publicados** (saída da skill `to-tickets`, após aprovação): um arquivo por ticket em `specs/tickets/issues/<NN>-<slug>.md`, numerados a partir de `01` em ordem de dependência. Nunca um arquivo combinado.
- Cada ticket tem `Blocked by:` e `Status:` no topo (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`, `done`).
- Comentários/histórico: anexar ao final sob `## Comments`.

## Quando uma skill disser “publish to the issue tracker”

Criar o arquivo no caminho acima (criando o diretório se necessário).

## Quando uma skill disser “fetch the relevant ticket”

Ler o arquivo indicado. O usuário normalmente passa o caminho ou o número.
