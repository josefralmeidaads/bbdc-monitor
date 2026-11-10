import { Info } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../cn.js";
import { Popover, PopoverContent, PopoverTrigger } from "./Popover.js";

export interface InfoTipProps {
  /** Nome acessível do botão: diz o que a explicação responde (“Como o total é calculado”). */
  label: string;
  children: ReactNode;
  className?: string;
}

/**
 * Ícone (i) que abre uma explicação curta. Popover (toque/clique/Enter), não tooltip de hover: no celular não há hover.
 * A área de toque (44 px, spec 070) é maior que o ícone; a margem negativa evita empurrar o texto vizinho.
 */
export function InfoTip({ label, children, className }: InfoTipProps) {
  return (
    <Popover>
      <PopoverTrigger
        aria-label={label}
        className={cn(
          "transition-calm -m-3 inline-flex size-11 cursor-pointer items-center justify-center rounded-pill border-0 bg-transparent p-0 text-ink-3 hover:text-ink",
          className,
        )}
      >
        <Info aria-hidden size={16} strokeWidth={2} />
      </PopoverTrigger>
      <PopoverContent>
        <div className="m-0">{children}</div>
      </PopoverContent>
    </Popover>
  );
}
