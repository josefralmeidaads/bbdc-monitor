import { EmptyState, Page } from "@bbdc/ui";
import { Link } from "react-router";
import { paths, sidebarItems } from "../navigation.js";

// Telas que ainda não existem: dizem o que vão mostrar e quando chegam, sem números de mentira.

export function AssetPage() {
  return (
    <Page title="Ativo BBDC3">
      <EmptyState title="Ainda sem cotação">
        Aqui ficarão o preço com fonte, horário do negócio e idade, a régua do plano e a transparência da cotação
        (tickets 07 e 17).
      </EmptyState>
    </Page>
  );
}

export function PlanPage() {
  return (
    <Page title="Plano e alertas">
      <EmptyState title="Ainda sem plano versionado">
        As faixas do plano, a recomendação explicada e o histórico de alertas por fechamento chegam nos tickets 14 a 16.
      </EmptyState>
    </Page>
  );
}

export function NewsPage() {
  return (
    <Page title="Notícias">
      <EmptyState title="Ainda sem notícias">
        Comunicados oficiais da CVM sobre o Bradesco, sempre com fonte e data, chegam no ticket 24.
      </EmptyState>
    </Page>
  );
}

export function HistoryPage() {
  return (
    <Page title="Histórico">
      <EmptyState title="Ainda sem lançamentos">
        Compras, vendas, estornos e reconciliações aparecem aqui, carimbados e sem edição silenciosa (ticket 11).
      </EmptyState>
    </Page>
  );
}

export function MorePage() {
  const hints: Partial<Record<string, string>> = {
    [paths.history]: "Lançamentos e auditoria",
    [paths.settings]: "Tema e, depois, avisos",
  };
  // Mesmos rótulos e caminhos da sidebar: só o que não cabe na barra inferior.
  const links = sidebarItems.filter((item) => hints[item.href]).map((item) => ({ to: item.href, label: item.label, hint: hints[item.href] }));
  return (
    <Page title="Mais">
      <ul className="m-0 mt-4 list-none p-0">
        {links.map((link) => (
          <li key={link.to} className="border-b border-rule last:border-b-0">
            <Link to={link.to} className="flex min-h-14 flex-col justify-center py-3 text-ink no-underline">
              <span className="text-answer font-semibold">{link.label}</span>
              <span className="text-note text-ink-3">{link.hint}</span>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  );
}

export function NotFoundPage() {
  return (
    <Page title="Página não encontrada">
      <EmptyState title="Este endereço não existe" action={<Link to={paths.home}>Voltar ao início</Link>}>
        Talvez o link esteja antigo. As telas do app estão na navegação.
      </EmptyState>
    </Page>
  );
}
