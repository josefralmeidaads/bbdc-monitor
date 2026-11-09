# evidence/ — evidências sanitizadas

Somente evidências de **ambientes de teste com dados sintéticos**. Proibido salvar: `Authorization`, cookies, tokens, chaves push (`p256dh`/`auth`), CPF, nome, número de conta, qualquer dado da conta XP.

## Convenção
`evidence/<NN-ticket>/<YYYY-MM-DD>-<descricao>.<ext>` e, para Playwright, `evidence/e2e/<run-id>/` (trace, screenshots, vídeo, HAR sanitizado, `requests.log`).

## Checklist manual de push (ticket 30)
| Item | iPhone (PWA instalado) | Chrome desktop | Android |
|---|---|---|---|
| Instruções de instalação exibidas sem PWA instalado | | n/a | n/a |
| Permissão pedida somente após toque | | | |
| Push de teste recebido com app fechado | | | |
| Texto genérico na tela bloqueada | | | |
| Foco/Não Perturbe respeitado | | | |
| Unsubscribe interrompe entregas | | | |
| Subscription expirada (410) removida no servidor | | | |
| Dois dispositivos recebem; nenhum duplicado | | | |
| Som: apenas com app aberto e consentimento | | | |
