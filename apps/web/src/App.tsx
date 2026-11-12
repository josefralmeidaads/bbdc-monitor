import { APP_NAME, AppShell, type ShellLinkProps } from "@bbdc/ui";
import { useEffect, useRef } from "react";
import { Link, Route, Routes, useLocation } from "react-router";
import { AuthGate } from "./auth.js";
import { bottomItems, paths, sidebarItems } from "./navigation.js";
import { HomePage } from "./pages/HomePage.js";
import { AssetPage } from "./pages/asset/AssetPage.js";
import { PositionPage } from "./pages/position/PositionPage.js";
import { HistoryPage } from "./pages/history/HistoryPage.js";
import { MorePage, NewsPage, NotFoundPage, PlanPage } from "./pages/placeholders.js";
import { SettingsPage } from "./pages/SettingsPage.js";

function RouterLink({ href, ...rest }: ShellLinkProps) {
  return <Link to={href} {...rest} />;
}

/** Ao trocar de tela, o leitor de tela e o teclado recomeçam do conteúdo, não do fim da navegação. */
// Compara com o caminho anterior (e não com um "primeira vez"): o StrictMode roda o efeito duas vezes
// na montagem, e o carregamento inicial não pode roubar o foco do skip link.
function useFocusMainOnNavigate(pathname: string) {
  const previous = useRef(pathname);
  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    document.getElementById("conteudo")?.focus();
  }, [pathname]);
}

function Shell() {
  const { pathname } = useLocation();
  useFocusMainOnNavigate(pathname);

  return (
    <AppShell
      brand={APP_NAME}
      sidebarItems={sidebarItems}
      bottomItems={bottomItems}
      pathname={pathname}
      linkComponent={RouterLink}
      sidebarFoot="Apoio à decisão. Não executa ordens."
    >
      <Routes>
        <Route path={paths.home} element={<HomePage />} />
        <Route path={paths.position} element={<PositionPage />} />
        <Route path={paths.asset} element={<AssetPage />} />
        <Route path={paths.plan} element={<PlanPage />} />
        <Route path={paths.news} element={<NewsPage />} />
        <Route path={paths.history} element={<HistoryPage />} />
        <Route path={paths.settings} element={<SettingsPage />} />
        <Route path={paths.more} element={<MorePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AppShell>
  );
}

/** Sem sessão, só o login: nem a navegação nem os dados da carteira aparecem antes (ticket 19). */
export function App() {
  return (
    <AuthGate>
      <Shell />
    </AuthGate>
  );
}
