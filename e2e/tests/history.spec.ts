import AxeBuilder from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { createTransactionResponseSchema, ledgerPlanSchema, reverseTransactionResponseSchema, type CreateTransactionInput } from "@bbdc/contracts";
import { expect, mockLedger, seedTransactions, sessionOk, test } from "./fixtures.js";

// Ticket 11: formulário → conferência (calculada pelo servidor) → registrar; estorno com motivo. Dados sintéticos, API mockada.

const plan = ledgerPlanSchema.parse({
  before: { symbol: "BBDC3", quantity: 40, actualTotalCost: "508.40", averageCost: "12.71", realizedPnl: "0.00", incomeReceived: "0.00" },
  after: { symbol: "BBDC3", quantity: 75, actualTotalCost: "982.30", averageCost: "13.10", realizedPnl: "0.00", incomeReceived: "0.00" },
  realizedPnl: null,
  cashEffect: "-473.90",
  cashBefore: "486.56",
  cashAfter: "12.66",
});

const created = createTransactionResponseSchema.parse({
  ...plan,
  transaction: {
    id: "5a1e2b3c-4d5e-4f60-8a7b-9c0d1e2f3a4b",
    type: "BUY",
    symbol: "BBDC3",
    market: "FRACIONARIO",
    executionSymbol: "BBDC3F",
    quantity: 35,
    unitPrice: "13.54",
    fees: "0.00",
    totalAmount: "473.90",
    tradeDate: "2026-11-11",
    executedAt: "2026-11-11T13:05:30.000Z",
    note: null,
    createdAt: "2026-11-11T13:40:00.000Z",
    cashEffect: "-473.90",
    reversal: null,
  },
});

/** Dinheiro aparece com espaço inquebrável ("R$ 13,10"). */
const brl = (text: string) => new RegExp(text.replace("R$ ", "R\\$\\s").replace(/[+−]/, (s) => `\\${s}`));

async function fillRealBuy(page: Page) {
  await page.getByLabel("Tipo de lançamento").selectOption("BUY");
  await page.getByRole("radio", { name: "Fracionário (BBDC3F)" }).check();
  await page.getByLabel("Pregão").fill("2026-11-11");
  await page.getByLabel(/Horário da execução/).fill("10:05:30");
  await page.getByLabel("Quantidade de ações").fill("35");
  await page.getByLabel(/Preço por ação/).fill("13,54");
  await page.getByLabel(/Taxas/).fill("0,00");
  await page.getByLabel("Valor total pago (com taxas)").fill("473,90");
}

