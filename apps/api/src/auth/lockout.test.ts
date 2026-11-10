import { describe, expect, it } from "vitest";
import { lockoutAfter } from "./lockout.js";

// Decisão do investidor (10/11/2026): 5 tentativas por minuto e, se continuar errando, espera crescente de 1 a 15 min.
describe("lockoutAfter — espera progressiva depois de senhas erradas seguidas", () => {
  it.each([
    [0, 0],
    [4, 0],
    [5, 60],
    [6, 120],
    [7, 240],
    [8, 480],
    [9, 900],
    [30, 900],
  ])("%i erros seguidos ⇒ %i s de espera", (failures, seconds) => {
    expect(lockoutAfter(failures)).toBe(seconds * 1000);
  });
});
