import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MIN_CIN_PREFIX } from "../../src/config/ranking";
import type { CorpusFile } from "../../src/contracts/search";
import {
  CorpusValidationError,
  DEFAULT_GENERATED_AT,
  REQUIRED_HEADERS,
  buildCorpusFromCsv,
  computeSha256,
  isValidIsoDate,
  parseCsv,
} from "../../scripts/normalize-corpus";

const HEADER = REQUIRED_HEADERS.join(",");
const REPO_ROOT = resolve(process.cwd());
const CSV_PATH = resolve(REPO_ROOT, "companies.csv");
const CORPUS_PATH = resolve(REPO_ROOT, "src/generated/companies.corpus.json");

function makeCsv(rows: string[], header = HEADER): string {
  return [header, ...rows].join("\n") + "\n";
}

function expectValidationIssues(fn: () => unknown): readonly string[] {
  try {
    fn();
  } catch (err) {
    expect(err).toBeInstanceOf(CorpusValidationError);
    return (err as CorpusValidationError).issues;
  }
  throw new Error("Expected CorpusValidationError to be thrown");
}

function assertSortedUniqueIds(
  index: Record<string, number[]>,
  recordCount: number
): void {
  const keys = Object.keys(index);
  expect(keys.length).toBeGreaterThan(0);
  for (let k = 1; k < keys.length; k += 1) {
    expect(keys[k - 1] < keys[k]).toBe(true);
  }
  for (const key of keys) {
    const ids = index[key];
    expect(ids.length).toBeGreaterThan(0);
    for (let i = 0; i < ids.length; i += 1) {
      expect(ids[i]).toBeGreaterThanOrEqual(0);
      expect(ids[i]).toBeLessThan(recordCount);
      if (i > 0) {
        expect(ids[i - 1]).toBeLessThan(ids[i]);
      }
    }
  }
}

describe("parseCsv (RFC-4180)", () => {
  it("strips UTF-8 BOM, handles CRLF, escaped quotes, embedded newlines, and trailing blank lines", () => {
    const raw =
      "\uFEFF" +
      `${HEADER}\r\n` +
      'U91543WB1991PTC100411,"Quillon ""Agro"",\r\nIndia Private Limited",Everline Foods Pvt Ltd,West Bengal,1991-10-04,Active,4200000\r\n' +
      "   \r\n" +
      "\r\n";

    const rows = parseCsv(raw);
    expect(rows).toHaveLength(2);
    expect(rows[0].lineNumber).toBe(1);
    expect(rows[0].fields).toEqual([...REQUIRED_HEADERS]);
    expect(rows[1].lineNumber).toBe(2);
    expect(rows[1].fields[1]).toBe('Quillon "Agro",\r\nIndia Private Limited');
    expect(rows[1].fields[6]).toBe("4200000");
  });

  it("handles bare CR line endings and embedded LF inside quotes", () => {
    const raw = `${HEADER}\rU91543WB1991PTC100411,"Line1\nLine2",,West Bengal,1991-10-04,Active,100`;
    const rows = parseCsv(raw);
    expect(rows).toHaveLength(2);
    expect(rows[1].fields[1]).toBe("Line1\nLine2");
  });

  it("rejects unclosed quotes, quotes inside unquoted fields, and junk after closing quotes", () => {
    const unclosed = expectValidationIssues(() =>
      parseCsv(`${HEADER}\nU91543WB1991PTC100411,"Unclosed name,`)
    );
    expect(unclosed[0]).toMatch(/Line 2: unclosed quoted field/i);

    const midQuote = expectValidationIssues(() =>
      parseCsv(`${HEADER}\nU91543WB1991PTC100411,Bad"Name,,West Bengal,1991-10-04,Active,100`)
    );
    expect(midQuote[0]).toMatch(/Line 2: unexpected quote inside unquoted field/i);

    const trailingJunk = expectValidationIssues(() =>
      parseCsv(`${HEADER}\nU91543WB1991PTC100411,"Quoted"extra,,West Bengal,1991-10-04,Active,100`)
    );
    expect(trailingJunk[0]).toMatch(/Line 2: unexpected character "e" after closing quote/i);
  });
});

describe("isValidIsoDate", () => {
  it("accepts valid calendar dates including leap days and rejects impossible dates", () => {
    expect(isValidIsoDate("2024-02-29")).toBe(true);
    expect(isValidIsoDate("1991-10-04")).toBe(true);
    expect(isValidIsoDate("2023-02-30")).toBe(false);
    expect(isValidIsoDate("2023-02-29")).toBe(false);
    expect(isValidIsoDate("2023-13-01")).toBe(false);
    expect(isValidIsoDate("2023-00-10")).toBe(false);
    expect(isValidIsoDate("2023-04-31")).toBe(false);
    expect(isValidIsoDate("04-10-1991")).toBe(false);
    expect(isValidIsoDate("1991/10/04")).toBe(false);
  });
});

