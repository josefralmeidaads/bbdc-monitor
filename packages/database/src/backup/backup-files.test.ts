import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { backupFileName, diffFingerprints, filesToPrune, latestBackupName, resolveBackupDir } from "./backup-files.js";

describe("backupFileName — nome do dump no horário de São Paulo (ordena por data)", () => {
  it("18:35:07 de 11/11/2026 em São Paulo (21:35:07Z) vira bbdc_dev_2026-11-11_18-35-07.dump", () => {
    expect(backupFileName("bbdc_dev", new Date("2026-11-11T21:35:07.900Z"))).toBe("bbdc_dev_2026-11-11_18-35-07.dump");
  });

  it("depois da meia-noite UTC ainda é o dia anterior em São Paulo", () => {
    expect(backupFileName("bbdc_dev", new Date("2026-11-12T01:05:00.000Z"))).toBe("bbdc_dev_2026-11-11_22-05-00.dump");
  });
});

describe("filesToPrune — rotação das cópias", () => {
  const names = [
    "bbdc_dev_2026-11-09_18-30-00.dump",
    "bbdc_dev_2026-11-09_18-30-00.json",
    "bbdc_dev_2026-11-11_18-30-00.dump",
    "bbdc_dev_2026-11-11_18-30-00.json",
    "bbdc_dev_2026-11-10_18-30-00.dump",
    "bbdc_dev_2026-11-10_18-30-00.json",
    "bbdc_test_2026-11-01_10-00-00.dump",
    "bbdc_devx_2026-11-01_10-00-00.dump",
    "pre-migracao-AddJobRunDetails_2026-11-11.dump",
    "anotacoes-do-investidor.txt",
  ];

  it("mantém as N mais novas e apaga as mais antigas, sempre o dump e a ficha juntos", () => {
    expect(filesToPrune(names, "bbdc_dev", 2)).toEqual(["bbdc_dev_2026-11-09_18-30-00.dump", "bbdc_dev_2026-11-09_18-30-00.json"]);
  });

  it("nunca toca em arquivos que não são backups deste banco (outro banco, nome parecido, cópia manual, arquivo do investidor)", () => {
    expect(filesToPrune(names, "bbdc_dev", 1)).toEqual([
      "bbdc_dev_2026-11-10_18-30-00.dump",
      "bbdc_dev_2026-11-10_18-30-00.json",
      "bbdc_dev_2026-11-09_18-30-00.dump",
      "bbdc_dev_2026-11-09_18-30-00.json",
    ]);
    expect(filesToPrune(names, "bbdc_dev", 14)).toEqual([]);
  });

  // Revisão: dump interrompido (.partial) ou que não passou na conferência (.unverified) também contém a carteira.
  it("sobras .partial/.unverified mais antigas que a cópia boa mais nova são apagadas; as mais novas que ela ficam para diagnóstico", () => {
    const withLeftovers = [...names, "bbdc_dev_2026-11-08_18-30-00.dump.partial", "bbdc_dev_2026-11-10_18-35-00.dump.unverified", "bbdc_dev_2026-11-12_18-30-00.dump.unverified"];

    expect(filesToPrune(withLeftovers, "bbdc_dev", 14)).toEqual(["bbdc_dev_2026-11-10_18-35-00.dump.unverified", "bbdc_dev_2026-11-08_18-30-00.dump.partial"]);
  });
});

describe("latestBackupName — dump mais novo deste banco com ficha", () => {
  it("ignora nome parecido de outro banco, dump sem ficha e sobras", () => {
    const names = [
      "bbdc_dev_2026-11-10_18-30-00.dump",
      "bbdc_dev_2026-11-10_18-30-00.json",
      "bbdc_dev_2026-11-11_18-30-00.dump", // sem ficha (conferência não terminou)
      "bbdc_dev_2026-11-12_18-30-00.dump.unverified",
      "bbdc_devx_2026-11-13_18-30-00.dump",
      "bbdc_devx_2026-11-13_18-30-00.json",
    ];

    expect(latestBackupName(names, "bbdc_dev")).toBe("bbdc_dev_2026-11-10_18-30-00.dump");
    expect(latestBackupName(names, "bbdc")).toBeNull();
  });
});

describe("diffFingerprints — restauração tem de reproduzir cada tabela", () => {
  const backup = { quote_bars: { rows: 5500, md5: "aaa" }, transactions: { rows: 1, md5: "bbb" } };

  it("iguais ⇒ nenhuma diferença", () => {
    expect(diffFingerprints(backup, { transactions: { rows: 1, md5: "bbb" }, quote_bars: { rows: 5500, md5: "aaa" } })).toEqual([]);
  });

  it("acusa linhas a menos, conteúdo diferente com as mesmas linhas, tabela faltando e tabela a mais", () => {
    expect(diffFingerprints(backup, { quote_bars: { rows: 5499, md5: "zzz" }, cash_ledger: { rows: 3, md5: "ccc" } })).toEqual([
      "cash_ledger: não existe no backup (3 linhas restauradas)",
      "quote_bars: 5500 linhas no backup, 5499 restauradas",
      "transactions: falta na restauração (1 linha no backup)",
    ]);
    expect(diffFingerprints(backup, { quote_bars: { rows: 5500, md5: "zzz" }, transactions: { rows: 1, md5: "bbb" } })).toEqual([
      "quote_bars: mesmas 5500 linhas, conteúdo diferente",
    ]);
  });
});

describe("resolveBackupDir — pasta dos backups fora do repositório (decisão do investidor, 11/11/2026)", () => {
  const docs = resolve("/inv/Documents");
  const root = join(docs, "INVEST_MONITOR");

  it("sem configuração: pasta irmã BBDC_BACKUPS", () => {
    expect(resolveBackupDir(undefined, root)).toBe(join(docs, "BBDC_BACKUPS"));
  });

  it("caminho relativo é resolvido a partir da raiz do repositório", () => {
    expect(resolveBackupDir(join("..", "Copias"), root)).toBe(join(docs, "Copias"));
  });

  it("recusa a própria raiz ou qualquer pasta dentro do repositório (o dump contém a carteira), sem expor o caminho", () => {
    expect(() => resolveBackupDir("backups", root)).toThrow(/fora do repositório/);
    expect(() => resolveBackupDir(root, root)).toThrow(/fora do repositório/);
    expect(() => resolveBackupDir("..copias", root)).toThrow(/fora do repositório/);
    expect(() => resolveBackupDir(join(root, "x"), root)).toThrow(/fora do repositório/);
    expect(() => resolveBackupDir("backups", root)).not.toThrow(/inv/);
  });

  it("pasta com nome parecido ao lado do repositório é permitida", () => {
    expect(resolveBackupDir(join(docs, "INVEST_MONITOR_BACKUPS"), root)).toBe(join(docs, "INVEST_MONITOR_BACKUPS"));
  });

  if (process.platform === "win32") {
    it("no Windows, maiúsculas e minúsculas não importam (C:\\Users × c:\\users)", () => {
      expect(() => resolveBackupDir(join(root, "x").toLowerCase(), root)).toThrow(/fora do repositório/);
    });
  }
});