test.describe("Histórico — lançamentos (ticket 11)", () => {
  test("compra real de 11/11: confere 40 → 75, médio R$ 12,71 → R$ 13,10, caixa R$ 486,56 → R$ 12,66 e registra com Idempotency-Key e CSRF", async ({ page }) => {
    const previews: unknown[] = [];
    const posts: Array<{ body: CreateTransactionInput; headers: Record<string, string> }> = [];
    await page.route("**/api/v1/transactions/preview", async (route) => {
      previews.push(route.request().postDataJSON());
      await route.fulfill({ json: plan });
    });
    await page.route("**/api/v1/transactions", async (route) => {
      posts.push({ body: route.request().postDataJSON() as CreateTransactionInput, headers: route.request().headers() });
      await route.fulfill({ status: 201, json: created });
    });
    await page.goto("/historico");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Histórico");
    await expect(page.getByText("O app nunca envia ordem.", { exact: false })).toBeVisible();
    // O lançamento inicial está no histórico, sem efeito de caixa (o saldo de abertura já veio sem ele).
    await expect(page.getByRole("heading", { name: "Compra · 40 BBDC3F" })).toBeVisible();

    await fillRealBuy(page);
    await page.getByRole("button", { name: "Conferir antes de registrar" }).click();

    const review = page.getByRole("region", { name: /Confira: compra de 35 BBDC3F em 11\/11\/2026/ });
    await expect(review).toBeVisible();
    const table = review.getByRole("table", { name: "Posição antes e depois do lançamento" });
    await expect(table.getByRole("row", { name: /Quantidade/ })).toHaveText(/Quantidade\s*40\s*75/);
    await expect(table.getByRole("row", { name: /Preço médio/ })).toContainText(brl("R$ 12,71"));
    await expect(table.getByRole("row", { name: /Preço médio/ })).toContainText(brl("R$ 13,10"));
    await expect(table.getByRole("row", { name: /Saldo não aplicado/ })).toContainText(brl("R$ 12,66"));
    await expect(table.getByRole("row", { name: /Efeito no caixa/ })).toContainText(brl("−R$ 473,90"));
    await expect(review).toContainText("Nada foi gravado ainda.");
    expect(posts).toHaveLength(0);
    expect(await new AxeBuilder({ page }).analyze().then((r) => r.violations)).toEqual([]);

    await review.getByRole("button", { name: "Registrar lançamento" }).click();

    await expect(page.getByRole("status").filter({ hasText: "Compra de 35 BBDC3F registrada." })).toBeVisible();
    expect(previews).toHaveLength(1);
    expect(posts).toHaveLength(1);
    expect(posts[0]?.body).toEqual({
      type: "BUY",
      market: "FRACIONARIO",
      quantity: 35,
      unitPrice: "13.54",
      fees: "0.00",
      totalAmount: "473.90",
      tradeDate: "2026-11-11",
      executedAt: "2026-11-11T10:05:30-03:00",
      note: null,
    });
    expect(posts[0]?.headers["idempotency-key"]).toMatch(/^[0-9a-f-]{36}$/);
    expect(posts[0]?.headers["x-csrf-token"]).toBe(sessionOk.csrfToken);
  });

  test("o servidor recusa (422): a mensagem em pt-BR aparece e nada é registrado", async ({ page }) => {
    let posted = 0;
    await page.route("**/api/v1/transactions/preview", (route) =>
      route.fulfill({
        status: 422,
        contentType: "application/problem+json",
        json: { type: "about:blank", title: "Total não confere", status: 422, detail: "35 × R$ 13,54 + taxas R$ 0,14 = R$ 474,04, mas o total informado é R$ 473,90.", correlationId: "e2e-0001" },
      }),
    );
    await page.route("**/api/v1/transactions", (route) => {
      posted += 1;
      return route.fulfill({ status: 201, json: created });
    });
    await page.goto("/historico");

    await fillRealBuy(page);
    await page.getByLabel(/Taxas/).fill("0,14");
    await page.getByRole("button", { name: "Conferir antes de registrar" }).click();

    await expect(page.getByRole("alert")).toContainText("R$ 474,04");
    await expect(page.getByRole("button", { name: "Registrar lançamento" })).toHaveCount(0);
    expect(posted).toBe(0);
  });

  test("valor digitado errado: avisa na tela e não pergunta nada ao servidor", async ({ page }) => {
    let previews = 0;
    await page.route("**/api/v1/transactions/preview", (route) => {
      previews += 1;
      return route.fulfill({ json: plan });
    });
    await page.goto("/historico");

    await fillRealBuy(page);
    await page.getByLabel("Valor total pago (com taxas)").fill("473,9x");
    await page.getByRole("button", { name: "Conferir antes de registrar" }).click();

    await expect(page.getByRole("alert")).toContainText("use o formato 473,90");
    expect(previews).toBe(0);
  });

  test("lançamento inicial não oferece estorno (o caixa de abertura já veio sem ele)", async ({ page }) => {
    await page.goto("/historico");

    await expect(page.getByRole("heading", { name: "Compra · 40 BBDC3F" })).toBeVisible();
    await expect(page.getByText("Lançamento inicial: não se estorna aqui", { exact: false })).toBeVisible();
    await expect(page.getByRole("button", { name: /^Estornar/ })).toHaveCount(0);
  });

  test("estorno pede motivo, manda só o motivo e nunca apaga o lançamento", async ({ page }) => {
    const reversals: unknown[] = [];
    const seed = created.transaction;
    await mockLedger(page, { data: [created.transaction, ...seedTransactions.data], nextCursor: null });
    await page.route(`**/api/v1/transactions/${seed.id}/reversal`, async (route) => {
      reversals.push(route.request().postDataJSON());
      await route.fulfill({
        status: 201,
        json: reverseTransactionResponseSchema.parse({
          ...plan,
          before: plan.after,
          after: plan.before,
          cashEffect: "473.90",
          cashBefore: "12.66",
          cashAfter: "486.56",
          transaction: { ...seed, reversal: { id: "6b2f3c4d-5e6f-4a70-8b8c-9d0e1f2a3b4c", reason: "teste de estorno", createdAt: "2026-11-11T13:45:00.000Z" } },
        }),
      });
    });
    await page.goto("/historico");

    await page.getByRole("button", { name: "Estornar: Compra · 35 BBDC3F" }).click();
    const confirm = page.getByRole("button", { name: "Confirmar estorno" });
    await expect(confirm).toBeDisabled(); // sem motivo, não estorna
    await page.getByLabel("Motivo do estorno").fill("teste de estorno");
    await expect(page.getByText("O lançamento não é apagado", { exact: false })).toBeVisible();
    await confirm.click();

    await expect.poll(() => reversals).toEqual([{ reason: "teste de estorno" }]);
  });

  test("nenhum botão de ordem e nenhum “ao vivo” no Histórico", async ({ page }) => {
    await page.goto("/historico");

    await expect(page.getByRole("heading", { name: "Como o caixa mudou?" })).toBeVisible();
    await expect(page.getByRole("button", { name: /negociar|comprar|vender|enviar ordem/i })).toHaveCount(0);
    await expect(page.locator("body")).not.toContainText(/ao vivo|tempo real/i);
    expect(await new AxeBuilder({ page }).analyze().then((r) => r.violations)).toEqual([]);
  });
});

