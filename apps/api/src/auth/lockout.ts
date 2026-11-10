/** Erros seguidos tolerados antes da primeira espera (ticket 19: 5 por minuto). */
const FREE_FAILURES = 5;
const FIRST_WAIT_MS = 60_000;
const MAX_WAIT_MS = 15 * 60_000;

/**
 * Espera depois de `failures` senhas erradas seguidas (decisão do investidor de 10/11/2026): nada até a 4ª,
 * 1 min na 5ª e o dobro a cada erro seguinte, no máximo 15 min. Nunca bloqueia para sempre; `pnpm auth:senha` zera.
 */
export function lockoutAfter(failures: number): number {
  if (failures < FREE_FAILURES) return 0;
  return Math.min(MAX_WAIT_MS, FIRST_WAIT_MS * 2 ** (failures - FREE_FAILURES));
}
