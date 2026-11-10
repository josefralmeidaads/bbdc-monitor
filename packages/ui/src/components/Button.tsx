import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "../cn.js";

/** Variantes no padrão shadcn/ui (cva), com as cores Atlas/JFA. Destrutivo virá com o primeiro uso real (DESIGN.md › Buttons). */
export const buttonVariants = cva(
  "transition-calm inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border font-semibold no-underline disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0",
  {
    variants: {
      variant: {
        primary: "border-primary bg-primary text-on-primary hover:-translate-y-px",
        secondary: "border-rule-strong bg-transparent hover:bg-sheet-2",
        /** Ação de apoio ao lado da primária (ex.: “Detalhes” no cartão da Posição): amarelo apagado. */
        soft: "border-transparent bg-primary/15 text-link hover:bg-primary/25",
        /** Sem caixa: ações de barra (voltar, “Ordenar”). */
        ghost: "border-transparent bg-transparent text-ink hover:bg-sheet-2",
        /** Botão redondo na folha (voltar no cabeçalho compacto). */
        surface: "border-transparent bg-sheet-2 text-ink hover:bg-rule",
      },
      size: {
        default: "px-6",
        compact: "px-4 text-detail",
        /** Só ícone, alvo de toque de 44 px (WCAG 2.5.8): exige `aria-label`. */
        icon: "size-11 min-h-11 rounded-pill p-0",
      },
    },
    defaultVariants: { variant: "secondary", size: "default" },
  },
);

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>["variant"]>;

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  /** Desenha o filho (ex.: `<Link>` do roteador) com a aparência de botão, sem `<button>` aninhado. */
  asChild?: boolean;
}

export function Button({ variant, size, asChild = false, className, type = "button", ...rest }: ButtonProps) {
  const classes = cn(buttonVariants({ variant, size }), className);
  if (asChild) return <Slot.Root className={classes} {...rest} />;
  return <button type={type} className={classes} {...rest} />;
}
