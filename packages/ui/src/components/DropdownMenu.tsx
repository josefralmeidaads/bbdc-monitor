import { Check } from "lucide-react";
import { DropdownMenu as MenuPrimitive } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "../cn.js";
import { portalContainer } from "./AppShell.js";

/**
 * Menu do Radix (padrão shadcn/ui): setas, Home/End, digitar a inicial e Esc já vêm prontos.
 * Sempre `modal={false}`: o modo modal trava a rolagem injetando `<style>` (react-remove-scroll), que a CSP estrita
 * do celular bloqueia (ADR-0012). Sem a trava, o menu continua fechando no Esc e no toque fora.
 */
export function DropdownMenu(props: Omit<ComponentProps<typeof MenuPrimitive.Root>, "modal">) {
  return <MenuPrimitive.Root modal={false} {...props} />;
}

export const DropdownMenuTrigger = MenuPrimitive.Trigger;
export const DropdownMenuRadioGroup = MenuPrimitive.RadioGroup;

export function DropdownMenuContent({ className, align = "end", sideOffset = 6, ...rest }: ComponentProps<typeof MenuPrimitive.Content>) {
  return (
    <MenuPrimitive.Portal container={portalContainer()}>
      <MenuPrimitive.Content
        align={align}
        sideOffset={sideOffset}
        collisionPadding={16}
        className={cn("z-50 min-w-56 rounded-md border border-rule-strong bg-sheet p-1 text-ink shadow-dialog", className)}
        {...rest}
      />
    </MenuPrimitive.Portal>
  );
}

export function DropdownMenuLabel({ className, ...rest }: ComponentProps<typeof MenuPrimitive.Label>) {
  return <MenuPrimitive.Label className={cn("px-3 pt-2 pb-1 text-note font-semibold text-ink-3", className)} {...rest} />;
}

/** Item com marca de seleção: o leitor de tela anuncia “marcado” (menuitemradio). */
export function DropdownMenuRadioItem({ className, children, ...rest }: ComponentProps<typeof MenuPrimitive.RadioItem>) {
  return (
    <MenuPrimitive.RadioItem
      className={cn(
        "transition-calm flex min-h-11 cursor-pointer items-center gap-2 rounded-sm px-3 outline-none select-none data-highlighted:bg-sheet-2 data-[state=checked]:font-semibold",
        className,
      )}
      {...rest}
    >
      <span className="inline-flex w-4 shrink-0 justify-center">
        <MenuPrimitive.ItemIndicator>
          <Check aria-hidden size={16} strokeWidth={2.25} />
        </MenuPrimitive.ItemIndicator>
      </span>
      {children}
    </MenuPrimitive.RadioItem>
  );
}
