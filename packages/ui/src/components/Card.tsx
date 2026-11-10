import { Slot } from "radix-ui";
import type { HTMLAttributes } from "react";
import { cn } from "../cn.js";

interface CardProps extends HTMLAttributes<HTMLElement> {
  /** Usa o elemento filho (ex.: `<article>`, `<section>`) com o estilo do cartão. */
  asChild?: boolean;
}

/** Cartão no padrão shadcn/ui (Card · Header · Title · Description · Content · Footer), com os tokens Atlas/JFA. */
export function Card({ asChild, className, ...rest }: CardProps) {
  const Comp = asChild ? Slot.Root : "div";
  return <Comp className={cn("rounded-md border border-rule bg-sheet p-4 text-ink", className)} {...rest} />;
}

export function CardHeader({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("flex items-center gap-3", className)} {...rest} />;
}

interface CardTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  /** Nível do título na página (o cartão não decide a hierarquia sozinho). */
  level?: 2 | 3;
}

const HEADING = { 2: "h2", 3: "h3" } as const;

export function CardTitle({ level = 3, className, ...rest }: CardTitleProps) {
  const Heading = HEADING[level];
  return <Heading className={cn("m-0 text-answer leading-tight font-bold", className)} {...rest} />;
}

/** Rótulo de cartão em caixa alta, pequeno (ex.: “CONSELHEIRO JFA”). */
export function CardEyebrow({ level = 2, className, ...rest }: CardTitleProps) {
  const Heading = HEADING[level];
  return <Heading className={cn("type-caption m-0 tracking-wide text-ink-3 uppercase", className)} {...rest} />;
}

export function CardDescription({ className, ...rest }: HTMLAttributes<HTMLParagraphElement>) {
  return <p className={cn("m-0 text-note tracking-wide text-ink-3 uppercase", className)} {...rest} />;
}

export function CardContent({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mt-3", className)} {...rest} />;
}

export function CardFooter({ className, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("mt-4 grid grid-cols-2 gap-3", className)} {...rest} />;
}
