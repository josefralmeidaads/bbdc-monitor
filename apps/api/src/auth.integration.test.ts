import { sessionResponseSchema } from "@bbdc/contracts";
import { prepareTestDatabase, type Database } from "@bbdc/database";
import { hash } from "@node-rs/argon2";
import type { FastifyInstance } from "fastify";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { SESSION_COOKIE as COOKIE } from "./auth/plugin.js";
import { TEST_PASSWORD as PASSWORD, testDatabaseUrl } from "./test-support.js";

describe("login single-user, sessão e CSRF (ticket 19, spec 080)", () => {
  let database: Database;
  let app: FastifyInstance;
  let clock: Date;

  beforeEach(async () => {
    database = await prepareTestDatabase(testDatabaseUrl());
    clock = new Date("2026-11-10T13:00:00.000Z");
    await database.setPasswordHash(await hash(PASSWORD), clock);
    app = await buildApp({ database, now: () => clock });
  });

  afterEach(async () => {
    await app?.close();
    await database?.close();
  });

  const login = (password: string) => app.inject({ method: "POST", url: "/api/v1/auth/login", payload: { password } });
  const cookieOf = (response: Awaited<ReturnType<typeof login>>) => {
    const raw = ([] as string[]).concat(response.headers["set-cookie"] ?? []).find((c) => c.startsWith(`${COOKIE}=`));
    return raw ? raw.split(";")[0]! : "";
  };

  it("sem sessão, carteira e barras respondem 401 em problem+json; /health continua aberto", async () => {
    for (const url of ["/api/v1/portfolio", "/api/v1/bars", "/api/v1/auth/session"]) {
      const response = await app.inject({ method: "GET", url });
      expect(response.statusCode, url).toBe(401);
      expect(response.headers["content-type"]).toContain("application/problem+json");
      expect(response.body).not.toMatch(/508|12\.71|holdings/);
    }
    expect((await app.inject({ method: "GET", url: "/api/v1/health" })).statusCode).not.toBe(401);
  });

  it("senha certa ⇒ cookie HttpOnly, Secure, SameSite=Strict, Path=/, 30 dias; com ele a carteira abre", async () => {
    const response = await login(PASSWORD);

    expect(response.statusCode).toBe(200);
    const raw = ([] as string[]).concat(response.headers["set-cookie"] ?? []).join("\n");
    expect(raw).toMatch(new RegExp(`${COOKIE}=[A-Za-z0-9_-]{43};`));
    expect(raw).toMatch(/HttpOnly/i);
    expect(raw).toMatch(/Secure/i);
    expect(raw).toMatch(/SameSite=Strict/i);
    expect(raw).toMatch(/Path=\//);
    expect(raw).toMatch(/Max-Age=2592000/);
    const body = sessionResponseSchema.parse(response.json());
    expect(body.expiresAt).toBe("2026-12-10T13:00:00.000Z");
    expect(response.body).not.toContain(PASSWORD);

    const portfolio = await app.inject({ method: "GET", url: "/api/v1/portfolio", headers: { cookie: cookieOf(response) } });
    expect(portfolio.statusCode).toBe(200);
  });

  it("senha errada ⇒ 401 com mensagem genérica, sem cookie e sem dizer se a senha existe", async () => {
    const response = await login("errada");

    expect(response.statusCode).toBe(401);
    expect(response.headers["set-cookie"]).toBeUndefined();
    expect(response.json()).toMatchObject({ title: "Não foi possível entrar", detail: "Senha incorreta ou acesso pausado. Tente de novo." });
  });

  it("5 erros seguidos ⇒ 429 genérico, nem a senha certa entra; depois de 1 min volta a aceitar", async () => {
    for (let i = 0; i < 5; i++) expect((await login("errada")).statusCode).toBe(401);

    const blocked = await login(PASSWORD);
    expect(blocked.statusCode).toBe(429);
    expect(blocked.headers["set-cookie"]).toBeUndefined();

    // 1 min depois (app novo: o limite por IP do plugin conta no relógio real) a senha certa volta a entrar.
    clock = new Date(clock.getTime() + 61_000);
    await app.close();
    app = await buildApp({ database, now: () => clock });
    expect((await login(PASSWORD)).statusCode).toBe(200);
  });

  it("limite de 5 tentativas por minuto por IP (spec 080): a 6ª responde 429 em pt-BR, genérico", async () => {
    for (let i = 0; i < 5; i++) await login("errada");

    const sixth = await login("errada");

    expect(sixth.statusCode).toBe(429);
    expect(sixth.headers["content-type"]).toContain("application/problem+json");
    expect(sixth.json()).toMatchObject({ title: "Não foi possível entrar", detail: "Senha incorreta ou acesso pausado. Tente de novo." });
  });

  it("erros em paralelo contam todos (sem condição de corrida no contador)", async () => {
    await Promise.all(Array.from({ length: 5 }, () => login("errada")));

    const credential = await database.getCredential();
    expect(credential?.failedAttempts).toBe(5);
    expect(credential?.lockedUntil?.toISOString()).toBe("2026-11-10T13:01:00.000Z");
  });

  it("entrar de novo no mesmo aparelho encerra a sessão anterior (nada de sessão órfã)", async () => {
    const first = cookieOf(await login(PASSWORD));
    const second = await app.inject({ method: "POST", url: "/api/v1/auth/login", payload: { password: PASSWORD }, headers: { cookie: first } });

    expect(second.statusCode).toBe(200);
    expect((await app.inject({ method: "GET", url: "/api/v1/portfolio", headers: { cookie: first } })).statusCode).toBe(401);
    expect((await app.inject({ method: "GET", url: "/api/v1/portfolio", headers: { cookie: cookieOf(second) } })).statusCode).toBe(200);
  });

  it("mutação sem o token CSRF da sessão ⇒ 403; com o token ⇒ sai e a sessão morre", async () => {
    const response = await login(PASSWORD);
    const cookie = cookieOf(response);
    const { csrfToken } = sessionResponseSchema.parse(response.json());

    expect((await app.inject({ method: "POST", url: "/api/v1/auth/logout", headers: { cookie } })).statusCode).toBe(403);
    expect((await app.inject({ method: "POST", url: "/api/v1/auth/logout", headers: { cookie, "x-csrf-token": "x".repeat(43) } })).statusCode).toBe(403);

    const logout = await app.inject({ method: "POST", url: "/api/v1/auth/logout", headers: { cookie, "x-csrf-token": csrfToken } });
    expect(logout.statusCode).toBe(204);
    expect(([] as string[]).concat(logout.headers["set-cookie"] ?? []).join("")).toMatch(/Max-Age=0/);
    expect((await app.inject({ method: "GET", url: "/api/v1/portfolio", headers: { cookie } })).statusCode).toBe(401);
  });

  it("sessão de 30 dias renova com o uso e expira sem uso", async () => {
    const cookie = cookieOf(await login(PASSWORD));

    clock = new Date("2026-12-05T13:00:00.000Z"); // 25 dias depois: ainda vale e renova
    const renewed = sessionResponseSchema.parse((await app.inject({ method: "GET", url: "/api/v1/auth/session", headers: { cookie } })).json());
    expect(renewed.expiresAt).toBe("2027-01-04T13:00:00.000Z");

    clock = new Date("2027-01-04T13:00:01.000Z"); // 30 dias sem uso desde a renovação
    expect((await app.inject({ method: "GET", url: "/api/v1/portfolio", headers: { cookie } })).statusCode).toBe(401);
  });

  it("trocar a senha encerra todas as sessões abertas e zera a espera", async () => {
    const cookie = cookieOf(await login(PASSWORD));
    for (let i = 0; i < 5; i++) await login("errada");

    await database.setPasswordHash(await hash("outra-senha-forte-1"), clock);

    expect((await app.inject({ method: "GET", url: "/api/v1/portfolio", headers: { cookie } })).statusCode).toBe(401);
    // App novo: o limite por IP do plugin (5/min, relógio real) já foi gasto acima; o que importa é a espera do banco zerada.
    await app.close();
    app = await buildApp({ database, now: () => clock });
    expect((await login("outra-senha-forte-1")).statusCode).toBe(200);
  });

  it("login só aceita JSON (formulário de outro site não entra) e rejeita corpo inválido com 400", async () => {
    const form = await app.inject({ method: "POST", url: "/api/v1/auth/login", headers: { "content-type": "application/x-www-form-urlencoded" }, payload: `password=${PASSWORD}` });
    expect([400, 415]).toContain(form.statusCode);
    expect((await app.inject({ method: "POST", url: "/api/v1/auth/login", payload: { senha: PASSWORD } })).statusCode).toBe(400);
  });

  it("cabeçalhos de segurança no login: CSP sem nada carregável, nosniff, sem referrer, HSTS", async () => {
    const response = await login(PASSWORD);

    expect(response.headers["content-security-policy"]).toMatch(/default-src 'none'/);
    expect(response.headers["content-security-policy"]).toMatch(/frame-ancestors 'none'/);
    expect(response.headers).toMatchObject({ "x-content-type-options": "nosniff", "referrer-policy": "no-referrer" });
    expect(response.headers["strict-transport-security"]).toMatch(/max-age=\d+/);
    expect(response.headers["cache-control"]).toBe("no-store");
  });
});
