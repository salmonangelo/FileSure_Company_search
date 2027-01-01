import { describe, expect, it } from "vitest";
import {
  CIN_EXACT_REGEX,
  LLPIN_CANONICAL_REGEX,
  LLPIN_INPUT_REGEX,
  analyzeIdentifier,
  canonicalizeIdentifier,
  formatLlpinDisplay,
  isCinPrefixShape,
  isExactCinShape,
  isExactIdentifierShape,
  isExactLlpinShape,
  isLlpinPrefixShape,
  isValidCin,
  isValidLlpin,
  parseCin,
  parseIdentifier,
  parseLlpin,
} from "../../src/search/identifiers";

describe("CIN canonicalization, validation, and parsing", () => {
  it("canonicalizes lowercase, spaced, and hyphenated CINs", () => {
    expect(canonicalizeIdentifier("u91543 wb1991 ptc100411")).toBe("U91543WB1991PTC100411");
    expect(canonicalizeIdentifier("U91543-WB-1991-PTC-100411")).toBe("U91543WB1991PTC100411");
    expect(CIN_EXACT_REGEX.test("U91543WB1991PTC100411")).toBe(true);
    expect(isValidCin("u91543 wb1991 ptc100411")).toBe(true);
    expect(isExactCinShape("U91543-WB-1991-PTC-100411")).toBe(true);
    expect(isExactIdentifierShape("U91543WB1991PTC100411")).toBe(true);
  });

  it("rejects invalid CIN lengths, prefixes, and malformed segments", () => {
    expect(isValidCin("U91543WB1991PTC10041")).toBe(false); // 20 chars
    expect(isValidCin("U91543WB1991PTC1004110")).toBe(false); // 22 chars
    expect(isValidCin("X91543WB1991PTC100411")).toBe(false); // invalid listing char
    expect(isValidCin("U9154AWB1991PTC100411")).toBe(false); // letter in NIC digits
    expect(isValidCin("U91543121991PTC100411")).toBe(false); // digits in state code
    expect(isValidCin("U91543WB199APTC100411")).toBe(false); // letter in year
    expect(isValidCin("U91543WB1991PT1100411")).toBe(false); // digit in type code
    expect(isValidCin("U91543WB1991PTC10041A")).toBe(false); // letter in reg number
    expect(parseCin("BAD")).toBeNull();
  });

  it("parses Listed/Unlisted CINs, company types, and state aliases (incl. TS/TG and unknown)", () => {
    const ptc = parseCin("U91543WB1991PTC100411");
    expect(ptc).toEqual({
      kind: "cin",
      entityKind: "company",
      canonical: "U91543WB1991PTC100411",
      display: "U91543WB1991PTC100411",
      listingStatus: "Unlisted",
      nicCode: "91543",
      stateCode: "WB",
      stateName: "West Bengal",
      incorporatedYear: 1991,
      companyTypeCode: "PTC",
      companyType: "Private Limited",
      registrationNumber: "100411",
    });

    const listedPlc = parseCin("L12345TS2015PLC000123");
    expect(listedPlc?.listingStatus).toBe("Listed");
    expect(listedPlc?.companyType).toBe("Public Limited");
    expect(listedPlc?.stateName).toBe("Telangana");

    const unknownStateAndType = parseCin("U12345ZZ2020XYZ000123");
    expect(unknownStateAndType?.stateName).toBeNull();
    expect(unknownStateAndType?.companyType).toBe("Unknown");
  });
});

