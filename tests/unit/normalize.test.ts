import { describe, expect, it } from "vitest";
import {
  areTransliterationTokens,
  areVariantTokens,
  buildSkeletonToken,
  buildTrigrams,
  computeIdentityClusterKey,
  createIndexedNameEntry,
  expandTokenVariants,
  expandTokens,
  getTokenSynonyms,
  normalizeName,
} from "../../src/search/normalize";

describe("normalizeName — Unicode, punctuation, and span alignment", () => {
  it("applies NFKC normalization and strips diacritics while keeping exact raw spans", () => {
    const raw = "Chándika\u00A0\uFF34extiles ﬁnance";
    const result = normalizeName(raw);

    expect(result.tokens).toEqual(["chandika", "textiles", "finance"]);
    expect(result.normalized).toBe("chandika textiles finance");
    expect(result.tokenSpans.map((s) => raw.slice(s.start, s.end))).toEqual([
      "Chándika",
      "\uFF34extiles",
      "ﬁnance",
    ]);
  });

  it("folds punctuation to spaces and preserves exact offsets for combining marks and astral chars", () => {
    const raw = "A.B.'\"-_/(Co) 🚀 e\u0301lan";
    const result = normalizeName(raw);

    expect(result.tokens).toEqual(["a", "b", "co", "elan"]);
    expect(result.hasInvalidCharacters).toBe(true);
    expect(result.tokenSpans.map((s) => raw.slice(s.start, s.end))).toEqual([
      "A",
      "B",
      "Co",
      "e\u0301lan",
    ]);
  });

  it("folds '&' to 'and' (including M&M) with exact span alignment onto '&'", () => {
    const raw = "M&M Logistics & Trading Pvt. Ltd.";
    const result = normalizeName(raw);

    expect(result.tokens).toEqual(["m", "and", "m", "logistics", "and", "trading"]);
    expect(result.strippedSuffixes).toEqual(["pvt ltd"]);
    expect(result.tokenSpans.map((s) => raw.slice(s.start, s.end))).toEqual([
      "M",
      "&",
      "M",
      "Logistics",
      "&",
      "Trading",
    ]);
  });

  it("strips parenthesized '(India)' and '(I)' while preserving bare 'India'", () => {
    const parenIndia = normalizeName("Everline Infra (India) Private Limited");
    expect(parenIndia.tokens).toEqual(["everline", "infra"]);
    expect(parenIndia.strippedCountryMarkers).toEqual(["(India)"]);
    expect(parenIndia.tokenSpans.map((s) => parenIndia.raw.slice(s.start, s.end))).toEqual([
      "Everline",
      "Infra",
    ]);

    const parenI = normalizeName("Bharat Forge (I) Ltd.");
    expect(parenI.tokens).toEqual(["bharat", "forge"]);
    expect(parenI.strippedCountryMarkers).toEqual(["(I)"]);

    const bareIndia = normalizeName("Quillon Agro India Private Limited");
    expect(bareIndia.tokens).toEqual(["quillon", "agro", "india"]);
    expect(bareIndia.strippedCountryMarkers).toEqual([]);
    expect(bareIndia.tokenSpans.map((s) => bareIndia.raw.slice(s.start, s.end))).toEqual([
      "Quillon",
      "Agro",
      "India",
    ]);
  });

  it("guards against collapsing standalone '(India)' or '(I)' to empty", () => {
    const onlyParen = normalizeName("(India)");
    expect(onlyParen.tokens).toEqual(["india"]);
    expect(onlyParen.strippedCountryMarkers).toEqual([]);
  });

  it("leaves unclosed parentheses untouched as punctuation separators", () => {
    const raw = "Acme (India Private Limited";
    const result = normalizeName(raw);
    expect(result.tokens).toEqual(["acme", "india"]);
    expect(result.strippedCountryMarkers).toEqual([]);
  });
});

