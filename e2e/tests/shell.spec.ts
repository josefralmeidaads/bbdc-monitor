import AxeBuilder from "@axe-core/playwright";
import type { Locator, Page } from "@playwright/test";
import { expect, routes, setStoredTheme, test } from "./fixtures.js";

/** A navegação que está à vista: sidebar no desktop, barra inferior no celular. */
async function visibleNav(page: Page): Promise<Locator> {
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); // React já renderizou
  const navs = page.getByRole("navigation", { name: "Navegação principal" });
  for (const nav of await navs.all()) if (await nav.isVisible()) return nav;
  throw new Error("Nenhuma navegação principal visível");
}

interface FocusStop {
  tag: string;
  href: string | null;
  text: string;
  outline: string;
  outlineWidth: number;
}

async function tabStops(page: Page, count: number): Promise<FocusStop[]> {
  const stops: FocusStop[] = [];
  for (let i = 0; i < count; i++) {
    await page.keyboard.press("Tab");
    stops.push(
      await page.evaluate(() => {
        const el = document.activeElement as HTMLElement;
        const style = getComputedStyle(el);
        return {
          tag: el.tagName,
          href: el.getAttribute("href"),
          text: el.innerText.trim(),
          outline: style.outlineStyle,
          outlineWidth: Number.parseFloat(style.outlineWidth),
        };
      }),
    );
  }
  return stops;
}