// Sessão 17 (12/11/2026): aviso de caixa negativo — só avisa (valor + contexto), nunca bloqueia nem corrige o caixa.
test.describe("Aviso de caixa negativo", () => {
  const withCash = (cashAfter: string) => ledgerPlanSchema.parse({ ...plan, cashAfter });
  async function review(page: Page, cashAfter: string) {
    const posts: unknown[] = [];
    await page.route("**/api/v1/transactions/preview", (route) => route.fulfill({ json: withCash(cashAfter) }));
    await page.route("**/api/v1/transactions", async (route) => {
      posts.push(route.request().postDataJSON());
      await route.fulfill({ status: 201, json: { ...created, cashAfter } });
    });
    await page.goto("/historico");
    await fillRealBuy(page);
    await page.getByRole("button", { name: "Conferir antes de registrar" }).click();
    await expect(page.getByRole("region", { name: /Confira: compra de 35 BBDC3F/ })).toBeVisible();
    return posts;
  }

  test("conferência com caixa negativo: avisa com o valor, diz que não é perda de mercado e NÃO impede o registro", async ({ page }) => {
    const posts = await review(page, "-461.24");
    const notice = page.getByRole("alert").filter({ hasText: "saldo não aplicado fica negativo" });
    await expect(notice).toBeVisible();
    await expect(notice).toContainText(brl("−R$ 461,24"));
    await expect(notice).toContainText("Não é perda de mercado");
    await expect(page.getByTestId("negative-cash")).toHaveCount(1); // um aviso só, sem duplicar
    await page.getByRole("button", { name: "Registrar lançamento" }).click();
    await expect.poll(() => posts.length).toBe(1);
    expect(await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze().then((r) => r.violations)).toEqual([]);
  });

  for (const cashAfter of ["0.00", "12.66"]) {
    test(`conferência com caixa ${cashAfter}: nenhum aviso`, async ({ page }) => {
      await review(page, cashAfter);
      await expect(page.getByTestId("negative-cash")).toHaveCount(0);
    });
  }
});
