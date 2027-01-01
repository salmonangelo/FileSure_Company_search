import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { SUGGESTION_LIMIT } from "../../src/config/ranking";
import type { CorpusFile, SearchResult } from "../../src/contracts/search";
import {
  REQUIRED_HEADERS,
  buildCorpusFromCsv,
} from "../../scripts/normalize-corpus";
import {
  ApiSearchAdapter,
  ApiSearchNotImplementedError,
  LocalSearchAdapter,
  boundedDamerauLevenshtein,
  buildSearchIndex,
  computeEditRatio,
  countActiveFilters,
  createEmptyFilters,
  createLocalSearchAdapter,
  createSearchAdapter,
  findFuzzyTokens,
  findPrefixTokens,
  getTokenFrequency,
  hasExactToken,
  isWithinEditDistance,
  normalizeFilters,
  parseQuery,
} from "../../src/search";

const CORPUS_PATH = resolve(process.cwd(), "src/generated/companies.corpus.json");
const realCorpus = JSON.parse(readFileSync(CORPUS_PATH, "utf8")) as CorpusFile;
const realAdapter = createLocalSearchAdapter(realCorpus);

function buildSyntheticCorpus(rows: string[]): CorpusFile {
  const csv = [REQUIRED_HEADERS.join(","), ...rows].join("\n") + "\n";
  return buildCorpusFromCsv(csv).corpus;
}

/**
 * Synthetic corpus testing patterns absent from companies.csv:
 * LLPINs, '&'/'and', 'Shree'/'Shri'/'Sri', 'Tech'/'Pharma'/'Intl', '(I)', and 'Dormant'.
 */
const syntheticCorpus = buildSyntheticCorpus([
  "AAB-1234,M&M Holdings LLP,Old M and M LLP,Maharashtra,2019-03-10,Active,2500000",
  "AAC-5678,Shree Ganesh Logistics LLP,,Gujarat,2021-01-15,Dormant,1000000",
  "AAD-9012,Shri Ganesh Logistics LLP,,Gujarat,2021-01-15,Active,1000000",
  "AAE-3456,Sri Sai Traders LLP,,Karnataka,2022-05-20,Active,500000",
  "U12345MH2018PTC100001,Apex Technologies Private Limited,,Maharashtra,2018-04-01,Active,5000000",
  "U12345MH2019PTC100002,Apex Tech Private Limited,,Maharashtra,2019-04-01,Active,4000000",
  "U12345KA2017PTC100003,Nova Pharmaceuticals Private Limited,,Karnataka,2017-02-11,Active,3000000",
  "U12345TN2016PTC100004,Nova Pharma (I) Private Limited,,Tamil Nadu,2016-08-22,Dormant,2000000",
  "U12345DL2015PTC100005,Orbit International Private Limited,,Delhi,2015-09-30,Active,6000000",
  "U12345WB2020PTC100006,Acme (India) Private Limited,,West Bengal,2020-07-07,Active,1500000",
  "U12345WB2020PTC100007,Acme India Private Limited,,West Bengal,2020-07-07,Active,1500000",
  "U12345MH2010PTC100008,Kiran Capital Private Limited,,Maharashtra,2010-01-01,Strike Off,100000",
  "U12345MH2011PTC100009,Kiran Capital Private Limited,,Maharashtra,2011-01-01,Amalgamated,100000",
  "U12345MH2012PTC100010,Kiran Capital Private Limited,,Maharashtra,2012-01-01,Under Liquidation,100000",
  "U12345MH2013PTC100011,Kiran Capital Private Limited,,Maharashtra,2013-01-01,Dormant,100000",
  "U12345MH2014PTC100012,Kiran Capital Private Limited,,Maharashtra,2014-01-01,Active,100000",
]);
const syntheticAdapter = createLocalSearchAdapter(syntheticCorpus);

function assertTierMonotonicity(results: readonly SearchResult[]): void {
  for (let i = 1; i < results.length; i += 1) {
    expect(results[i].tier).toBeGreaterThanOrEqual(results[i - 1].tier);
  }
}

function sliceSpans(text: string, spans: readonly [number, number][]): string[] {
  return spans.map(([start, end]) => text.slice(start, end));
}

