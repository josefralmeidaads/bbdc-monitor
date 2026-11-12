# reports/ — relatórios de auditoria versionados

Relatórios preenchidos a partir do [modelo](../TEMPLATE.md), seguindo o [protocolo de revisão](../../../docs/agents/review-protocol.md). Nenhum relatório histórico foi criado retroativamente. As revisões anteriores à ETAPA 2 continuam registradas onde já estavam (tickets e `specs/handoffs/RETOMADA.md`).

## Nome
`<AAAA-MM-DD>-<slug>.md` (data de São Paulo; slug curto em minúsculas, ex.: `2026-11-13-ticket-14-evaluate-plan.md`). Rodada nova da mesma alteração = **novo arquivo** com sufixo `-r2`; o anterior não é editado.

## O que pode ir para o repositório (sanitizado)
- Resumo de testes: comando, exit code, contagem, horário, commit, **sha256 do log**.
- Achados com arquivo:linha, trecho de código do próprio repositório e fingerprint.
- Valores financeiros **que já estão versionados** nas specs, no CLAUDE.md ou nas fixtures sintéticas (ex.: tabela DR-19), citados pela fonte.
- Caminhos e hashes de evidências guardadas fora do Git.

## O que nunca vai (fica fora do repositório)
Segue a política já existente de [evidências](../../evidence/README.md) e de backups (`BACKUP_DIR` = `../BBDC_BACKUPS`, RETOMADA §4):
- **Logs brutos** de testes e comandos.
- Dados financeiros reais além do que já está versionado: saldos e lançamentos tirados do banco, dumps, extratos, notas de corretagem.
- Capturas e gravações da XP ou do app com dados reais.
- Qualquer `Authorization`, cookie, CSRF, token, chave, senha, número de conta (XP/MT5), nome, CPF ou e-mail.
- Conteúdo de `.env` ou de `../BBDC_BACKUPS`.

## Onde ficam os logs brutos
Fora do Git, numa pasta irmã do repositório: `../BBDC_REVIEWS/<AAAA-MM-DD>-<slug>/`, com um `MANIFESTO.sha256` (mesmo padrão da `../BBDC_BACKUPS/auditoria-temporal/`). A pasta é criada no primeiro uso; nunca dentro do repositório.

O relatório cita o hash; quem audita confere pelo manifesto. Durante uma sessão, logs no scratchpad valem como rascunho, mas só os copiados para `../BBDC_REVIEWS/` com manifesto contam como evidência duradoura.

## Antes de versionar um relatório
1. Varrer o texto atrás de token, número de conta, nome, e-mail e caminhos de `../BBDC_BACKUPS` com conteúdo (a regra do CLAUDE.md para o diff antes do push vale aqui).
2. Conferir que cada teste listado como executado tem hash de log.
3. Lembrar que o commit do relatório segue as regras de commit do CLAUDE.md, e o push só acontece com autorização.