describe("buildCorpusFromCsv validation (synthetic fixtures)", () => {
  it("rejects empty input, invalid headers, and header-only CSV", () => {
    expect(expectValidationIssues(() => buildCorpusFromCsv("   \n"))[0]).toMatch(/empty/i);
    expect(
      expectValidationIssues(() =>
        buildCorpusFromCsv("cin,company_name\nU91543WB1991PTC100411,Acme\n")
      )[0]
    ).toMatch(/invalid CSV headers/i);
    expect(
      expectValidationIssues(() => buildCorpusFromCsv(`${HEADER}\n`))[0]
    ).toMatch(/no data rows/i);
  });

  it("rejects ragged rows with line numbers", () => {
    const csv = makeCsv([
      "U91543WB1991PTC100411,Quillon Agro Private Limited,,West Bengal,1991-10-04,Active",
    ]);
    const issues = expectValidationIssues(() => buildCorpusFromCsv(csv));
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatch(/Line 2: expected 7 columns, found 6/i);
  });

  it("rejects missing required fields on a row", () => {
    const csv = makeCsv([",,,,,,"]);
    const issues = expectValidationIssues(() => buildCorpusFromCsv(csv));
    expect(issues.length).toBeGreaterThanOrEqual(6);
    expect(issues.some((i) => i.includes('"company_number"'))).toBe(true);
    expect(issues.some((i) => i.includes('"name"'))).toBe(true);
    expect(issues.some((i) => i.includes('"state"'))).toBe(true);
    expect(issues.some((i) => i.includes('"incorporated"'))).toBe(true);
    expect(issues.some((i) => i.includes('"status"'))).toBe(true);
    expect(issues.some((i) => i.includes('"paid_up_capital_inr"'))).toBe(true);
  });

  it("rejects invalid calendar dates like 2023-02-30", () => {
    const csv = makeCsv([
      "U63241UP2023PTC100000,Chandika Textiles Private Limited,,Uttar Pradesh,2023-02-30,Active,100000",
    ]);
    const issues = expectValidationIssues(() => buildCorpusFromCsv(csv));
    expect(issues.some((i) => /invalid ISO incorporation date "2023-02-30"/i.test(i))).toBe(true);
  });

  it("rejects negative, zero, decimal, and non-numeric paid_up_capital_inr", () => {
    const csv = makeCsv([
      "U63241UP2023PTC100001,Alpha Private Limited,,Uttar Pradesh,2023-01-10,Active,-500",
      "U63241UP2023PTC100002,Beta Private Limited,,Uttar Pradesh,2023-01-10,Active,0",
      "U63241UP2023PTC100003,Gamma Private Limited,,Uttar Pradesh,2023-01-10,Active,100.50",
      "U63241UP2023PTC100004,Delta Private Limited,,Uttar Pradesh,2023-01-10,Active,abc",
    ]);
    const issues = expectValidationIssues(() => buildCorpusFromCsv(csv));
    expect(issues).toHaveLength(4);
    for (const issue of issues) {
      expect(issue).toMatch(/positive integer/i);
    }
  });

  it("rejects invalid status and invalid CIN/LLPIN", () => {
    const csv = makeCsv([
      "INVALID123,Alpha Private Limited,,Maharashtra,2023-01-10,Dissolved,100000",
    ]);
    const issues = expectValidationIssues(() => buildCorpusFromCsv(csv));
    expect(issues.some((i) => /invalid CIN\/LLPIN/i.test(i))).toBe(true);
    expect(issues.some((i) => /invalid status "Dissolved"/i.test(i))).toBe(true);
  });

  it("rejects duplicate canonical CINs and LLPINs (ignoring case/hyphens/spaces)", () => {
    const csv = makeCsv([
      "U91543WB1991PTC100411,Quillon One Private Limited,,West Bengal,1991-10-04,Active,100000",
      "u91543 wb1991 ptc100411,Quillon Two Private Limited,,West Bengal,1991-10-04,Active,200000",
      "AAB-1234,Shree Tech LLP,,Maharashtra,2020-05-01,Active,100000",
      "aab1234,Shri Tech LLP,,Maharashtra,2020-05-01,Active,100000",
    ]);
    const issues = expectValidationIssues(() => buildCorpusFromCsv(csv));
    expect(issues.some((i) => /Duplicate company identifier "U91543WB1991PTC100411" on lines 2, 3/i.test(i))).toBe(true);
    expect(issues.some((i) => /Duplicate company identifier "AAB1234" on lines 4, 5/i.test(i))).toBe(true);
  });

  it("rejects CIN state/ROC mismatch and unknown CIN state codes", () => {
    const csv = makeCsv([
      "U91543WB1991PTC100411,Mismatch Co Private Limited,,Maharashtra,1991-10-04,Active,100000",
      "U91543ZZ1991PTC100412,Unknown State Private Limited,,West Bengal,1991-10-04,Active,100000",
    ]);
    const issues = expectValidationIssues(() => buildCorpusFromCsv(csv));
    expect(issues.some((i) => /does not match state "Maharashtra"/i.test(i))).toBe(true);
    expect(issues.some((i) => /unknown CIN state code "ZZ"/i.test(i))).toBe(true);
  });

  it("supports synthetic LLPIN, Dormant status, former names, and warns on CIN/date year drift", () => {
    const csv = makeCsv([
      "aab1234,Shree & Co (I) LLP,Old Shree Tech LLP,Maharashtra,2021-06-15,Dormant,500000",
      "U91543WB1995PTC100411,Year Drift Private Limited,,West Bengal,1996-01-01,Active,1000000",
    ]);

    const result = buildCorpusFromCsv(csv, { generatedAt: "2026-06-01T00:00:00.000Z" });
    expect(result.warnings).toHaveLength(1);
    expect(result.warnings[0]).toMatch(/CIN year \(1995\) differs from incorporated date \(1996-01-01\)/i);

    expect(result.stats.rowCount).toBe(2);
    expect(result.stats.llpinCount).toBe(1);
    expect(result.stats.cinCount).toBe(1);
    expect(result.stats.formerNameCount).toBe(1);
    expect(result.corpus.generatedAt).toBe("2026-06-01T00:00:00.000Z");

    const llpRecord = result.corpus.records.find((r) => r.normalizedCin === "AAB1234");
    expect(llpRecord).toBeDefined();
    expect(llpRecord?.display.cin).toBe("AAB-1234");
    expect(llpRecord?.display.entityKind).toBe("llp");
    expect(llpRecord?.display.companyType).toBe("LLP");
    expect(llpRecord?.display.listingStatus).toBe("LLP");
    expect(llpRecord?.display.stateCode).toBe("MH");
    expect(llpRecord?.display.rocCode).toBe("");
    expect(llpRecord?.display.nicCode).toBe("");
    expect(llpRecord?.display.registrationNumber).toBe("");
    expect(llpRecord?.display.status).toBe("Dormant");

    expect(result.corpus.facets.statuses.map((s) => s.value)).toEqual(["Active", "Dormant"]);
    expect(result.corpus.facets.entityKinds.map((e) => e.value)).toEqual(["company", "llp"]);
    expect(result.corpus.cinPrefixIndex["AAB".slice(0, MIN_CIN_PREFIX)]).toEqual([0]);
    expect(result.corpus.exactFormerNameIndex["old shree tech"]).toEqual([0]);
  });
});

