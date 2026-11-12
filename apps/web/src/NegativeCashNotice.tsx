import { TriangleAlert } from "lucide-react";
import { negativeCash } from "./cash-notice.js";

interface NegativeCashNoticeProps {
  /** Saldo não aplicado (string decimal da API). */
  balance: string;
  /** "after": conferência de um lançamento ainda não gravado; "now": saldo atual dos livros. */
  when: "after" | "now";
}

/**
 * Só aparece com saldo abaixo de zero. Na conferência anuncia ao leitor de tela (`role="alert"`, uma vez por
 * conferência); no saldo atual NÃO usa região viva, para a atualização de 2 s não repetir o aviso.
 */
export function NegativeCashNotice({ balance, when }: NegativeCashNoticeProps) {
  const amount = negativeCash(balance);
  if (!amount) return null;
  return (
    <div role={when === "after" ? "alert" : undefined} data-testid="negative-cash" className="flex max-w-[65ch] gap-3 border-l-2 border-rule py-2 pl-3">
      <TriangleAlert aria-hidden size={22} strokeWidth={1.75} className="mt-0.5 shrink-0 text-ink" />
      <div>
        <p className="m-0 font-semibold text-ink">
          {when === "after" ? "Depois deste lançamento, o saldo não aplicado fica negativo: " : "Saldo não aplicado negativo: "}
          <span className="whitespace-nowrap">{amount}</span>
        </p>
        <p className="m-0 text-note text-ink-2">
          {when === "after"
            ? "Os lançamentos passariam a somar mais do que o dinheiro informado. Não é perda de mercado. Confira a nota de corretagem e o extrato; o app não corrige o caixa sozinho e não impede o registro."
            : "Os lançamentos somam mais do que o dinheiro informado. Não é perda de mercado. Confira a nota de corretagem e o extrato; o app não corrige o caixa sozinho."}
        </p>
      </div>
    </div>
  );
}
