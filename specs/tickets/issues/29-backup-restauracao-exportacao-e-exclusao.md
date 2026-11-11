# 29: Backup/restauração, exportação e exclusão

**What to build:** exportar JSON completo, apagar todos os dados com confirmação dupla, script de backup e restauração testado.

**Blocked by:** 11, 19

**Status:** in-progress — **backup/restauração done** (11/11/2026, bloco 0); exportação JSON e exclusão pendentes (dependem do 11)

- **Alias:** P-07 · **Prioridade/estimativa:** P1 · 3 pts · **Épico:** [EPIC-02-portfolio](../EPIC-02-portfolio.md)

**CA:**
- [x] Restauração em banco limpo reproduz o `GET /portfolio` idêntico. (`apps/api/src/backup-restore.integration.test.ts`, Docker real: banco descartável **e** caminho de desastre `--to-dev` num banco vazio; 40 BBDC3 a 13,31 = R$ 532,40 antes e depois.)
- [ ] Exclusão exige reautenticação.
- [ ] Exportação JSON completa.

## Comments
- 11/11/2026 (sessão 11, bloco 0): **backup/restauração feitos.** `pnpm db:backup`: `pg_dump --format=custom` dentro do contêiner (socket local, sem senha na linha de comando) **no mesmo snapshot** (`pg_export_snapshot`) da ficha `.json` (linhas + md5 do conteúdo ordenado de cada tabela, sha256 do arquivo); cada backup é **restaurado num banco limpo** (`bbdc_restore_check`) e só vale se todas as tabelas baterem (senão vira `.unverified`); rotação de `BACKUP_KEEP` (14) cópias, sobras `.partial`/`.unverified` antigas também saem. Pasta **fora do repositório** (decisão do investidor por seleção: `../BBDC_BACKUPS`, irmã do repo; dentro do repo é recusado; `*.dump` também no `.gitignore`). `pnpm db:restore [arquivo]` restaura no descartável `bbdc_restore` (fica para inspeção) e confere; `--to-dev` só entra num banco **sem nenhuma tabela** (volume perdido, antes do `db:migrate`). Worker: backup automático 1×/pregão depois de fechamento + 30 min e da conferência das barras (ou na próxima subida; job `db.backup` no `job_runs`, falha registrada 1×/pregão, nova tentativa em 30 min, pasta pessoal trocada por `~`). Evidência real: `bbdc_dev_2026-11-11_08-17-57.dump` e `…08-37-23.dump` (9 tabelas, 12.443/12.470 linhas, todas iguais à ficha na restauração). **Fora do escopo agora:** criptografia e cópias semanais (spec 100, Fase 5 — hospedagem); cópia fora do PC (exige aprovação).
- 10/11/2026 (sessão 10): auditoria de persistência — sem backup (única cópia no volume `bbdc-monitor_pgdata`). **Decisão do investidor:** backup local automático + restauração testada **antes** do bloco 1 (RETOMADA §2, bloco 0).
