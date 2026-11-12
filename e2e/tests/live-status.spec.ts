import type { Page } from "@playwright/test";
import { expect, mockBars, mockPortfolio, portfolioWithMt5Quote, barsToday, test } from "./fixtures.js";

// Bloco 1 (11/11/2026): a tela nunca mostra dado velho com cara de novo. A idade do negócio continua contando entre as
// respostas, e se a API para de responder por mais de 10 s aparece “Sem conexão” com o horário da última resposta.
// Relógio simulado do Playwright: o tempo avança sem esperar de verdade.

const offline = (page: Page) => page.locator("[role=status]").filter({ hasText: "Sem conexão." });
const ageIn = (text: string | null) => Number(/há (\d+) s/.exec(text ?? "")?.[1] ?? NaN);

test.describe("frescor na tela: idade viva e aviso de conexão", () => {
  test("Posição: API sem resposta por 12 s ⇒ “Sem conexão” e a idade sobe; a API volta ⇒ o aviso some sem F5", async ({ page }) => {
    await page.clock.install();
    await mockPortfolio(page, portfolioWithMt5Quote); // negócio com 2 s de idade no servidor
    await page.goto("/posicao");
    const provenance = page.getByTestId("position-provenance");
    await expect(provenance).toContainText(/há \d+ s/);
    const before = ageIn(await provenance.textContent());
    await expect(offline(page)).toHaveCount(0);

    await page.route("**/api/v1/portfolio", (route) => route.abort("connectionrefused"));
    await page.clock.fastForward(12_000);

    await expect(offline(page)).toContainText("O servidor não responde há");
    await expect(offline(page)).toContainText("Os números abaixo são da última resposta");
    expect(ageIn(await provenance.textContent())).toBeGreaterThanOrEqual(before + 10);
    // Região viva (role=status): o leitor de tela só ouve o texto estável; o contador “há N s” muda a cada 1 s e fica fora
    // da árvore acessível, senão seria anunciado a cada segundo (revisão de 12/11/2026).
    const spoken = await offline(page).ariaSnapshot();
    expect(spoken).toContain("O servidor não responde");
    expect(spoken).not.toMatch(/há \d/);

    await page.unroute("**/api/v1/portfolio");
    await mockPortfolio(page, portfolioWithMt5Quote);
    await page.clock.fastForward(4_000);

    await expect(offline(page)).toHaveCount(0);
    expect(ageIn(await provenance.textContent())).toBeLessThan(before + 10);
  });

  test("Ativo: incremento de 2 s sem resposta por 12 s ⇒ “Sem conexão” e “negócio … há N s” sobe; volta sozinho", async ({ page }) => {
    await page.clock.install();
    await page.goto("/ativo");
    const provenance = page.getByTestId("quote-provenance");
    await expect(provenance).toContainText(/há \d+ s/);
    const before = ageIn(await provenance.textContent());

    await page.route("**/api/v1/bars**", (route) => route.abort("connectionrefused"));
    await page.clock.fastForward(12_000);

    await expect(offline(page)).toContainText("O servidor não responde há");
    expect(ageIn(await provenance.textContent())).toBeGreaterThanOrEqual(before + 10);

    await page.unroute("**/api/v1/bars**");
    await mockBars(page, barsToday);
    await page.clock.fastForward(4_000);

    await expect(offline(page)).toHaveCount(0);
  });

  test("textos P1: Conselheiro igual na Início e na Posição (sem “ticket 14”), procedência “negócio” com (i) de “atrasado”", async ({ page }) => {
    await mockPortfolio(page, portfolioWithMt5Quote);
    const text = "As faixas do plano (risco, compra e venda) ainda não são conferidas pelo app; sem avaliação, nenhuma movimentação é sugerida.";

    await page.goto("/");
    await expect(page.getByRole("region", { name: "O que o plano diz hoje?" })).toContainText(text);
    await page.goto("/posicao");
    await expect(page.getByRole("region", { name: "Conselheiro JFA" })).toContainText(text);
    await expect(page.locator("body")).not.toContainText("ticket 14");
    await expect(page.locator("body")).not.toContainText("horário do tick");
    await expect(page.getByTestId("position-provenance")).toContainText(/negócio \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2} · há \d+ s · atrasado/);
    await page.getByTestId("position-provenance").getByRole("button", { name: "O que significa “atrasado”" }).click();
    await expect(page.getByRole("dialog")).toContainText("não é a idade do preço");
  });

  test("rodapé do gráfico sem “·” solto no começo de linha (celular)", async ({ page }) => {
    await page.goto("/ativo");
    const footer = page.getByText("arraste para ver mais", { exact: true }).locator("..");

    await expect(footer).toContainText("último candle");
    expect(await footer.innerText()).not.toMatch(/(^|\n)\s*·/);
  });
});

