# Evidência — ticket 05 (Atlas Finance base)

- **Data:** 09/11/2026 · **Ambiente:** Windows 10, Node 22.13.0, pnpm 9.12.0, Google Chrome 157 (Playwright `channel: "chrome"`).
- Dados **sintéticos**: `/api/v1/health` mockado pelo Playwright; nenhum dado pessoal.
- Saídas reais dos comandos: comentário de 09/11/2026 no [ticket 05](../../tickets/issues/05-atlas-finance-base.md).

| Captura | Estado |
|---|---|
| home-390-dark.png | Início no celular, tema escuro: estado vazio da carteira + status técnico |
| home-320-light.png | Início a 320 px, tema claro: linhas de bula sem quebrar valores |
| home-1280-dark.png | Desktop: sidebar ≥ 1024 px, linhas de bula com medida limitada |
| config-390-light.png | Seletor de tema (Escuro · Claro · Automático) |
| ativo-1920-light.png | Tela provisória a 1920 px (conteúdo até 1180 px, centralizado) |
| mais-390-dark.png | "Mais" agrupa Histórico e Configurações |
| error-390-dark-skipfocus.png | API fora: estado de erro com ação; skip link com foco visível |

Capturas geradas por uma spec Playwright temporária (removida após o uso), nas larguras indicadas no nome. As capturas foram feitas antes dos ajustes do code-review (status técnico deixou de usar o tipo de veredito).
