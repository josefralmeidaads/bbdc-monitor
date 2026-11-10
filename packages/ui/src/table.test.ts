import { describe, expect, it } from "vitest";
import { compareDecimal, pageWindow, sortRows } from "./table.js";

describe("compareDecimal — ordena string decimal sem float (DR-01)", () => {
  it.each([
    ["13.48", "13.5", -1],
    ["13.50", "13.5", 0],
    ["9.99", "10.00", -1],
    ["-0.50", "0.10", -1],
    ["-1.20", "-1.10", -1],
    ["25000", "100", 1],
    ["0012.30", "12.3", 0],
    ["-0.00", "0", 0],
  ] as const)("%s × %s ⇒ %i", (a, b, expected) => {
    expect(Math.sign(compareDecimal(a, b))).toBe(expected);
    expect(Math.sign(compareDecimal(b, a))).toBe(expected === 0 ? 0 : -expected);
  });
});

describe("sortRows — estável, não muda a lista original", () => {
  const rows = [{ v: "2" }, { v: "10" }, { v: "1" }, { v: "10" }] as const;
  const byV = (a: { v: string }, b: { v: string }) => compareDecimal(a.v, b.v);

  it("crescente e decrescente", () => {
    expect(sortRows(rows, byV, "asc").map((r) => r.v)).toEqual(["1", "2", "10", "10"]);
    expect(sortRows(rows, byV, "desc").map((r) => r.v)).toEqual(["10", "10", "2", "1"]);
    expect(rows.map((r) => r.v)).toEqual(["2", "10", "1", "10"]);
  });

  it("empate mantém a ordem de chegada nos dois sentidos", () => {
    const tied = [{ v: "1", id: "a" }, { v: "1", id: "b" }];
    expect(sortRows(tied, byV, "asc").map((r) => r.id)).toEqual(["a", "b"]);
    expect(sortRows(tied, byV, "desc").map((r) => r.id)).toEqual(["a", "b"]);
  });
});

describe("pageWindow — faixa da página (rodapé “1–20 de 250”)", () => {
  it.each([
    [250, 0, 20, { from: 0, to: 20, pages: 13, page: 0 }],
    [250, 12, 20, { from: 240, to: 250, pages: 13, page: 12 }],
    [250, 99, 20, { from: 240, to: 250, pages: 13, page: 12 }], // página além do fim volta para a última
    [4, 0, 20, { from: 0, to: 4, pages: 1, page: 0 }],
    [0, 0, 20, { from: 0, to: 0, pages: 1, page: 0 }],
  ] as const)("%i linhas, página %i, %i por página", (total, page, size, expected) => {
    expect(pageWindow(total, page, size)).toEqual(expected);
  });
});
