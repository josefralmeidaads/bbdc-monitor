import { OfflineBanner } from "@bbdc/ui";
import { useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { formatAge, formatTimeSeconds } from "./format.js";
import { connectionLagMs, isConnectionLagging, liveAgeSeconds } from "./live.js";

/** Relógio da tela, a cada `intervalMs`: só os componentes pequenos abaixo re-renderizam (nunca o gráfico inteiro). */
export function useNow(intervalMs = 1_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

/**
 * Desde quando a aba está visível. Aba oculta não consulta a API (React Query pausa o polling e refaz ao voltar), então o
 * tempo oculto não é “perda de conexão”; a idade do dado, essa sim, conta o tempo todo.
 */
function useVisibleSince(): number {
  const [since, setSince] = useState(() => Date.now());
  useEffect(() => {
    const onChange = () => {
      if (document.visibilityState === "visible") setSince(Date.now());
    };
    document.addEventListener("visibilitychange", onChange);
    return () => document.removeEventListener("visibilitychange", onChange);
  }, []);
  return since;
}

/** Horário (relógio da tela) da última resposta boa da consulta; 0 = nunca respondeu. Lido a cada tique do `useNow`. */
function useUpdatedAt(queryKey: QueryKey): number {
  return useQueryClient().getQueryState(queryKey)?.dataUpdatedAt ?? 0;
}

/** “há N s” que continua contando entre as respostas: nunca fica congelado se a API parar de responder. */
export function LiveAge({ serverAgeSeconds, queryKey }: { serverAgeSeconds: number; queryKey: QueryKey }) {
  const now = useNow();
  return <>{formatAge(liveAgeSeconds(serverAgeSeconds, useUpdatedAt(queryKey), now))}</>;
}

/**
 * Aviso “Sem conexão” quando as consultas de 2 s param de responder por mais de 10 s: os números ficam na tela, mas com
 * o horário da última resposta — nunca como se fossem atuais. Some sozinho quando a API volta.
 */
export function ConnectionLagNotice({ queryKey }: { queryKey: QueryKey }) {
  const now = useNow();
  const updatedAt = useUpdatedAt(queryKey);
  const visibleSince = useVisibleSince();
  if (!isConnectionLagging(Math.max(updatedAt, updatedAt > 0 ? visibleSince : 0), now)) return null;
  return (
    <OfflineBanner>
      {/* O contador muda a cada 1 s: fora da árvore acessível, senão a região viva (role=status) seria anunciada a cada segundo. */}
      O servidor não responde<span aria-hidden="true"> {formatAge(Math.floor(connectionLagMs(updatedAt, now) / 1000))}</span>. Os números abaixo são da
      última resposta, às {formatTimeSeconds(new Date(updatedAt).toISOString())}; tentando de novo a cada 2 s.
    </OfflineBanner>
  );
}
