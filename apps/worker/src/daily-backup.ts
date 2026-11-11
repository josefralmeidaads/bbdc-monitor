import { homedir } from "node:os";
import type { JobRunDetails, JobRunRecord } from "@bbdc/database";
import { POST_SESSION_SETTLE_MS, settledSessions, type B3Calendar } from "@bbdc/domain";
import type { CollectorLog } from "./realtime-collector.js";

export interface DailyBackupDeps {
  calendar: B3Calendar;
  /** Pregão (`aaaa-mm-dd`) do último backup bem-sucedido (`job_runs`, também os do `pnpm db:backup`). */
  lastBackedUpSession(): Promise<string | null>;
  /** Faz o backup conferido (dump + restauração de conferência + rotação); devolve o resumo para o `job_runs`. */
  backup(): Promise<JobRunDetails>;
  recordRun(run: JobRunRecord): Promise<void>;
  log: CollectorLog;
  /** Relógio do fim do backup (padrão: agora). */
  clock?: () => Date;
}

export type DailyBackupOutcome = { kind: "idle" } | { kind: "backed-up"; sessionDate: string } | { kind: "failed"; sessionDate: string };

const RETRY_MS = 30 * 60_000;
const MAX_ERROR_CHARS = 300;

/** Spec 080 (sem PII): caminhos dentro da pasta pessoal saem como `~` no `job_runs` e no log. */
function redactHome(text: string): string {
  const home = homedir();
  return home ? text.replaceAll(home, "~") : text;
}

/**
 * Backup local automático (ticket 29, bloco 0): uma vez por pregão, depois de fechamento + 30 min ou na próxima
 * subida do worker (PC desligado à noite ⇒ copia o pregão anterior de manhã). Quem chama roda a conferência das
 * barras antes (`main.ts`, `postSessionTick`). Falha é aviso, nunca derruba o worker.
 */
export class DailyBackup {
  private lastSession: string | null | undefined;
  private retryAt = 0;
  private failureRecordedFor: string | null = null;

  constructor(private readonly deps: DailyBackupDeps) {}

  async runIfDue(now: Date): Promise<DailyBackupOutcome> {
    if (this.lastSession === undefined) this.lastSession = await this.deps.lastBackedUpSession();
    const [session] = settledSessions(now, this.deps.calendar, { settleMs: POST_SESSION_SETTLE_MS, after: this.lastSession, limit: 1 });
    if (!session || now.getTime() < this.retryAt) return { kind: "idle" };

    try {
      const summary = await this.deps.backup();
      const finishedAt = new Date(Math.max(now.getTime(), (this.deps.clock ?? (() => new Date()))().getTime()));
      await this.deps.recordRun({ status: "succeeded", startedAt: now, finishedAt, error: null, details: { sessionDate: session.date, trigger: "worker", ...summary } });
      this.lastSession = session.date;
      this.deps.log.info({ sessionDate: session.date, ...summary }, "backup do banco feito e conferido por restauração");
      return { kind: "backed-up", sessionDate: session.date };
    } catch (error) {
      this.retryAt = now.getTime() + RETRY_MS;
      if (this.failureRecordedFor !== session.date) {
        this.failureRecordedFor = session.date;
        const reason = redactHome(error instanceof Error ? error.message : String(error)).slice(0, MAX_ERROR_CHARS);
        const [year, month, day] = session.date.split("-");
        const message = `Backup do pregão de ${day}/${month}/${year} não feito: ${reason}. Nova tentativa em 30 min; ou rode pnpm db:backup.`;
        this.deps.log.warn({ sessionDate: session.date }, message);
        await this.deps.recordRun({ status: "failed", startedAt: now, finishedAt: now, error: message, details: { sessionDate: session.date, trigger: "worker" } });
      }
      return { kind: "failed", sessionDate: session.date };
    }
  }
}
