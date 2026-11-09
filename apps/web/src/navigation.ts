import type { NavItem } from "@bbdc/ui";
import { ChartLine, House, ListChecks, Menu, Newspaper, RotateCcwClock, SlidersHorizontal } from "lucide-react";

export const paths = {
  home: "/",
  asset: "/ativo",
  plan: "/plano",
  news: "/noticias",
  history: "/historico",
  settings: "/configuracoes",
  more: "/mais",
} as const;

const home: NavItem = { href: paths.home, label: "Início", icon: House };
const news: NavItem = { href: paths.news, label: "Notícias", icon: Newspaper };

export const sidebarItems: readonly NavItem[] = [
  home,
  { href: paths.asset, label: "Ativo BBDC3", icon: ChartLine },
  { href: paths.plan, label: "Plano e alertas", icon: ListChecks },
  news,
  { href: paths.history, label: "Histórico", icon: RotateCcwClock },
  { href: paths.settings, label: "Configurações", icon: SlidersHorizontal },
];

export const bottomItems: readonly NavItem[] = [
  home,
  { href: paths.asset, label: "Ativo", icon: ChartLine },
  { href: paths.plan, label: "Plano", icon: ListChecks },
  news,
  { href: paths.more, label: "Mais", icon: Menu, matches: [paths.more, paths.history, paths.settings] },
];
