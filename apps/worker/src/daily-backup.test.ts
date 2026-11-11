import { homedir } from "node:os";
import { join } from "node:path";
import { B3_CALENDAR } from "@bbdc/domain";
import { describe, expect, it } from "vitest";
import { DailyBackup } from "./daily-backup.js";

const sp = (date: string, time: string) => new Date(`${date}T${time}:00.000-03:00`);
const silentLog = { info: () => undefined, warn: () => undefined, error: () => undefined };

function setup({ last = null as string | null, fail = false, failure = new Error("pg_dump no contêiner falhou (código 1)") } = {}) {
  const runs: Array<{ status: string; error: string | null; details: unknown }> = [];
  let backups = 0;
  let lookups = 0;
  const job = new DailyBackup({
    calendar: B3_CALENDAR,
    lastBackedUpSession: () => {
      lookups += 1;
      return Promise.resolve(last);
    },
    backup: () => {
      backups += 1;
      return fail ? Promise.reject(failure) : Promise.resolve({ file: "bbdc_dev_2026-11-10_18-30-00.dump", sizeBytes: 81_920 });
    },
    recordRun: (run) => {
      runs.push({ status: run.status, error: run.error, details: run.details });
      return Promise.resolve();
    },
    log: silentLog,
  });
  return { job, runs, backups: () => backups, lookups: () => lookups };
}

describe("DailyBackup — backup automático depois de cada pregão (ticket 29, bloco 0)", () => {
  it("às 18:30 faz o backup do pregão de 10/11 e registra no job_runs o pregão e o arquivo", async () => {
    const { job, runs, backups } = setup({ last: "2026-11-09" });

    await expect(job.runIfDue(sp("2026-11-10", "18:30"))).resolves.toEqual({ kind: "backed-up", sessionDate: "2026-11-10" });

    expect(backups()).toBe(1);
    expect(runs).toEqual([{ status: "succeeded", error: null, details: { sessionDate: "2026-11-10", trigger: "worker", file: "bbdc_dev_2026-11-10_18-30-00.dump", sizeBytes: 81_920 } }]);
  });

  it("antes de fechamento + 30 min não faz nada; com o pregão já copiado também não (consulta o job_runs uma vez só)", async () => {
    const early = setup({ last: "2026-11-09" });
    await expect(early.job.runIfDue(sp("2026-11-10", "18:29"))).resolves.toEqual({ kind: "idle" });
    expect(early.backups()).toBe(0);

    const done = setup({ last: "2026-11-10" });
    await done.job.runIfDue(sp("2026-11-10", "18:31"));
    await done.job.runIfDue(sp("2026-11-10", "18:32"));
    expect(done.backups()).toBe(0);
    expect(done.lookups()).toBe(1);
  });

  it("PC desligado depois do pregão: na manhã seguinte copia o pregão anterior, uma vez", async () => {
    const { job, backups } = setup({ last: "2026-11-09" });

    await expect(job.runIfDue(sp("2026-11-11", "09:00"))).resolves.toEqual({ kind: "backed-up", sessionDate: "2026-11-10" });
    await job.runIfDue(sp("2026-11-11", "09:01"));

    expect(backups()).toBe(1);
  });

  it("falha (Docker parado): registra uma vez por pregão e tenta de novo só depois de 30 min", async () => {
    const { job, runs, backups } = setup({ fail: true });

    await expect(job.runIfDue(sp("2026-11-10", "18:30"))).resolves.toEqual({ kind: "failed", sessionDate: "2026-11-10" });
    await expect(job.runIfDue(sp("2026-11-10", "18:59"))).resolves.toEqual({ kind: "idle" });
    await job.runIfDue(sp("2026-11-10", "19:00"));

    expect(backups()).toBe(2);
    expect(runs).toEqual([
      { status: "failed", error: "Backup do pregão de 10/11/2026 não feito: pg_dump no contêiner falhou (código 1). Nova tentativa em 30 min; ou rode pnpm db:backup.", details: { sessionDate: "2026-11-10", trigger: "worker" } },
    ]);
  });

  it("erro com caminho de arquivo não leva a pasta pessoal do Windows para o job_runs nem para o log (spec 080: sem PII)", async () => {
    const partial = join(homedir(), "Documents", "BBDC_BACKUPS", "bbdc_dev_2026-11-10_18-30-00.dump.partial");
    const { job, runs } = setup({ fail: true, failure: new Error(`ENOSPC: no space left on device, write '${partial}'`) });

    await job.runIfDue(sp("2026-11-10", "18:30"));

    expect(runs[0]?.error).toContain(join("~", "Documents", "BBDC_BACKUPS", "bbdc_dev_2026-11-10_18-30-00.dump.partial"));
    expect(runs[0]?.error).not.toContain(homedir());
  });
});
