import type { NavItem } from "@bbdc/ui";
import { ChartLine, House, ListChecks, Menu, Newspaper, RotateCcwClock, SlidersHorizontal, WalletCards } from "lucide-react";

export const paths = {
  home: "/",
  position: "/posicao",
  asset: "/ativo",
  plan: "/plano",
  news: "/noticias",
  history: "/historico",
  settings: "/configuracoes",
  more: "/mais",
} as const;

/** Âncora da tabela de candles na tela do ativo: o botão “Detalhes” da Posição leva a `/ativo#tabela`. */
export const ASSET_TABLE_ID = "tabela";

const home: NavItem = { href: paths.home, label: "Início", icon: House };
const position: NavItem = { href: paths.position, label: "Posição", icon: WalletCards };
const news: NavItem = { href: paths.news, label: "Notícias", icon: Newspaper };

export const sidebarItems: readonly NavItem[] = [
  home,
  position,
  { href: paths.asset, label: "Ativo BBDC3", icon: ChartLine },
  { href: paths.plan, label: "Plano e alertas", icon: ListChecks },
  news,
  { href: paths.history, label: "Histórico", icon: RotateCcwClock },
  { href: paths.settings, label: "Configurações", icon: SlidersHorizontal },
];

// 5 itens no máximo: com a Posição (ticket 36), Notícias passou para “Mais” (decisão do investidor em 10/11/2026).
export const bottomItems: readonly NavItem[] = [
  home,
  position,
  { href: paths.asset, label: "Ativo", icon: ChartLine },
  { href: paths.plan, label: "Plano", icon: ListChecks },
  { href: paths.more, label: "Mais", icon: Menu, matches: [paths.more, paths.news, paths.history, paths.settings] },
];
