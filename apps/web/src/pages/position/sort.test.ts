import type { HoldingDto } from "@bbdc/contracts";
import { describe, expect, it } from "vitest";
import { sortHoldings } from "./sort.js";

const holding = (symbol: string, marketValue: string | null, grossPnlPct: string | null): HoldingDto => ({
  symbol,
  quantity: 1,
  actualTotalCost: "1.00",
  averageCost: "1.00",
  realizedPnl: "0.00",
  incomeReceived: "0.00",
  mark: null,
  marketValue,
  grossPnl: null,
  grossPnlPct,
  day: null,
});

const symbols = (list: readonly HoldingDto[]) => list.map((h) => h.symbol);

describe("sortHoldings — “Ordenar” da tela Posição", () => {
  // Decimais como texto (nunca `number`): "1000.00" > "999.99" e "-2.00" < "-1.50".
  const list = [holding("ITUB4", "999.99", "-1.50"), holding("BBDC3", "1000.00", "4.41"), holding("PETR4", null, null), holding("ABEV3", "80.50", "-2.00")];

  it("maior posição primeiro; sem cotação vai para o fim", () => {
    expect(symbols(sortHoldings(list, "position"))).toEqual(["BBDC3", "ITUB4", "ABEV3", "PETR4"]);
  });

  it("maior resultado (%) primeiro; sem cotação vai para o fim", () => {
    // +4,41% · −1,50% · −2,00% · sem cotação
    expect(symbols(sortHoldings(list, "result"))).toEqual(["BBDC3", "ITUB4", "ABEV3", "PETR4"]);
  });

  it("resultado negativo maior fica antes do mais negativo", () => {
    expect(symbols(sortHoldings([holding("A", "1.00", "-2.00"), holding("B", "1.00", "-1.50")], "result"))).toEqual(["B", "A"]);
  });

  it("ticker de A a Z", () => {
    expect(symbols(sortHoldings(list, "symbol"))).toEqual(["ABEV3", "BBDC3", "ITUB4", "PETR4"]);
  });

  it("não altera a lista recebida (o React Query guarda a original)", () => {
    const before = symbols(list);
    sortHoldings(list, "symbol");
    expect(symbols(list)).toEqual(before);
  });
});
