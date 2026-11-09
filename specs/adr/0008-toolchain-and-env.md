# ADR-0008 — Toolchain, mapeamento TypeORM e variáveis de ambiente

- **Status:** Aceito (ticket 04, 09/11/2026)
- **Relacionados:** ADR-0002 (TypeORM + PostgreSQL)

## Contexto (versões observadas no registro npm em 09/11/2026)
- TypeScript `latest` = **7.0.2** (compilador nativo em Go). `typescript-eslint` 8.72.1 declara peer `typescript >=4.8.4 <6.1.0`.
- TypeORM `latest` = **1.1.2**; a linha 0.3 virou `legacy` (0.3.31). Node exigido: `^20.19 || ^22.13 || >=24.11`.
- Executores de dev (tsx/esbuild) e o Vitest não emitem `emitDecoratorMetadata`.
- O investidor pediu tipagem forte de variáveis de ambiente (“zod ou dotenv, o que for melhor”).

## Decisão
1. **TypeScript 6.0.3** fixado (não 7.x) para manter lint com informação de tipos; reavaliar quando o typescript-eslint suportar 7.x.
2. **TypeORM 1.1.2** com **`EntitySchema`** (sem decorators e sem `reflect-metadata`): funciona com tsx/Vitest/TS 6 e mantém o domínio livre do ORM. Tipos de coluna sempre explícitos.
3. **Migrations** executadas por um runner próprio (`packages/database/src/cli.ts`, via tsx): `pnpm db:migrate`, `pnpm db:revert`. Dispensa ts-node e o CLI do TypeORM.
4. **Variáveis de ambiente:** carregamento **nativo do Node** (`process.loadEnvFile`, sem dotenv) + validação e tipos com **Zod** (`@bbdc/config`, `z.infer`). Erros listam o nome da variável, nunca o valor.
5. Pacotes internos consumidos como **fonte TypeScript** (`exports: ./src/index.ts`); API e worker rodam com tsx. O empacotamento de produção da API/worker será decidido na Fase 6.
6. Versões exatas fixadas pelo `pnpm add -E` (lockfile versionado); Node 22.13 em `.nvmrc`; pnpm 9.12.0 em `packageManager`.
7. ESLint impõe o ADR-0002: importar `typeorm`/`pg` fora de `packages/database` é erro; Prisma é erro em qualquer lugar (verificado com arquivo-sonda).

## Consequências
- Sem decorators, o mapeamento fica um pouco mais verboso, mas explícito e testável.
- Atualizar para TS 7 exige revisar a cadeia de lint.
