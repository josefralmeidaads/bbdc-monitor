import type { ReactNode } from "react";
import { APP_TITLE } from "../brand.js";

export interface PageProps {
  /** Título da tela: vira o h1 e o título da aba ("<título> · JFA · BBDC Monitor"). */
  title: string;
  /** `<Tarja>` do plano, acima do título: fica fora da coluna de conteúdo para sangrar até a borda. */
  tarja?: ReactNode;
  /** Controle à esquerda do título (ex.: voltar). Com ele, o cabeçalho fica compacto como no app da corretora (tela Posição). */
  leading?: ReactNode;
  children: ReactNode;
}

export function Page({ title, tarja, leading, children }: PageProps) {
  return (
    <>
      {tarja}
      <div className="mx-auto max-w-(--content-max)">
        <title>{`${title} · ${APP_TITLE}`}</title>
        {leading ? (
          <div className="mt-4 mb-2 flex items-center gap-3">
            {leading}
            <h1 className="type-dialog-title m-0">{title}</h1>
          </div>
        ) : (
          <h1 className="type-page-title mt-6 mb-2">{title}</h1>
        )}
        {children}
      </div>
    </>
  );
}

export interface SectionProps {
  /** Pergunta da bula: é o próprio título da seção, sem rótulo acima. */
  question: string;
  id: string;
  busy?: boolean;
  children: ReactNode;
}

export function Section({ question, id, busy, children }: SectionProps) {
  const headingId = `q-${id}`;
  return (
    <section aria-labelledby={headingId} aria-busy={busy} className="border-b border-rule py-6 last:border-b-0">
      <h2 id={headingId} className="type-question mt-0 mb-3">
        {question}
      </h2>
      {children}
    </section>
  );
}

/** Linhas de bula: rótulo · pontilhado-guia · valor. */
export function FactList({ children }: { children: ReactNode }) {
  return <dl className="m-0 max-w-160 p-0">{children}</dl>;
}

export interface FactProps {
  label: string;
  /** Subtítulo de 13 px explicando a base do número (pode conter um `<Seal>`). */
  hint?: ReactNode;
  /** Valor em texto livre (ex.: motivo de falha) pode quebrar linha; números/dinheiro nunca quebram. */
  wrap?: boolean;
  children: ReactNode;
}

export function Fact({ label, hint, wrap = false, children }: FactProps) {
  return (
    <div className="flex items-baseline gap-2 py-2">
      {/* O pontilhado é pseudo-elemento: dentro de <dl> o <div> só pode conter <dt> e <dd>. */}
      <dt className="flex flex-1 items-baseline gap-2 text-ink-2 after:min-w-4 after:flex-1 after:-translate-y-1 after:border-b after:border-dotted after:border-rule-strong after:content-['']">
        <span>
          {label}
          {hint && <span className="block text-note text-ink-3">{hint}</span>}
        </span>
      </dt>
      <dd className={wrap ? "m-0 min-w-0 text-right font-semibold [overflow-wrap:anywhere]" : "m-0 text-right font-semibold whitespace-nowrap"}>{children}</dd>
    </div>
  );
}
