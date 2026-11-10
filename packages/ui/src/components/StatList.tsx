import { cva, type VariantProps } from "class-variance-authority";
import { Separator as SeparatorPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "../cn.js";

/** Lista rótulo → valor compacta (cartão da Posição). Para a “bula” com pontilhado, use `FactList`/`Fact`. */
export function StatList({ className, ...rest }: ComponentProps<"dl">) {
  return <dl className={cn("m-0 grid gap-0.5 p-0", className)} {...rest} />;
}

const statItemVariants = cva("flex items-baseline gap-x-2", {
  variants: {
    layout: {
      /** Rótulo à esquerda, valor à direita (linhas do cartão). */
      row: "justify-between gap-x-4 py-0.5",
      /** Valor primeiro, rótulo depois (“▲ R$ 22,40 (4,41%) Resultado total”), como no app da corretora. */
      "value-first": "flex-wrap items-center",
    },
  },
  defaultVariants: { layout: "row" },
});

export interface StatItemProps extends VariantProps<typeof statItemVariants> {
  label: ReactNode;
  children: ReactNode;
  /** Controle depois do rótulo (ex.: `<InfoTip>`). */
  info?: ReactNode;
  valueTestId?: string;
  className?: string;
}

/** No HTML o rótulo vem sempre antes (dt → dd, exigência do `<dl>`); a ordem visual vem do `layout`. */
export function StatItem({ label, info, children, layout, valueTestId, className }: StatItemProps) {
  const valueFirst = layout === "value-first";
  return (
    <div className={cn(statItemVariants({ layout }), className)}>
      <dt className={cn("inline-flex items-center gap-1 text-ink-2", valueFirst && "order-2")}>
        {label}
        {info}
      </dt>
      <dd data-testid={valueTestId} className={cn("m-0 font-semibold whitespace-nowrap", valueFirst ? "order-1" : "text-right")}>
        {children}
      </dd>
    </div>
  );
}

/** Separator do Radix (padrão shadcn/ui) na cor da régua. */
export function Separator({ className, orientation = "horizontal", ...rest }: ComponentProps<typeof SeparatorPrimitive.Root>) {
  return (
    <SeparatorPrimitive.Root
      orientation={orientation}
      className={cn("shrink-0 bg-rule", orientation === "horizontal" ? "h-px w-full" : "h-full w-px", className)}
      {...rest}
    />
  );
}