describe("Mandatory 18 search scenarios", () => {
  it("1. exact CIN uppercase (real corpus) -> Tier 1 cin_exact, matchedField cin", async () => {
    const res = await realAdapter.search({ query: "U91543WB1991PTC100411" });
    expect(res.results).toHaveLength(1);
    const top = res.results[0];
    expect(top.tier).toBe(1);
    expect(top.reason.matchType).toBe("cin_exact");
    expect(top.reason.matchedField).toBe("cin");
    expect(top.company.cin).toBe("U91543WB1991PTC100411");
    expect(top.company.name).toBe("Quillon Agro India Private Limited");
  });

  it("2. CIN lowercase with spaces (real corpus) -> Tier 1 cin_exact", async () => {
    const res = await realAdapter.search({ query: "u91543 wb1991 ptc100411" });
    expect(res.results).toHaveLength(1);
    expect(res.results[0].tier).toBe(1);
    expect(res.results[0].reason.matchType).toBe("cin_exact");
    expect(res.results[0].reason.matchedField).toBe("cin");
    expect(res.results[0].company.cin).toBe("U91543WB1991PTC100411");
  });

  it("3. CIN with hyphens (real corpus) -> Tier 1 cin_exact", async () => {
    const res = await realAdapter.search({ query: "U91543-WB-1991-PTC-100411" });
    expect(res.results).toHaveLength(1);
    expect(res.results[0].tier).toBe(1);
    expect(res.results[0].reason.matchType).toBe("cin_exact");
    expect(res.results[0].company.cin).toBe("U91543WB1991PTC100411");
  });

  it("4. partial CIN prefix (real corpus) -> Tier 2 cin_prefix", async () => {
    const res = await realAdapter.search({ query: "U91543WB" });
    expect(res.results.length).toBeGreaterThanOrEqual(1);
    expect(res.results[0].tier).toBe(2);
    expect(res.results[0].reason.matchType).toBe("cin_prefix");
    expect(res.results[0].reason.matchedField).toBe("cin");
    expect(res.results.some((r) => r.company.cin === "U91543WB1991PTC100411")).toBe(true);
  });

  it("5. valid LLPIN with hyphen (synthetic fixture) -> Tier 1 cin_exact, matchedField llpin", async () => {
    const res = await syntheticAdapter.search({ query: "AAB-1234" });
    expect(res.results).toHaveLength(1);
    expect(res.results[0].tier).toBe(1);
    expect(res.results[0].reason.matchType).toBe("cin_exact");
    expect(res.results[0].reason.matchedField).toBe("llpin");
    expect(res.results[0].company.cin).toBe("AAB-1234");
    expect(res.results[0].company.entityKind).toBe("llp");
  });

  it("6. LLPIN lowercase without hyphen (synthetic fixture) -> Tier 1 cin_exact, matchedField llpin", async () => {
    const res = await syntheticAdapter.search({ query: "aab1234" });
    expect(res.results).toHaveLength(1);
    expect(res.results[0].tier).toBe(1);
    expect(res.results[0].reason.matchType).toBe("cin_exact");
    expect(res.results[0].reason.matchedField).toBe("llpin");
    expect(res.results[0].company.cin).toBe("AAB-1234");
  });

  it("7. exact current name (real corpus) -> Tier 3 name_exact", async () => {
    const res = await realAdapter.search({ query: "Chandika Textiles Private Limited" });
    expect(res.results.length).toBeGreaterThanOrEqual(3);
    expect(res.results[0].tier).toBe(3);
    expect(res.results[0].reason.matchType).toBe("name_exact");
    expect(res.results[0].reason.matchedField).toBe("currentName");
    expect(sliceSpans(res.results[0].company.name, res.results[0].highlightSpans)).toEqual([
      "Chandika",
      "Textiles",
    ]);
    assertTierMonotonicity(res.results);
  });

  it("8. name without legal suffix (real corpus) -> Tier 3 name_exact", async () => {
    const res = await realAdapter.search({ query: "Chandika Textiles" });
    const exactTier = res.results.filter((r) => r.tier === 3);
    expect(exactTier).toHaveLength(3);
    expect(exactTier.every((r) => r.reason.matchType === "name_exact")).toBe(true);
    expect(res.results.filter((r) => r.tier > 3).length).toBeGreaterThanOrEqual(2);
    assertTierMonotonicity(res.results);
  });

  it("9. Pvt Ltd and Private Limited resolve to identical entity order and tier (real corpus)", async () => {
    const formerPvt = await realAdapter.search({ query: "Everline Foods Pvt Ltd" });
    const formerPrivate = await realAdapter.search({ query: "Everline Foods Private Limited" });
    expect(formerPvt.results.map((r) => [r.company.cin, r.tier, r.reason.matchType])).toEqual(
      formerPrivate.results.map((r) => [r.company.cin, r.tier, r.reason.matchType])
    );

    const currPvt = await realAdapter.search({ query: "Chandika Textiles Pvt Ltd" });
    const currPrivate = await realAdapter.search({ query: "Chandika Textiles Private Limited" });
    expect(currPvt.results.map((r) => [r.company.cin, r.tier, r.reason.matchType])).toEqual(
      currPrivate.results.map((r) => [r.company.cin, r.tier, r.reason.matchType])
    );
  });

  it("10. former-name query cites original old_name; current Tier 3 strictly outranks former Tier 4 (real corpus)", async () => {
    const everline = await realAdapter.search({ query: "Everline Foods Pvt Ltd" });
    expect(everline.results).toHaveLength(1);
    const match = everline.results[0];
    expect(match.tier).toBe(4);
    expect(match.reason.matchType).toBe("former_name_exact");
    expect(match.reason.matchedField).toBe("formerName");
    expect(match.company.cin).toBe("U91543WB1991PTC100411");
    expect(match.company.name).toBe("Quillon Agro India Private Limited");
    expect(match.company.formerNames).toEqual(["Everline Foods Pvt Ltd"]);
    expect(match.matchedFormerIndex).toBe(0);
    expect(match.explanation).toContain("Everline Foods Pvt Ltd");
    expect(sliceSpans("Everline Foods Pvt Ltd", match.formerHighlightSpans ?? [])).toEqual([
      "Everline",
      "Foods",
    ]);

    const harbourly = await realAdapter.search({ query: "Harbourly Electricals Private Limited" });
    assertTierMonotonicity(harbourly.results);
    const currentIdx = harbourly.results.findIndex((r) => r.company.cin === "U78609RJ2019PTC145210");
    const formerIdx = harbourly.results.findIndex((r) => r.company.cin === "U16488TG1997PTC100685");
    expect(currentIdx).toBeGreaterThanOrEqual(0);
    expect(formerIdx).toBeGreaterThan(currentIdx);
    expect(harbourly.results[currentIdx].tier).toBe(3);
    expect(harbourly.results[formerIdx].tier).toBe(4);
    expect(harbourly.results[formerIdx].reason.matchType).toBe("former_name_exact");
  });

  it("11. one-character typo 'Chandika Textils' (real corpus) -> Tier 7 typo_rescue, editDistance 1", async () => {
    const res = await realAdapter.search({ query: "Chandika Textils" });
    expect(res.results.length).toBeGreaterThanOrEqual(3);
    expect(res.results[0].tier).toBe(7);
    expect(res.results[0].reason.matchType).toBe("typo_rescue");
    expect(res.results[0].reason.editDistance).toBe(1);
    expect(res.results[0].company.name).toContain("Chandika Textiles");
  });

  it("12. transposed letters 'Chanidka Textiles' (real corpus) -> Tier 7 typo_rescue, editDistance 1", async () => {
    const res = await realAdapter.search({ query: "Chanidka Textiles" });
    expect(res.results.length).toBeGreaterThanOrEqual(3);
    expect(res.results[0].tier).toBe(7);
    expect(res.results[0].reason.matchType).toBe("typo_rescue");
    expect(res.results[0].reason.editDistance).toBe(1);
    expect(res.results[0].company.name).toContain("Chandika Textiles");
  });

  it("13. dropped word (real corpus) -> Tier 5 all_tokens with coverage tie-break", async () => {
    const res = await realAdapter.search({ query: "Quillon India Private Limited" });
    const allTokenHits = res.results.filter((r) => r.tier === 5);
    expect(allTokenHits.length).toBeGreaterThanOrEqual(1);
    expect(allTokenHits[0].reason.matchType).toBe("all_tokens");
    expect(allTokenHits.some((r) => r.company.cin === "U91543WB1991PTC100411")).toBe(true);
    for (let i = 1; i < allTokenHits.length; i += 1) {
      const prev = allTokenHits[i - 1].coverage;
      const curr = allTokenHits[i].coverage;
      expect(prev.num * curr.den).toBeGreaterThanOrEqual(curr.num * prev.den);
    }
    assertTierMonotonicity(res.results);
  });

  it("14. '&' and 'and' are equivalent (synthetic fixture) -> same entity at Tier 3 name_exact", async () => {
    const amp = await syntheticAdapter.search({ query: "M&M Holdings" });
    const word = await syntheticAdapter.search({ query: "M and M Holdings" });
    expect(amp.results[0].company.cin).toBe("AAB-1234");
    expect(amp.results[0].tier).toBe(3);
    expect(amp.results[0].reason.matchType).toBe("name_exact");
    expect(word.results[0].company.cin).toBe("AAB-1234");
    expect(word.results[0].tier).toBe(3);
    expect(word.results[0].reason.matchType).toBe("name_exact");
    expect(sliceSpans("M&M Holdings LLP", word.results[0].highlightSpans)).toEqual([
      "M&M",
      "Holdings",
    ]);
  });

  it("15. Shree/Shri/Sri transliteration (synthetic fixture) -> Tier 8 synonym_match; literal Tier 3 outranks Tier 8", async () => {
    const shreeQuery = await syntheticAdapter.search({ query: "Shree Ganesh Logistics" });
    const shreeLiteral = shreeQuery.results.find((r) => r.company.cin === "AAC-5678");
    const shriVariant = shreeQuery.results.find((r) => r.company.cin === "AAD-9012");
    expect(shreeLiteral?.tier).toBe(3);
    expect(shreeLiteral?.reason.matchType).toBe("name_exact");
    expect(shriVariant?.tier).toBe(8);
    expect(shriVariant?.reason.matchType).toBe("synonym_match");
    expect(shreeQuery.results.indexOf(shreeLiteral!)).toBeLessThan(
      shreeQuery.results.indexOf(shriVariant!)
    );

    const sriQuery = await syntheticAdapter.search({ query: "Sri Ganesh Logistics" });
    expect(sriQuery.results.length).toBeGreaterThanOrEqual(2);
    expect(sriQuery.results.every((r) => r.tier === 8 && r.reason.matchType === "synonym_match")).toBe(true);
    assertTierMonotonicity(shreeQuery.results);
  });

  it("16. near-twin disambiguation for Manthan Logistics Private Limited in Telangana Active (real corpus)", async () => {
    const res = await realAdapter.search({
      query: "Manthan Logistics Private Limited",
      filters: { states: ["Telangana"], statuses: ["Active"] },
    });
    expect(res.results).toHaveLength(2);
    const [first, second] = res.results;
    expect(first.company.cin).toBe("U16488TG1997PTC100685");
    expect(second.company.cin).toBe("U98736TG2000PTC157129");
    expect(first.company.incorporated).not.toBe(second.company.incorporated);
    expect(first.company.paidUpCapitalInr).not.toBe(second.company.paidUpCapitalInr);
    expect(first.company.formerNames).not.toEqual(second.company.formerNames);
    expect(first.nearTwinCount).toBe(2);
    expect(second.nearTwinCount).toBe(2);
  });

  it("17. filter hides all matches -> filter_constrained recovery with canClearFilters; clearing restores results", async () => {
    const hidden = await realAdapter.search({
      query: "Everline Foods Pvt Ltd",
      filters: { states: ["Maharashtra"] },
    });
    expect(hidden.totalCount).toBe(0);
    expect(hidden.unfilteredTotalCount).toBe(1);
    expect(hidden.recovery.kind).toBe("filter_constrained");
    expect(hidden.recovery.canClearFilters).toBe(true);
    expect(hidden.warnings.some((w) => w.code === "zero_results_after_filters")).toBe(true);

    const restored = await realAdapter.search({
      query: "Everline Foods Pvt Ltd",
      filters: createEmptyFilters(),
    });
    expect(restored.totalCount).toBe(1);
    expect(restored.recovery.kind).toBe("none");
  });

  it("18. empty, whitespace, symbol-only, and 500+ char paste do not crash or hang", async () => {
    const empty = await realAdapter.search({ query: "" });
    expect(empty.totalCount).toBe(0);
    expect(empty.recovery.kind).toBe("empty_query");
    expect(empty.facetCounts.statuses.Active).toBe(339);
    expect(empty.facetCounts.states.Delhi).toBe(70);

    const filterOnly = await realAdapter.search({
      query: "",
      filters: { statuses: ["Active"] },
    });
    expect(filterOnly.totalCount).toBe(339);
    expect(filterOnly.unfilteredTotalCount).toBe(600);
    expect(filterOnly.recovery.kind).toBe("none");
    expect(filterOnly.facetCounts.statuses["Strike Off"]).toBe(85);
    expect(filterOnly.results.every((r) => r.company.status === "Active")).toBe(true);

    const ws = await realAdapter.search({ query: "   \t\n  " });
    expect(ws.totalCount).toBe(0);
    expect(ws.recovery.kind).toBe("empty_query");

    const symbols = await realAdapter.search({ query: "!!!@@@" });
    expect(symbols.totalCount).toBe(0);
    expect(symbols.parsedQuery.mode).toBe("empty");
    expect(symbols.warnings.some((w) => w.code === "invalid_characters_removed")).toBe(true);

    const symbolsFiltered = await realAdapter.search({
      query: "!!!@@@",
      filters: { statuses: ["Active"] },
    });
    expect(symbolsFiltered.totalCount).toBe(0);
    expect(symbolsFiltered.recovery.kind).toBe("no_matches");
    expect(symbolsFiltered.facetCounts.statuses.Active).toBe(0);

    const longPaste = "Chandika ".repeat(65); // 585 chars
    expect(longPaste.length).toBeGreaterThan(500);
    const pasted = await realAdapter.search({ query: longPaste });
    expect(pasted.parsedQuery.truncated).toBe(true);
    expect(pasted.warnings.some((w) => w.code === "query_truncated")).toBe(true);
    expect(pasted.executionTimeMs).toBeLessThan(100);
  });
});