describe("real companies.csv and generated corpus parity", () => {
  it("matches generated companies.corpus.json deterministically with checksum, facets, and clean indexes", () => {
    const rawCsv = readFileSync(CSV_PATH, "utf8");
    const generatedRaw = readFileSync(CORPUS_PATH, "utf8");
    const generated = JSON.parse(generatedRaw) as CorpusFile;

    const rebuilt = buildCorpusFromCsv(rawCsv, {
      generatedAt: DEFAULT_GENERATED_AT,
    });

    expect(rebuilt.warnings).toEqual([]);
    expect(rebuilt.corpus).toEqual(generated);

    expect(generated.schemaVersion).toBe("1.0.0");
    expect(generated.sourceChecksum).toBe(computeSha256(rawCsv));
    expect(generated.recordCount).toBe(600);
    expect(generated.records).toHaveLength(600);

    const uniqueCins = new Set(generated.records.map((r) => r.normalizedCin));
    expect(uniqueCins.size).toBe(600);

    const formerCount = generated.records.filter(
      (r) => r.display.formerNames.length > 0
    ).length;
    expect(formerCount).toBe(90);

    expect(generated.facets.statuses).toEqual([
      { value: "Active", label: "Active", count: 339 },
      { value: "Under Liquidation", label: "Under Liquidation", count: 85 },
      { value: "Amalgamated", label: "Amalgamated", count: 91 },
      { value: "Strike Off", label: "Strike Off", count: 85 },
    ]);
    expect(generated.facets.states).toHaveLength(10);
    expect(generated.facets.companyTypes).toEqual([
      { value: "Private Limited", label: "Private Limited", count: 506 },
      { value: "Public Limited", label: "Public Limited", count: 94 },
    ]);
    expect(generated.facets.listingStatuses).toEqual([
      { value: "Unlisted", label: "Unlisted", count: 600 },
    ]);
    expect(generated.facets.entityKinds).toEqual([
      { value: "company", label: "company", count: 600 },
    ]);
    expect(generated.facets.incorporationYearRange).toEqual({
      min: 1985,
      max: 2024,
    });

    for (const record of generated.records) {
      expect(record.display.nicCode).toMatch(/^\d{5}$/);
    }

    assertSortedUniqueIds(generated.trigramIndex, generated.recordCount);
    assertSortedUniqueIds(generated.cinPrefixIndex, generated.recordCount);
    assertSortedUniqueIds(generated.exactNameIndex, generated.recordCount);
    assertSortedUniqueIds(generated.exactFormerNameIndex, generated.recordCount);
  });
});
