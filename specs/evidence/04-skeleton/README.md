# Evidência — ticket 04 (esqueleto executável)

- **Data:** 09/11/2026 · **Ambiente:** Windows 10, Node 22.13.0, pnpm 9.12.0, Docker 29.6.1, PostgreSQL 17.11 (container, 127.0.0.1:5434).
- Saídas reais dos comandos: comentário de 09/11/2026 (tarde) no [ticket 04](../../tickets/issues/04-esqueleto-executavel.md).

| Captura | Estado |
|---|---|
| status-390-banco-up.png | `pnpm dev` com banco no ar: HTTP 200, latência, último heartbeat (dd/MM/yyyy HH:mm) |
| status-1280-banco-up.png | idem, desktop (capturada antes do ajuste de formato de data para dd/MM/yyyy HH:mm) |
| status-390-banco-down.png / status-320-banco-down.png | container parado com tudo rodando: HTTP 503, mensagem amigável, heartbeat “não verificável” |

Capturas feitas com `scripts/evidence/capture.sh` (iframe com largura exata; `VTB=12000` nos estados com banco fora).