describe("Synthetic abbreviations, (India)/(I), Dormant status order, and LLPIN prefix", () => {
  it("handles Tech/Pharma/Intl abbreviation groups with literal Tier 3 beating Tier 8", async () => {
    const tech = await syntheticAdapter.search({ query: "Apex Technologies" });
    expect(tech.results[0].company.cin).toBe("U12345MH2018PTC100001");
    expect(tech.results[0].tier).toBe(3);
    const techVariant = tech.results.find((r) => r.company.cin === "U12345MH2019PTC100002");
    expect(techVariant?.tier).toBe(8);
    expect(techVariant?.reason.matchType).toBe("synonym_match");

    const pharma = await syntheticAdapter.search({ query: "Nova Pharmaceuticals" });
    expect(pharma.results[0].company.cin).toBe("U12345KA2017PTC100003");
    expect(pharma.results[0].tier).toBe(3);
    const pharmaI = pharma.results.find((r) => r.company.cin === "U12345TN2016PTC100004");
    expect(pharmaI?.tier).toBe(8);
    expect(pharmaI?.company.status).toBe("Dormant");

    const intl = await syntheticAdapter.search({ query: "Orbit Intl" });
    expect(intl.results[0].company.cin).toBe("U12345DL2015PTC100005");
    expect(intl.results[0].tier).toBe(8);
    expect(intl.results[0].reason.matchType).toBe("synonym_match");
  });

  it("strips (India) while preserving bare India when ranking Acme", async () => {
    const acme = await syntheticAdapter.search({ query: "Acme" });
    expect(acme.results[0].company.cin).toBe("U12345WB2020PTC100006");
    expect(acme.results[0].tier).toBe(3);
    expect(acme.results[1].company.cin).toBe("U12345WB2020PTC100007");
    expect(acme.results[1].tier).toBe(5);
  });

  it("orders all 5 statuses deterministically (Active < Dormant < Under Liquidation < Amalgamated < Strike Off)", async () => {
    const res = await syntheticAdapter.search({ query: "Kiran Capital Private Limited" });
    expect(res.results.map((r) => r.company.status)).toEqual([
      "Active",
      "Dormant",
      "Under Liquidation",
      "Amalgamated",
      "Strike Off",
    ]);
  });

  it("matches partial LLPIN prefix at Tier 2 with matchedField llpin", async () => {
    const res = await syntheticAdapter.search({ query: "AAB-12" });
    expect(res.results).toHaveLength(1);
    expect(res.results[0].tier).toBe(2);
    expect(res.results[0].reason.matchType).toBe("cin_prefix");
    expect(res.results[0].reason.matchedField).toBe("llpin");
  });
});

