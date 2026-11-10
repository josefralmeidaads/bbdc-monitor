import type { LucideIcon } from "lucide-react";
import type { ComponentType, ReactNode } from "react";
import { BRAND_MARK } from "../brand.js";
import { isNavItemActive, type NavMatch } from "../nav.js";

/** Selo “JFA” (mesmo desenho do favicon): quadrado arredondado amarelo com letras escuras. */
export function BrandSeal() {
  return (
    <span data-testid="brand-seal" className="inline-flex h-7 min-w-7 items-center justify-center rounded-md bg-primary px-1.5 text-detail font-black tracking-tight text-on-primary">
      {BRAND_MARK}
    </span>
  );
}

export interface NavItem extends NavMatch {
  label: string;
  icon: LucideIcon;
}

export interface ShellLinkProps {
  href: string;
  className: string;
  "aria-current"?: "page" | undefined;
  children: ReactNode;
}

export interface AppShellProps {
  brand: string;
  /** Sidebar (≥ 1024 px): todas as telas, com rótulos completos. */
  sidebarItems: readonly NavItem[];
  /** Barra inferior (< 1024 px): até 5 itens com rótulos curtos. */
  bottomItems: readonly NavItem[];
  pathname: string;
  /** Adaptador do roteador do app (o pacote de UI não conhece o roteador). */
  linkComponent: ComponentType<ShellLinkProps>;
  sidebarFoot?: ReactNode;
  children: ReactNode;
}

/** Id do `<main>`: alvo do skip link, do foco na troca de tela e dos portais do Radix (menus/popovers ficam num landmark). */
export const MAIN_ID = "conteudo";

/** Onde menus e popovers abrem: dentro do `<main>` (axe `region`); sem AppShell, o Radix usa o `<body>`. */
export const portalContainer = (): HTMLElement | null => (typeof document === "undefined" ? null : document.getElementById(MAIN_ID));

export function AppShell({
  brand,
  sidebarItems,
  bottomItems,
  pathname,
  linkComponent: Link,
  sidebarFoot,
  children,
}: AppShellProps) {
  const current = (item: NavItem) => (isNavItemActive(item, pathname) ? ("page" as const) : undefined);

  return (
    <>
      <a
        href={`#${MAIN_ID}`}
        className="fixed top-2 -left-[999px] z-50 rounded-md bg-primary px-3 py-2 font-semibold text-on-primary focus:left-2"
      >
        Pular para o conteúdo
      </a>
      <div className="grid min-h-dvh grid-cols-[minmax(0,1fr)] lg:grid-cols-[var(--sidebar-w)_minmax(0,1fr)]">
        <nav
          aria-label="Navegação principal"
          className="sticky top-0 hidden h-dvh flex-col gap-1 border-r border-rule bg-sheet px-3 py-6 lg:flex"
        >
          <span className="flex items-center gap-2 px-3 pb-6">
            <BrandSeal />
            <span className="type-brand">{brand}</span>
          </span>
          {sidebarItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={current(item)}
              className="transition-calm flex min-h-11 items-center gap-3 rounded-md px-3 font-[550] text-ink-2 no-underline hover:bg-sheet-2 hover:text-ink aria-[current=page]:bg-sheet-2 aria-[current=page]:font-bold aria-[current=page]:text-ink [&[aria-current=page]_svg]:stroke-[2.25]"
            >
              <item.icon aria-hidden size={22} strokeWidth={1.75} className="shrink-0" />
              {item.label}
            </Link>
          ))}
          {sidebarFoot && <div className="type-caption mt-auto px-3 font-normal text-ink-3">{sidebarFoot}</div>}
        </nav>

        <div className="min-w-0">
          {/* Barra superior só no celular/tablet; no desktop a marca está na sidebar. */}
          <header className="gutter-x sticky top-0 z-10 flex min-h-14 items-center border-b border-rule bg-ground pt-[calc(env(safe-area-inset-top)+12px)] pb-3 lg:hidden">
            <span className="flex items-center gap-2">
              <BrandSeal />
              <span className="type-brand">{brand}</span>
            </span>
          </header>

          <main
            id={MAIN_ID}
            tabIndex={-1}
            className="gutter-x pb-[calc(var(--nav-h)+48px+env(safe-area-inset-bottom))] lg:pb-16"
          >
            {children}
          </main>
        </div>
      </div>

      <nav
        aria-label="Navegação principal"
        className="fixed inset-x-0 bottom-0 z-10 grid border-t border-rule bg-sheet pb-[env(safe-area-inset-bottom)] lg:hidden"
        style={{ gridTemplateColumns: `repeat(${bottomItems.length}, minmax(0, 1fr))` }}
      >
        {bottomItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-current={current(item)}
            className="type-caption transition-calm grid min-h-(--nav-h) place-items-center content-center gap-0.5 font-medium text-ink-2 no-underline aria-[current=page]:font-[650] aria-[current=page]:text-ink [&[aria-current=page]_svg]:stroke-[2.25]"
          >
            <item.icon aria-hidden size={22} strokeWidth={1.75} />
            {item.label}
          </Link>
        ))}
      </nav>
    </>
  );
}
