import { describe, expect, it } from "vitest";
import { CONNECTION_LAG_LIMIT_MS, connectionLagMs, isConnectionLagging, liveAgeSeconds } from "./live.js";

// Idade “viva” (ADR-0006): a idade que o servidor calculou + o tempo desde que a tela recebeu a resposta. Relógio da tela.
const received = Date.parse("2026-11-11T16:01:26.000Z"); // resposta chegou às 13:01:26 (SP)

describe("liveAgeSeconds — a idade nunca congela entre uma resposta e outra", () => {
  it("logo que chega: a idade do servidor (8 s)", () => {
    expect(liveAgeSeconds(8, received, received)).toBe(8);
  });

  it("sem resposta nova por 52 s: 8 + 52 = 60 s (vira “há 1 min”, nunca fica “há 8 s”)", () => {
    expect(liveAgeSeconds(8, received, received + 52_000)).toBe(60);
  });

  it("relógio da tela atrás do da resposta (celular adiantado/atrasado): nunca diminui a idade do servidor", () => {
    expect(liveAgeSeconds(8, received, received - 3_000)).toBe(8);
  });

  it("sem resposta ainda (`updatedAt` 0): a idade do servidor, sem somar o tempo desde 1970", () => {
    expect(liveAgeSeconds(8, 0, received)).toBe(8);
  });
});

describe("isConnectionLagging — aviso “Sem conexão” quando as consultas de 2 s param de responder", () => {
  it("limite = 10 s (5 ciclos de 2 s)", () => {
    expect(CONNECTION_LAG_LIMIT_MS).toBe(10_000);
  });

  it("9,9 s sem resposta ⇒ ainda não avisa; 10,1 s ⇒ avisa", () => {
    expect(isConnectionLagging(received, received + 9_900)).toBe(false);
    expect(isConnectionLagging(received, received + 10_100)).toBe(true);
  });

  it("nunca respondeu (`updatedAt` 0) ⇒ não é “perda de conexão” (a tela mostra carregando/erro)", () => {
    expect(isConnectionLagging(0, received)).toBe(false);
    expect(connectionLagMs(0, received)).toBe(0);
  });
});
