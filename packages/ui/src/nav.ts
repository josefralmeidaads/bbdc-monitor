export interface NavMatch {
  href: string;
  /** Caminhos que também acendem o item (ex.: "Mais" agrupa Histórico e Configurações). */
  matches?: readonly string[];
}

const trimSlash = (path: string): string => (path.length > 1 ? path.replace(/\/+$/, "") : path);

export function isNavItemActive(item: NavMatch, pathname: string): boolean {
  const current = trimSlash(pathname);
  return (item.matches ?? [item.href]).some((raw) => {
    const target = trimSlash(raw);
    if (target === "/") return current === "/";
    return current === target || current.startsWith(`${target}/`);
  });
}
