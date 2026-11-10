import { Popover as PopoverPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../cn.js";
import { portalContainer } from "./AppShell.js";

/**
 * Popover do Radix (padrão shadcn/ui). Abre com toque, clique ou Enter: no celular um tooltip de hover não existe.
 * Não-modal (padrão do Radix): não injeta `<style>`, então respeita a CSP estrita do celular (ADR-0012).
 */
export const Popover = PopoverPrimitive.Root;
export const PopoverTrigger = PopoverPrimitive.Trigger;

export function PopoverContent({ className, align = "start", sideOffset = 6, ...rest }: ComponentProps<typeof PopoverPrimitive.Content>) {
  return (
    <PopoverPrimitive.Portal container={portalContainer()}>
      <PopoverPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        collisionPadding={16}
        className={cn("z-50 max-w-[min(20rem,calc(100vw-32px))] rounded-md border border-rule-strong bg-sheet p-3 text-detail text-ink shadow-dialog", className)}
        {...rest}
      />
    </PopoverPrimitive.Portal>
  );
}
