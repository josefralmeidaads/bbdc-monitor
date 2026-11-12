// Frescor na tela (ADR-0006, Bloco 1 — 11/11/2026): a idade calculada pelo servidor vale no instante da resposta.
// Entre uma resposta e outra (ou se as respostas param), a tela soma o tempo decorrido no próprio relógio — nunca mostra
// dado velho com cara de novo. Só tempo, nunca dinheiro.

/** 5 ciclos de 2 s sem resposta (portfólio, barras, lista de ativos) ⇒ aviso “Sem conexão”. */
export const CONNECTION_LAG_LIMIT_MS = 10_000;

/** Milissegundos desde a última resposta boa (`updatedAt` = `dataUpdatedAt` do React Query; 0 = nunca respondeu). */
export function connectionLagMs(updatedAt: number, now: number): number {
  return updatedAt > 0 ? Math.max(0, now - updatedAt) : 0;
}

export function isConnectionLagging(updatedAt: number, now: number): boolean {
  return connectionLagMs(updatedAt, now) > CONNECTION_LAG_LIMIT_MS;
}

/** Idade do negócio agora = idade no instante da resposta + o tempo desde que ela chegou (nunca menor que a do servidor). */
export function liveAgeSeconds(serverAgeSeconds: number, updatedAt: number, now: number): number {
  return serverAgeSeconds + Math.floor(connectionLagMs(updatedAt, now) / 1000);
}
