import { TriangleAlert, WifiOff } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";

export type TarjaTone = "ambar" | "vermelha" | "preta";

const tarjaTone: Record<TarjaTone, string> = {
  ambar: "bg-tarja-ambar text-on-ambar",
  vermelha: "bg-tarja-vermelha text-on-vermelha",
  preta: "bg-tarja-preta text-on-preta border-y border-ink-3",
};

export interface TarjaProps {
  /** âmbar = avaliar · vermelha = revisar risco · preta = dados insuficientes. Sem tarja = manter. */
  tone: TarjaTone;
  title: string;
  children?: ReactNode;
}

/** Faixa de ponta a ponta; precisa estar dentro do `<main>` do AppShell para sangrar até a borda. */
export function Tarja({ tone, title, children }: TarjaProps) {
  return (
    <div role="status" className={`bleed-x py-3 ${tarjaTone[tone]}`}>
      <div className="mx-auto max-w-(--content-max)">
        <p className="type-tarja m-0">{title}</p>
        {children && <p className="m-0 mt-0.5 text-detail font-[450]">{children}</p>}
      </div>
    </div>
  );
}

export interface EmptyStateProps {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}

/** Estado vazio que ensina: diz o que vai aparecer aqui e como chegar lá. */
export function EmptyState({ title, children, action }: EmptyStateProps) {
  return (
    <div className="max-w-[65ch] py-6">
      <p className="m-0 mb-1 text-answer font-semibold text-ink">{title}</p>
      <div className="text-ink-2">{children}</div>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export interface ErrorStateProps {
  /** O problema, em linguagem simples. */
  title: string;
  /** O que fazer agora. */
  children: ReactNode;
  action?: ReactNode;
}

export function ErrorState({ title, children, action }: ErrorStateProps) {
  return (
    <div role="alert" className="flex max-w-[65ch] gap-3 py-2">
      {/* Sem cor de estado: cor saturada vive só na tarja (DESIGN.md); ícone + texto + role="alert" bastam. */}
      <TriangleAlert aria-hidden size={22} strokeWidth={1.75} className="mt-0.5 shrink-0 text-ink" />
      <div>
        <p className="m-0 text-answer font-semibold">{title}</p>
        <div className="text-ink-2">{children}</div>
        {action && <div className="mt-4">{action}</div>}
      </div>
    </div>
  );
}

export interface OfflineBannerProps {
  /** Ex.: "Mostrando o último dado salvo, de 09/11/2026 18:42." */
  children: ReactNode;
}

export function OfflineBanner({ children }: OfflineBannerProps) {
  return (
    <p
      role="status"
      className="mx-auto my-3 flex max-w-(--content-max) items-center gap-2 rounded-sm border border-dashed border-rule-strong px-3 py-2 text-detail text-ink-2"
    >
      <WifiOff aria-hidden size={18} strokeWidth={1.75} className="shrink-0" />
      <span>
        <strong className="font-semibold text-ink">Sem conexão.</strong> {children}
      </span>
    </p>
  );
}

export interface SkeletonProps {
  /** Largura em caracteres do texto que vai substituir. */
  chars?: number;
}

/** Marca de carregamento; o contêiner deve ter `aria-busy` e um texto para leitor de tela. */
export function Skeleton({ chars = 8 }: SkeletonProps) {
  const style: CSSProperties = { width: `${chars}ch` };
  return (
    <span
      aria-hidden
      style={style}
      className="inline-block h-[1em] animate-pulse rounded-xs bg-sheet-2 align-middle"
    />
  );
}
