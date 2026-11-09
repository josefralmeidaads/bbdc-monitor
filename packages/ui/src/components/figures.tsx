import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";

export type DeltaDirection = "up" | "down" | "flat";

export interface DeltaProps {
  direction: DeltaDirection;
  /** Texto já com sinal (+/−), ex.: "+R$ 22,80 (+4,48%)". */
  children: ReactNode;
  /** Dado desatualizado tira a cor do delta (DESIGN.md › regra do sinal). */
  stale?: boolean;
}

const deltaIcon = { up: TrendingUp, down: TrendingDown, flat: Minus } as const;
const deltaWord = { up: "alta", down: "queda", flat: "estável" } as const;
const deltaColor = { up: "text-gain", down: "text-loss", flat: "text-ink" } as const;

/** Ganho/perda: sinal + ícone + palavra para leitor de tela; a cor só reforça. */
export function Delta({ direction, children, stale = false }: DeltaProps) {
  const Icon = deltaIcon[direction];
  return (
    <span className={`inline-flex items-center gap-1 ${stale ? "text-ink-2" : deltaColor[direction]}`}>
      <Icon aria-hidden size={16} strokeWidth={2} className="shrink-0" />
      <span className="sr-only">{deltaWord[direction]}</span>
      {children}
    </span>
  );
}

export interface SealProps {
  children: ReactNode;
}

/** Selo de qualidade/origem do dado (única pílula do sistema). Neutro: cor saturada é só da tarja. */
export function Seal({ children }: SealProps) {
  return (
    <span className="inline-block rounded-pill border border-rule-strong px-2 align-middle text-note leading-5 font-semibold whitespace-nowrap text-ink-2">
      {children}
    </span>
  );
}
