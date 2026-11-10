import type { BarDto } from "@bbdc/contracts";
import { useSyncExternalStore } from "react";

/**
 * Barra sob o cursor fora do estado da página: só quem lê (`useHoveredBar`) re-renderiza.
 * O gráfico escreve no máximo 1×/quadro e só quando a barra muda (handoff A0, 10/11/2026).
 */
export interface HoverStore {
  get: () => BarDto | null;
  set: (bar: BarDto | null) => void;
  subscribe: (listener: () => void) => () => void;
}

export function createHoverStore(): HoverStore {
  let current: BarDto | null = null;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set: (bar) => {
      if (bar === current) return;
      current = bar;
      listeners.forEach((l) => l());
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export function useHoveredBar(store: HoverStore): BarDto | null {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