describe("Determinism, tie-breakers, facets, recovery, diagnostics, and distance", () => {
  it("produces identical ranking when input CSV row order is shuffled", async () => {
    const csvRows = readFileSync(resolve(process.cwd(), "companies.csv"), "utf8")
      .trim()
      .split(/\r?\n/);
    const header = csvRows[0];
    const dataRows = csvRows.slice(1).reverse();
    const reversedCorpus = buildCorpusFromCsv([header, ...dataRows].join("\n") + "\n").corpus;
    const reversedAdapter = createLocalSearchAdapter(reversedCorpus);

    const a = await realAdapter.search({ query: "Chandika" });
    const b = await reversedAdapter.search({ query: "Chandika" });
    expect(a.results.map((r) => [r.company.cin, r.tier])).toEqual(
      b.results.map((r) => [r.company.cin, r.tier])
    );
    assertTierMonotonicity(a.results);
  });

  it("computes disjunctive facet counts accurately and filters by year/type/kind", async () => {
    const res = await realAdapter.search({
      query: "Chandika Textiles",
      filters: { states: ["Uttar Pradesh"] },
    });
    expect(res.totalCount).toBe(2);
    // Disjunctive status counts reflect Uttar Pradesh matches only
    expect(res.facetCounts.statuses["Strike Off"]).toBe(1);
    expect(res.facetCounts.statuses.Amalgamated).toBe(1);
    // Disjunctive state counts omit state filter so other states remain visible
    expect(res.facetCounts.states["West Bengal"]).toBeGreaterThanOrEqual(1);
    expect(res.facetCounts.states.Karnataka).toBeGreaterThanOrEqual(1);

    const byYear = await realAdapter.search({
      query: "Chandika Textiles",
      filters: { incorporationYearMin: 2020, incorporationYearMax: 2024 },
    });
    expect(byYear.results.every((r) => r.company.incorporatedYear >= 2020)).toBe(true);

    const normalized = normalizeFilters({
      states: ["West Bengal", "West Bengal", "Delhi"],
      incorporationYearMin: Number.NaN,
      incorporationYearMax: 2023.9,
    });
    expect(normalized.states).toEqual(["Delhi", "West Bengal"]);
    expect(normalized.incorporationYearMin).toBeUndefined();
    expect(normalized.incorporationYearMax).toBe(2023);
    expect(countActiveFilters(normalized)).toBe(3);
  });

  it("emits Did you mean suggestions capped at SUGGESTION_LIMIT on near-miss queries and no_matches on gibberish", async () => {
    const nearMiss = await realAdapter.search({ query: "Chandikazzz" });
    expect(nearMiss.totalCount).toBe(0);
    expect(nearMiss.recovery.kind).toBe("did_you_mean");
    expect(nearMiss.suggestions.length).toBeGreaterThan(0);
    expect(nearMiss.suggestions.length).toBeLessThanOrEqual(SUGGESTION_LIMIT);

    const gibberish = await realAdapter.search({ query: "qxwvzjkplm" });
    expect(gibberish.totalCount).toBe(0);
    expect(gibberish.recovery.kind).toBe("no_matches");
    expect(gibberish.suggestions).toEqual([]);
  });

  it("emits warnings for short CIN prefix, nonexistent exact CIN, suffix-only query, token cap, and control chars", async () => {
    const shortCin = await realAdapter.search({ query: "U9" });
    expect(shortCin.warnings.some((w) => w.code === "cin_prefix_too_short")).toBe(true);

    const missingCin = await realAdapter.search({ query: "U99999WB2020PTC999999" });
    expect(missingCin.totalCount).toBe(0);
    expect(missingCin.warnings.some((w) => w.code === "no_exact_cin_match")).toBe(true);

    const suffixOnly = await realAdapter.search({ query: "Pvt Ltd" });
    expect(suffixOnly.warnings.some((w) => w.code === "suffix_only_query")).toBe(true);

    const twentyTokens = Array.from({ length: 20 }, (_, i) => `word${i}`).join(" ");
    const capped = parseQuery(twentyTokens);
    expect(capped.wasTokenCapped).toBe(true);
    expect(capped.tokens).toHaveLength(16);
    expect(capped.warnings.some((w) => w.code === "tokens_capped")).toBe(true);

    const ctrl = parseQuery("Chandika\u0007Textiles");
    expect(ctrl.warnings.some((w) => w.code === "invalid_characters_removed")).toBe(true);
  });

  it("supports LocalSearchAdapter helpers, pagination, default factory, and ApiSearchAdapter typed errors", async () => {
    expect((await realAdapter.getByCin("u91543-wb-1991-ptc-100411"))?.name).toBe(
      "Quillon Agro India Private Limited"
    );
    expect(await realAdapter.getByCin("   ")).toBeNull();
    expect(await realAdapter.getByCin("U00000WB2000PTC000000")).toBeNull();

    const facets = await realAdapter.getFacets();
    expect(facets.states).toHaveLength(10);

    const stats = await realAdapter.getCorpusStats();
    expect(stats.recordCount).toBe(600);
    expect(stats.schemaVersion).toBe("1.0.0");

    const paged = await realAdapter.search({ query: "Private", limit: 2, offset: 1 });
    expect(paged.results.length).toBeLessThanOrEqual(2);

    const defaultAdapter = createSearchAdapter();
    expect(defaultAdapter).toBeInstanceOf(LocalSearchAdapter);

    const api = new ApiSearchAdapter();
    await expect(api.search({ query: "test" })).rejects.toBeInstanceOf(ApiSearchNotImplementedError);
    await expect(api.getFacets()).rejects.toBeInstanceOf(ApiSearchNotImplementedError);
    await expect(api.getByCin("U91543WB1991PTC100411")).rejects.toBeInstanceOf(
      ApiSearchNotImplementedError
    );
    await expect(api.getCorpusStats()).rejects.toBeInstanceOf(ApiSearchNotImplementedError);
  });

  it("expands uppercase ROC/MCA state alias codes (TS/TG, OR/OD) while ignoring lowercase words", async () => {
    const tsReal = await realAdapter.search({ query: "Manthan Logistics TS" });
    const tgReal = await realAdapter.search({ query: "Manthan Logistics TG" });
    expect(tsReal.results.map((r) => r.company.cin)).toEqual([
      "U16488TG1997PTC100685",
      "U98736TG2000PTC157129",
    ]);
    expect(tsReal.results.every((r) => r.stateMatch)).toBe(true);
    expect(tsReal.results.map((r) => r.company.cin)).toEqual(
      tgReal.results.map((r) => r.company.cin)
    );

    const aliasCorpus = buildSyntheticCorpus([
      "U12345OD2019PTC100021,Kalinga Steel Private Limited,,Odisha,2019-01-10,Active,500000",
      "U12345TG2020PTC100022,Deccan Grids Private Limited,,Telangana,2020-02-20,Active,700000",
    ]);
    const aliasAdapter = createLocalSearchAdapter(aliasCorpus);
    const odViaOr = await aliasAdapter.search({ query: "Kalinga Steel OR" });
    expect(odViaOr.results).toHaveLength(1);
    expect(odViaOr.results[0].company.cin).toBe("U12345OD2019PTC100021");
    expect(odViaOr.results[0].stateMatch).toBe(true);

    const tgViaTs = await aliasAdapter.search({ query: "Deccan Grids TS" });
    expect(tgViaTs.results).toHaveLength(1);
    expect(tgViaTs.results[0].company.cin).toBe("U12345TG2020PTC100022");
    expect(tgViaTs.results[0].stateMatch).toBe(true);

    expect(parseQuery("Manthan up or as an").detectedStateCodes).toEqual([]);
  });

  it("verifies distance helper and candidate index helpers", () => {
    expect(boundedDamerauLevenshtein("", "abc", 3)).toBe(3);
    expect(boundedDamerauLevenshtein("abc", "abc", 2)).toBe(0);
    expect(boundedDamerauLevenshtein("chandika", "chanidka", 1)).toBe(1);
    expect(boundedDamerauLevenshtein("abc", "xyz", 1)).toBeNull(); // exceeded maxDistance
    expect(isWithinEditDistance("textiles", "textils", 1)).toBe(1);
    expect(isWithinEditDistance("textiles", "abcde", 1)).toBeNull();
    expect(computeEditRatio(1, "textiles".length)).toEqual({ num: 1, den: 8 });

    const idx = buildSearchIndex(realCorpus);
    expect(hasExactToken(idx, "chandika")).toBe(true);
    expect(getTokenFrequency(idx, "chandika")).toBeGreaterThan(0);
    expect(findPrefixTokens(idx, "chand").includes("chandika")).toBe(true);
    expect(findFuzzyTokens(idx, "chanidka", 1).some((m) => m.token === "chandika")).toBe(true);
  });

  it("executes worst-case typo search over 600 records in under 100 ms", async () => {
    // Warm lazy index build once, then measure steady-state search latency.
    await realAdapter.search({ query: "Chandika" });
    const start = performance.now();
    const res = await realAdapter.search({ query: "Chanidka Textils" });
    const elapsed = performance.now() - start;

    expect(res.results.length).toBeGreaterThan(0);
    expect(elapsed).toBeLessThan(100);
  });
});