test.describe("AppShell", () => {
  test("layout: sidebar a partir de 1024 px, barra inferior abaixo", async ({ page }, info) => {
    await page.goto("/");
    // includeHidden: a nav escondida (display:none) sai da árvore de acessibilidade, como deve.
    const navs = page.getByRole("navigation", { name: "Navegação principal", includeHidden: true });
    await expect(navs).toHaveCount(2);
    await expect(page.getByRole("navigation", { name: "Navegação principal" })).toHaveCount(1);
    const [sidebar, bottom] = await navs.all();
    if (info.project.name === "desktop") {
      await expect(sidebar!).toBeVisible();
      await expect(bottom!).toBeHidden();
    } else {
      await expect(sidebar!).toBeHidden();
      await expect(bottom!).toBeVisible();
      await expect(bottom!.getByRole("link")).toHaveCount(5);
    }
  });

  test("skip link é o primeiro Tab, fica visível e leva ao conteúdo", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Pular para o conteúdo" });
    await expect(skip).toBeFocused();
    const box = await skip.boundingBox();
    expect(box && box.x >= 0).toBeTruthy();
    await page.keyboard.press("Enter");
    await expect(page.locator("#conteudo")).toBeFocused();
  });

  test("teclado percorre a navegação com foco visível e troca de tela com Enter", async ({ page }) => {
    await page.goto("/");
    const nav = await visibleNav(page);
    const hrefs = await nav.getByRole("link").evaluateAll((links) => links.map((a) => a.getAttribute("href")));

    const stops = await tabStops(page, hrefs.length + 4);
    const navStops = stops.filter((s) => s.href !== null && hrefs.includes(s.href));
    // Depois do último item o Tab dá a volta pela interface do navegador; vale a primeira passada.
    expect(navStops.slice(0, hrefs.length).map((s) => s.href)).toEqual(hrefs);
    // Na volta do Tab o foco passa pelo <body> (fora da página); só controles contam.
    for (const stop of stops.filter((s) => s.tag !== "BODY")) {
      expect(stop.outline, `foco sem contorno em "${stop.text}"`).not.toBe("none");
      expect(stop.outlineWidth).toBeGreaterThanOrEqual(2);
    }

    const plan = nav.getByRole("link", { name: /^Plano/ });
    await plan.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/plano$/);
    await expect(plan).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Plano e alertas");
    await expect(page).toHaveTitle("Plano e alertas · JFA · BBDC Monitor");
    await expect(page.locator("#conteudo")).toBeFocused();
  });

  test("'Mais' agrupa Notícias, Histórico e Configurações no celular", async ({ page }, info) => {
    test.skip(info.project.name !== "mobile", "item só existe na barra inferior");
    await page.goto("/historico");
    const nav = await visibleNav(page);
    await expect(nav.getByRole("link", { name: "Mais" })).toHaveAttribute("aria-current", "page");
    // Com a Posição na barra (ticket 36), Notícias passou para “Mais” (decisão do investidor, 10/11/2026).
    await expect(nav.getByRole("link")).toHaveText(["Início", "Posição", "Ativo", "Plano", "Mais"]);
    await page.goto("/noticias");
    await expect(nav.getByRole("link", { name: "Mais" })).toHaveAttribute("aria-current", "page");
    await page.goto("/mais");
    await expect(page.getByRole("link", { name: /^Notícias/ })).toBeVisible();
    await page.goto("/mais");
    await page.getByRole("link", { name: /^Configurações/ }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Configurações");
  });

  test("fronteira do RNF-05: barra inferior até 1023 px, sidebar a partir de 1024 px", async ({ page }) => {
    const shown = async () => (await visibleNav(page)).getByRole("link").count();
    await page.setViewportSize({ width: 1023, height: 800 });
    await page.goto("/");
    expect(await shown()).toBe(5);
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect.poll(shown).toBe(7); // Posição entrou na sidebar (ticket 36)
  });

  // RNF-05: todas as larguras listadas, todas as telas.
  for (const width of [320, 360, 375, 390, 430, 768, 1024, 1280, 1440, 1920]) {
    test(`sem rolagem horizontal em ${width} px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      for (const route of routes) {
        await page.goto(route.path);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(route.title);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, route.path).toBeLessThanOrEqual(0);
      }
    });
  }
});

test.describe("marca JFA", () => {
  test("selo JFA visível no menu (sidebar ou barra do celular) e aba com a marca", async ({ page }) => {
    await page.goto("/");
    const seal = page.getByTestId("brand-seal").locator("visible=true");
    await expect(seal).toHaveText("JFA");
    await expect(page).toHaveTitle("Início · JFA · BBDC Monitor");
  });

  test("favicon SVG, ícone da Apple e manifest com os ícones do selo", async ({ page, request }) => {
    await page.goto("/");
    await expect(page.locator('link[rel="icon"][type="image/svg+xml"]')).toHaveAttribute("href", "/favicon.svg");
    await expect(page.locator('link[rel="icon"][sizes="32x32"]')).toHaveAttribute("href", "/favicon.ico");
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute("href", "/apple-touch-icon.png");
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute("href", "/manifest.webmanifest");

    const manifest = (await (await request.get("/manifest.webmanifest")).json()) as { name: string; short_name: string; icons: Array<{ src: string; sizes: string; purpose?: string }> };
    expect(manifest).toMatchObject({ name: "JFA · BBDC Monitor", short_name: "BBDC Monitor" });
    expect(manifest.icons.map((i) => `${i.sizes} ${i.purpose ?? "any"}`)).toEqual(["192x192 any", "512x512 any", "512x512 maskable"]);
    for (const path of ["/favicon.svg", "/favicon.ico", "/apple-touch-icon.png", ...manifest.icons.map((i) => i.src)]) {
      const response = await request.get(path);
      expect(response.status(), path).toBe(200);
      expect((await response.body()).length, path).toBeGreaterThan(200);
    }
  });
});

test.describe("tema", () => {
  test("automático é o padrão (segue o sistema); setas trocam o tema e a escolha sobrevive ao recarregar", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "dark" });
    await page.goto("/configuracoes");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "dark");

    const auto = page.getByRole("radio", { name: "Automático" });
    await expect(auto).toBeChecked();
    await auto.focus();
    await page.keyboard.press("ArrowRight"); // grupo nativo: do último volta ao primeiro
    await expect(page.getByRole("radio", { name: "Escuro" })).toBeChecked();
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("radio", { name: "Claro" })).toBeChecked();
    await expect(html).toHaveAttribute("data-theme", "light");
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", "#f4f4f2");

    await page.reload();
    await expect(html).toHaveAttribute("data-theme", "light");
    await expect(page.getByRole("radio", { name: "Claro" })).toBeChecked();
  });

  test("'Automático' segue o sistema e reage à mudança", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" });
    await setStoredTheme(page, "system");
    await page.goto("/configuracoes");
    const html = page.locator("html");
    await expect(html).toHaveAttribute("data-theme", "light");
    await page.emulateMedia({ colorScheme: "dark" });
    await expect(html).toHaveAttribute("data-theme", "dark");
  });

  test("o foco do grupo de tema é visível", async ({ page }) => {
    await page.goto("/configuracoes");
    await page.getByRole("radio", { name: "Escuro" }).focus();
    await page.keyboard.press("ArrowRight");
    const label = page.locator("label", { has: page.getByRole("radio", { name: "Claro" }) });
    await expect(label).toHaveCSS("outline-style", "solid");
  });
});

test.describe("movimento", () => {
  test("prefers-reduced-motion zera transições e animações", async ({ page }) => {
    const nav = async () => (await visibleNav(page)).getByRole("link").first();
    await page.goto("/");
    await expect(await nav()).toHaveCSS("transition-duration", "0.18s");

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(await nav()).toHaveCSS("transition-duration", "0s");
    // O esqueleto de carregamento também para.
    await page.route("**/api/v1/health", () => undefined); // nunca responde: fica em "carregando"
    await page.reload();
    await expect(page.locator(".animate-pulse").first()).toHaveCSS("animation-duration", "0s");
  });
});

test.describe("acessibilidade (axe, WCAG 2.2 AA)", () => {
  for (const theme of ["dark", "light"] as const) {
    for (const route of routes) {
      test(`${route.path} no tema ${theme}`, async ({ page }) => {
        await setStoredTheme(page, theme);
        await page.goto(route.path);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(route.title);
        if (route.path === "/") await expect(page.getByText("Sim", { exact: true })).toBeVisible();
        const results = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"])
          .analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
      });
    }
  }

  test("estado de erro também passa no axe", async ({ page }) => {
    await page.route("**/api/v1/health", (route) => route.fulfill({ status: 502, body: "Bad Gateway" }));
    await page.goto("/");
    await expect(page.getByRole("alert")).toContainText("A API não respondeu.");
    await expect(page.getByRole("button", { name: "Verificar de novo" })).toBeVisible();
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations).toEqual([]);
  });
});