describe("normalizeName — legal suffixes and suffix-only guard", () => {
  it("strips multi-word legal suffixes longest-first", () => {
    expect(normalizeName("Orion Works OPC Private Limited").tokens).toEqual(["orion", "works"]);
    expect(normalizeName("Orion Works Limited Liability Partnership").tokens).toEqual(["orion", "works"]);
    expect(normalizeName("Orion Works Private Limited").tokens).toEqual(["orion", "works"]);
    expect(normalizeName("Orion Works Pvt Ltd").tokens).toEqual(["orion", "works"]);
    expect(normalizeName("Orion Works Co. Ltd.").tokens).toEqual(["orion", "works"]);
    expect(normalizeName("Orion Works LLP").tokens).toEqual(["orion", "works"]);
    expect(normalizeName("Orion Works Ltd").tokens).toEqual(["orion", "works"]);
  });

  it("guards suffix-only queries so they do not collapse empty", () => {
    for (const suffixOnly of ["Limited", "Private Limited", "Pvt. Ltd.", "LLP"]) {
      const result = normalizeName(suffixOnly);
      expect(result.isSuffixOnly).toBe(true);
      expect(result.tokens.length).toBeGreaterThanOrEqual(1);
      expect(result.strippedSuffixes).toEqual([]);
    }
  });

  it("strips stacked legal suffixes while keeping at least one core token", () => {
    const result = normalizeName("Apex Ltd Pvt Ltd");
    expect(result.tokens).toEqual(["apex"]);
    expect(result.strippedSuffixes).toEqual(["pvt ltd", "ltd"]);
  });
});

describe("variant expansion, transliteration, skeleton, and trigrams", () => {
  it("expands Shree/Shri/Sri transliterations with literal token first", () => {
    expect(expandTokenVariants("shree")).toEqual(["shree", "shri", "sri"]);
    expect(expandTokenVariants("shri")).toEqual(["shri", "shree", "sri"]);
    expect(getTokenSynonyms("sri")).toEqual(["shree", "shri"]);
    expect(areTransliterationTokens("shree", "shri")).toBe(true);
    expect(areTransliterationTokens("shri", "sri")).toBe(true);
    expect(areTransliterationTokens("shree", "shree")).toBe(false);
    expect(areTransliterationTokens("tech", "technologies")).toBe(false);
  });

  it("expands Tech/Pharma/Intl abbreviation groups without mutating literal tokens", () => {
    expect(expandTokenVariants("tech")).toEqual(["tech", "technologies", "technology"]);
    expect(expandTokenVariants("pharma")).toEqual(["pharma", "pharmaceutical", "pharmaceuticals"]);
    expect(expandTokenVariants("intl")).toEqual(["intl", "international"]);
    expect(expandTokenVariants("chandika")).toEqual(["chandika"]);
    expect(getTokenSynonyms("chandika")).toEqual([]);
    expect(areVariantTokens("tech", "technologies")).toBe(true);
    expect(areVariantTokens("pharma", "pharmaceuticals")).toBe(true);
    expect(areVariantTokens("intl", "international")).toBe(true);
    expect(areVariantTokens("tech", "tech")).toBe(false);
    expect(areVariantTokens("chandika", "textiles")).toBe(false);
    expect(expandTokens(["shree", "tech", "india"])).toEqual([
      ["shree", "shri", "sri"],
      ["tech", "technologies", "technology"],
      ["india"],
    ]);
  });

  it("builds deterministic skeleton tokens and trigrams", () => {
    expect(buildSkeletonToken("")).toBe("");
    expect(buildSkeletonToken("2024")).toBe("2024");
    expect(buildSkeletonToken("aa")).toBe("a");
    expect(buildSkeletonToken("ab")).toBe("ab");
    expect(buildSkeletonToken("chandikaa")).toBe("chndk");
    expect(buildSkeletonToken("everline")).toBe("evrln");

    expect(buildTrigrams("")).toEqual([]);
    expect(buildTrigrams("ab")).toEqual(["ab"]);
    expect(buildTrigrams("abca")).toEqual(["abc", "bca"]);
  });

  it("creates IndexedNameEntry and identityClusterKey cleanly", () => {
    const entry = createIndexedNameEntry("Everline Infra (India) Private Limited");
    expect(entry).toEqual({
      raw: "Everline Infra (India) Private Limited",
      normalized: "everline infra",
      collapsed: "everlineinfra",
      tokens: ["everline", "infra"],
      tokenSpans: [
        { token: "everline", start: 0, end: 8 },
        { token: "infra", start: 9, end: 14 },
      ],
      skeletonTokens: ["evrln", "infr"],
      trigrams: buildTrigrams("everlineinfra"),
    });
    expect(computeIdentityClusterKey("Everline Infra (I) Pvt Ltd")).toBe("everline infra");
    expect(computeIdentityClusterKey("Everline Infra India Private Limited")).toBe("everline infra india");
  });
});