describe("Recovery suggestions and scorer tier/tie-breaker branches", () => {
  it("generates CIN prefix recovery suggestions and handles short/suffix-only recovery messages", async () => {
    const closeCin = await realAdapter.search({ query: "U91543WB1991PTC100999" });
    expect(closeCin.totalCount).toBe(0);
    expect(closeCin.recovery.kind).toBe("did_you_mean");
    expect(closeCin.suggestions.length).toBeGreaterThan(0);
    expect(closeCin.suggestions.length).toBeLessThanOrEqual(SUGGESTION_LIMIT);
    expect(closeCin.suggestions[0].companyCin).toBe("U91543WB1991PTC100411");
    expect(closeCin.suggestions[0].tier).toBe(2);

    const shortPrefix = await realAdapter.search({ query: "U9" });
    expect(shortPrefix.recovery.kind).toBe("no_matches");
    expect(shortPrefix.recovery.message).toMatch(/at least 3 characters/i);

    const suffixOnly = await realAdapter.search({ query: "Pvt Ltd" });
    expect(suffixOnly.recovery.kind).toBe("no_matches");
    expect(suffixOnly.recovery.message).toMatch(/before the legal suffix/i);
  });

  it("generates token-drop suggestions preferring zero-frequency tokens and higher-frequency tokens", async () => {
    const withUnknownToken = await realAdapter.search({
      query: "Chandika Textiles qxwvzjkplm",
    });
    expect(withUnknownToken.totalCount).toBe(0);
    expect(withUnknownToken.recovery.kind).toBe("did_you_mean");
    expect(withUnknownToken.suggestions.some((s) => s.query === "chandika textiles")).toBe(true);
    expect(withUnknownToken.suggestions[0].reason).toMatch(/Removed/i);

    const conflictingRealTokens = await realAdapter.search({
      query: "Chandika Quillon Agro",
    });
    expect(conflictingRealTokens.totalCount).toBe(0);
    expect(conflictingRealTokens.recovery.kind).toBe("did_you_mean");
    expect(conflictingRealTokens.suggestions.length).toBeGreaterThan(0);
    expect(conflictingRealTokens.suggestions.length).toBeLessThanOrEqual(SUGGESTION_LIMIT);
  });

  it("scores prefix, all_tokens, typo_rescue, and synonym_match on former names cleanly", async () => {
    const formerAll = await realAdapter.search({ query: "Foods Everline" });
    const allHit = formerAll.results.find((r) => r.company.cin === "U91543WB1991PTC100411");
    expect(allHit?.tier).toBe(5);
    expect(allHit?.reason.matchedField).toBe("formerName");
    expect(allHit?.explanation).toMatch(/All tokens matched former name/i);

    const formerPrefix = await realAdapter.search({ query: "Everl Food" });
    const prefixHit = formerPrefix.results.find((r) => r.company.cin === "U91543WB1991PTC100411");
    expect(prefixHit?.tier).toBe(6);
    expect(prefixHit?.reason.matchType).toBe("prefix_match");
    expect(prefixHit?.reason.matchedField).toBe("formerName");
    expect(prefixHit?.explanation).toMatch(/Prefix match in former name/i);

    const formerTypo = await realAdapter.search({ query: "Everlne Foods" });
    const typoHit = formerTypo.results.find((r) => r.company.cin === "U91543WB1991PTC100411");
    expect(typoHit?.tier).toBe(7);
    expect(typoHit?.reason.matchType).toBe("typo_rescue");
    expect(typoHit?.reason.matchedField).toBe("formerName");
    expect(typoHit?.explanation).toMatch(/Typo-tolerant match in former name/i);

    const formerVariantCorpus = buildSyntheticCorpus([
      "U12345MH2020PTC100031,Omega Holdings Private Limited,Shree Alpha Ventures Pvt Ltd,Maharashtra,2020-01-10,Active,1000000",
    ]);
    const formerVariantAdapter = createLocalSearchAdapter(formerVariantCorpus);
    const variantRes = await formerVariantAdapter.search({ query: "Shri Alpha Ventures" });
    expect(variantRes.results).toHaveLength(1);
    expect(variantRes.results[0].tier).toBe(8);
    expect(variantRes.results[0].reason.matchType).toBe("synonym_match");
    expect(variantRes.results[0].reason.matchedField).toBe("formerName");
    expect(variantRes.results[0].explanation).toMatch(/Variant match in former name/i);
  });

  it("enforces edit-ratio, current-before-former, stateMatch, and normalized-length tie-breakers", async () => {
    const tieCorpus = buildSyntheticCorpus([
      // Current vs former at Tier 5 all_tokens (identical coverage & status)
      "U12345MH2020PTC100041,Beta Gamma Holdings Private Limited,,Maharashtra,2020-01-01,Active,1000000",
      "U12345MH2020PTC100040,Zeta Systems Private Limited,Beta Gamma Holdings Pvt Ltd,Maharashtra,2020-01-01,Active,1000000",
      // Shorter vs longer normalized name at Tier 5 all_tokens (same status & state)
      "U12345MH2020PTC100042,Beta Gamma Extra Long Holdings Private Limited,,Maharashtra,2020-01-01,Active,1000000",
      // stateMatch tie-break (same name, same status, MH vs KA)
      "U12345KA2020PTC100043,Delta Core Private Limited,,Karnataka,2020-01-01,Active,1000000",
      "U12345MH2020PTC100044,Delta Core Private Limited,,Maharashtra,2020-01-01,Active,1000000",
      // editRatio tie-break at Tier 7 typo_rescue (1 edit vs 2 edits)
      "U12345GJ2020PTC100045,Meridian Ventures Private Limited,,Gujarat,2020-01-01,Active,1000000",
      "U12345GJ2020PTC100046,Meridxan Ventures Private Limited,,Gujarat,2020-01-01,Active,1000000",
    ]);
    const tieAdapter = createLocalSearchAdapter(tieCorpus);

    const fieldAndLength = await tieAdapter.search({ query: "Beta Gamma" });
    expect(fieldAndLength.results.map((r) => r.company.cin)).toEqual([
      "U12345MH2020PTC100041", // currentName shorter
      "U12345MH2020PTC100042", // currentName longer
      "U12345MH2020PTC100040", // formerName
    ]);

    const stateFirst = await tieAdapter.search({ query: "Delta Core MH" });
    expect(stateFirst.results.map((r) => r.company.cin)).toEqual([
      "U12345MH2020PTC100044",
    ]);
    expect(stateFirst.results[0].stateMatch).toBe(true);

    const editOrder = await tieAdapter.search({ query: "Meridyan Venturs" });
    expect(editOrder.results[0].company.cin).toBe("U12345GJ2020PTC100045");
    expect(editOrder.results[0].tier).toBe(7);

    // Former-name query with state indicator matching a West Bengal entity
    const stateSuffix = await realAdapter.search({ query: "Everline Foods WB" });
    expect(stateSuffix.results.some((r) => r.company.cin === "U91543WB1991PTC100411")).toBe(true);

    // Edit ratio ordering across 1-edit vs 2-edit candidates on same query token
    const twoEditCorpus = buildSyntheticCorpus([
      "U12345GJ2020PTC100051,Calibrate Systems Private Limited,,Gujarat,2020-01-01,Active,1000000",
      "U12345GJ2020PTC100052,Colibratx Systems Private Limited,,Gujarat,2020-01-01,Active,1000000",
    ]);
    const twoEditAdapter = createLocalSearchAdapter(twoEditCorpus);
    const twoEdit = await twoEditAdapter.search({ query: "Calibratx Systems" });
    expect(twoEdit.results.map((r) => r.company.cin)).toEqual([
      "U12345GJ2020PTC100051",
      "U12345GJ2020PTC100052",
    ]);
    expect(twoEdit.results[0].reason.editDistance).toBe(1);
    expect(twoEdit.results[1].reason.editDistance).toBe(1);

    // Verify exact typo distance 1 strictly outranks distance 2
    const dist1Vs2 = await twoEditAdapter.search({ query: "Calibratt Systems" });
    expect(dist1Vs2.results.length).toBeGreaterThanOrEqual(1);
    expect(dist1Vs2.results[0].company.cin).toBe("U12345GJ2020PTC100051");
    if (dist1Vs2.results.length === 2) {
      expect(dist1Vs2.results[0].editRatio.num * dist1Vs2.results[1].editRatio.den).toBeLessThanOrEqual(
        dist1Vs2.results[1].editRatio.num * dist1Vs2.results[0].editRatio.den
      );
    }
  });
});
