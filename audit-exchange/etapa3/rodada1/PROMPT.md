# Auditoria externa JFA — rodada 1

Anexos (confira pelo MANIFESTO.sha256): `packet.json`, `diff.patch`, `audit.v1.schema.json`.

- Commit-base: `1dd4d69f7ad112a1aeb158bb5e7176bf5384211c`
- Commit analisado: `92b670e907bf31765addfc88d9a34bc45c77cf67`
- sha256 do diff completo: `92e2f3b45d4645f899567f1dbca8a7ec8dac4aac91562bbe6d45face935ebc7e` · do patch exportado: `df5daa4ea9f99b76ea3379fb5cb8778b0596f042ed44ee95db44515144ea707d`
- Arquivos: 29 no diff, 28 exportados (os demais estão listados em packet.json com o motivo).
- **packetSha256** (copie na resposta): `ec76d148ac006ddf4d7fb18651adcd851e2a78a908d6f601f593299ce606653a`

## Regras
Você é o auditor externo independente do projeto JFA (protocolo docs/agents/review-protocol.md). Responda SOMENTE com um objeto JSON válido conforme $defs/response do schema anexo. Não reabra decisões protegidas nem achados rejeitado_com_evidencia sem fato novo identificável (newFact). Não peça reexecução de teste cujo escopo não mudou desde o log. Separe bloqueios (P0/P1) de melhorias opcionais. Sem evidência não há achado. O veredito é técnico: não inclua autorização de commit, push, merge, deploy, migration ou escrita no banco.

## Formato da resposta
Um único objeto JSON, sem texto fora dele, conforme `$defs/response` do schema anexo:
- `packetSha256`, `baseCommit`, `headCommit` e `round` iguais aos acima.
- Achado já listado em `previousFindings` ou em `localReviews`: copie a mesma `fingerprint` e `fingerprintInput`.
- Achado novo: calcule a `fingerprint` com o trecho abaixo (execute-o; não estime o hash). A linha do arquivo não entra.
- `decision`: `novo` (fingerprint inédita) · `ja_conhecido` · `rejeitado_por_evidencia` (concorda que a evidência refuta o achado) · `divergencia` (contesta o status atual; contra status final exige `newFact`).
- `contestsDecision` (LD-NNN) só quando contestar uma decisão protegida, sempre com `newFact`. Para citar uma regra, use `rule`.
- `verdict`: BLOQUEADO se houver P0/P1 em aberto; APROVADO_COM_RESSALVAS se só P2/P3 em aberto; APROVADO se nada em aberto. `blockers` = fingerprints dos P0/P1 em aberto.
- Não existe campo de autorização: o veredito é técnico e não autoriza commit, push, merge, deploy, migration nem escrita no banco.

```python
import hashlib, re, unicodedata
def fold(s):
    s = ''.join(c for c in unicodedata.normalize('NFKD', s) if not unicodedata.category(c).startswith('M'))
    return re.sub(r'[^a-z0-9]+', ' ', s.lower()).strip()
def fingerprint(category, path, symbol):
    p = re.sub(r'/{2,}', '/', unicodedata.normalize('NFC', path).replace('\\', '/'))
    while p.startswith('./'): p = p[2:]
    key = 'fp1|' + fold(category) + '|' + p.rstrip('/') + '|' + fold(symbol)
    return hashlib.sha256(key.encode('utf-8')).hexdigest()[:12]
```