describe("LLPIN canonicalization, validation, and parsing", () => {
  it("accepts hyphenated, spaced, and compact LLPINs and displays as AAA-NNNN", () => {
    expect(LLPIN_INPUT_REGEX.test("AAB-1234")).toBe(true);
    expect(LLPIN_CANONICAL_REGEX.test("AAB1234")).toBe(true);
    expect(isValidLlpin("AAB-1234")).toBe(true);
    expect(isValidLlpin("aab1234")).toBe(true);
    expect(isValidLlpin("aab 1234")).toBe(true);
    expect(isExactLlpinShape("AAB-1234")).toBe(true);
    expect(isExactIdentifierShape("aab1234")).toBe(true);
    expect(formatLlpinDisplay("aab1234")).toBe("AAB-1234");
    expect(formatLlpinDisplay("bad")).toBe("BAD");

    expect(parseLlpin("aab1234")).toEqual({
      kind: "llpin",
      entityKind: "llp",
      canonical: "AAB1234",
      display: "AAB-1234",
      listingStatus: "LLP",
      companyType: "LLP",
    });
    expect(parseIdentifier("AAB-1234")?.kind).toBe("llpin");
  });

  it("rejects malformed LLPINs", () => {
    expect(isValidLlpin("AA-1234")).toBe(false);
    expect(isValidLlpin("AAB-123")).toBe(false);
    expect(isValidLlpin("AAB-12345")).toBe(false);
    expect(isValidLlpin("123-4567")).toBe(false);
    expect(isValidLlpin("AAB--1234")).toBe(false);
    expect(parseLlpin("AAB-12345")).toBeNull();
  });
});

describe("prefix length guards and analyzeIdentifier", () => {
  it("enforces MIN_CIN_PREFIX and avoids classifying ordinary words as prefixes", () => {
    expect(isCinPrefixShape("U9")).toBe(false);
    expect(isCinPrefixShape("U91")).toBe(true);
    expect(isCinPrefixShape("U91543WB")).toBe(true);
    expect(isCinPrefixShape("U91543WB1991PTC100411")).toBe(false); // exact, not prefix
    expect(isCinPrefixShape("U91543 WB")).toBe(false); // internal whitespace
    expect(isCinPrefixShape("LTD")).toBe(false);
    expect(isCinPrefixShape("UNION")).toBe(false);
    expect(isCinPrefixShape("U915431")).toBe(false); // invalid digit at state position

    expect(isLlpinPrefixShape("ABC")).toBe(false); // word, no trailing digit
    expect(isLlpinPrefixShape("AAB1")).toBe(true);
    expect(isLlpinPrefixShape("AAB-12")).toBe(true);
    expect(isLlpinPrefixShape("aab 123")).toBe(true);
    expect(isLlpinPrefixShape("AAB-1234")).toBe(false); // exact, not prefix
  });

  it("classifies exact, prefix, short prefix, likely invalid, and plain text accurately", () => {
    expect(analyzeIdentifier("U91543WB1991PTC100411")).toMatchObject({
      isExactCin: true,
      entityKindHint: "company",
      isLikelyInvalid: false,
    });
    expect(analyzeIdentifier("aab-1234")).toMatchObject({
      isExactLlpin: true,
      canonical: "AAB1234",
      entityKindHint: "llp",
    });
    expect(analyzeIdentifier("U91543WB")).toMatchObject({
      isCinPrefix: true,
      isShortPrefix: false,
      entityKindHint: "company",
    });
    expect(analyzeIdentifier("AAB-12")).toMatchObject({
      isLlpinPrefix: true,
      entityKindHint: "llp",
    });
    expect(analyzeIdentifier("U9")).toMatchObject({
      isShortPrefix: true,
      isCinPrefix: false,
      entityKindHint: "company",
    });
    expect(analyzeIdentifier("U91543123456")).toMatchObject({
      isLikelyInvalid: true,
      isCinPrefix: false,
      entityKindHint: "company",
    });
    expect(analyzeIdentifier("AAB-123456")).toMatchObject({
      isLikelyInvalid: true,
      entityKindHint: "llp",
    });
    expect(analyzeIdentifier("Chandika Textiles")).toMatchObject({
      isExactCin: false,
      isExactLlpin: false,
      isCinPrefix: false,
      isLlpinPrefix: false,
      isShortPrefix: false,
      isLikelyInvalid: false,
      entityKindHint: null,
      parsed: null,
    });
  });
});
