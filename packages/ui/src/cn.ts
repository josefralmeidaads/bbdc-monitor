import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * Escala própria do preset (styles.css `@theme`): o tailwind-merge precisa conhecê-la para não confundir
 * tamanho com cor (`text-note` × `text-ink-2`). Ao criar token de cor, texto ou raio, acrescente aqui também.
 */
const COLORS = [
  "ground",
  "sheet",
  "sheet-2",
  "ink",
  "ink-2",
  "ink-3",
  "rule",
  "rule-strong",
  "primary",
  "on-primary",
  "link",
  "gain",
  "loss",
  "chart-up",
  "chart-down",
  "tarja-ambar",
  "on-ambar",
  "tarja-vermelha",
  "on-vermelha",
  "tarja-preta",
  "on-preta",
  "focus",
  // Apelidos do shadcn/ui (apontam para os mesmos tokens; styles.css).
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "border",
  "input",
  "ring",
];

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      color: COLORS,
      text: ["body", "answer", "note", "detail"],
      radius: ["xs", "sm", "md", "pill"],
    },
  },
});

/** Junta classes condicionais e resolve conflitos do Tailwind (a última vence), como no shadcn/ui. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
