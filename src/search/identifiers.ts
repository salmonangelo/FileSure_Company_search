import {
  COMPANY_TYPE_BY_CIN_CODE,
  INDIAN_STATE_CODES,
  MIN_CIN_PREFIX,
} from "../config/ranking";
import type { CompanyType, EntityKind } from "../contracts/search";

export const CIN_EXACT_REGEX = /^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$/;
export const LLPIN_INPUT_REGEX = /^[A-Z]{3}[\s-]?\d{4}$/;
export const LLPIN_CANONICAL_REGEX = /^[A-Z]{3}\d{4}$/;

const LLPIN_PREFIX_REGEX = /^[A-Z]{3}\d{1,3}$/;
const LIKELY_CIN_ATTEMPT_REGEX = /^[A-Z]\d{2,}/;
const LIKELY_LLPIN_ATTEMPT_REGEX = /^[A-Z]{3}-\d+/;
const LIKELY_LONG_LLPIN_REGEX = /^[A-Z]{3}\d{5,}$/;

export interface ParsedCin {
  kind: "cin";
  entityKind: "company";
  canonical: string;
  display: string;
  listingStatus: "Listed" | "Unlisted";
  nicCode: string;
  stateCode: string;
  stateName: string | null;
  incorporatedYear: number;
  companyTypeCode: string;
  companyType: CompanyType;
  registrationNumber: string;
}

export interface ParsedLlpin {
  kind: "llpin";
  entityKind: "llp";
  canonical: string;
  display: string;
  listingStatus: "LLP";
  companyType: "LLP";
}

export type ParsedIdentifier = ParsedCin | ParsedLlpin;

export interface IdentifierAnalysis {
  canonical: string;
  isExactCin: boolean;
  isExactLlpin: boolean;
  isCinPrefix: boolean;
  isLlpinPrefix: boolean;
  isShortPrefix: boolean;
  isLikelyInvalid: boolean;
  entityKindHint: EntityKind | null;
  parsed: ParsedIdentifier | null;
}

/**
 * Canonicalizes a CIN or LLPIN candidate by NFKC-normalizing, uppercasing,
 * and removing all whitespace and hyphens.
 */
export function canonicalizeIdentifier(raw: string): string {
  return raw.normalize("NFKC").toUpperCase().replace(/[\s-]+/g, "");
}

/**
 * Formats a canonical 7-char LLPIN ("AAANNNN") for display ("AAA-NNNN").
 */
export function formatLlpinDisplay(canonical: string): string {
  const clean = canonicalizeIdentifier(canonical);
  if (LLPIN_CANONICAL_REGEX.test(clean)) {
    return `${clean.slice(0, 3)}-${clean.slice(3)}`;
  }
  return clean;
}

/**
 * Checks whether a string conforms positionally to a prefix (1..21 chars)
 * of the 21-char MCA CIN schema: [LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}.
 */
function isValidCinPositionPrefix(canonical: string): boolean {
  if (canonical.length === 0 || canonical.length > 21) {
    return false;
  }
  for (let i = 0; i < canonical.length; i += 1) {
    const ch = canonical[i];
    if (i === 0) {
      if (ch !== "L" && ch !== "U") return false;
    } else if (i >= 1 && i <= 5) {
      if (ch < "0" || ch > "9") return false;
    } else if (i >= 6 && i <= 7) {
      if (ch < "A" || ch > "Z") return false;
    } else if (i >= 8 && i <= 11) {
      if (ch < "0" || ch > "9") return false;
    } else if (i >= 12 && i <= 14) {
      if (ch < "A" || ch > "Z") return false;
    } else if (i >= 15 && i <= 20) {
      if (ch < "0" || ch > "9") return false;
    }
  }
  return true;
}

export function isValidCin(raw: string): boolean {
  return CIN_EXACT_REGEX.test(canonicalizeIdentifier(raw));
}

export function isValidLlpin(raw: string): boolean {
  const trimmed = raw.normalize("NFKC").trim().toUpperCase();
  return LLPIN_INPUT_REGEX.test(trimmed);
}

export function parseCin(raw: string): ParsedCin | null {
  const canonical = canonicalizeIdentifier(raw);
  if (!CIN_EXACT_REGEX.test(canonical)) {
    return null;
  }
  const listingChar = canonical[0];
  const nicCode = canonical.slice(1, 6);
  const stateCode = canonical.slice(6, 8);
  const incorporatedYear = Number.parseInt(canonical.slice(8, 12), 10);
  const companyTypeCode = canonical.slice(12, 15);
  const registrationNumber = canonical.slice(15, 21);

  return {
    kind: "cin",
    entityKind: "company",
    canonical,
    display: canonical,
    listingStatus: listingChar === "L" ? "Listed" : "Unlisted",
    nicCode,
    stateCode,
    stateName: INDIAN_STATE_CODES[stateCode] ?? null,
    incorporatedYear,
    companyTypeCode,
    companyType: COMPANY_TYPE_BY_CIN_CODE[companyTypeCode] ?? "Unknown",
    registrationNumber,
  };
}

export function parseLlpin(raw: string): ParsedLlpin | null {
  const trimmed = raw.normalize("NFKC").trim().toUpperCase();
  if (!LLPIN_INPUT_REGEX.test(trimmed)) {
    return null;
  }
  const canonical = canonicalizeIdentifier(trimmed);
  return {
    kind: "llpin",
    entityKind: "llp",
    canonical,
    display: `${canonical.slice(0, 3)}-${canonical.slice(3)}`,
    listingStatus: "LLP",
    companyType: "LLP",
  };
}

export function parseIdentifier(raw: string): ParsedIdentifier | null {
  return parseCin(raw) ?? parseLlpin(raw);
}

export function isExactCinShape(raw: string): boolean {
  return isValidCin(raw);
}

export function isExactLlpinShape(raw: string): boolean {
  return isValidLlpin(raw);
}

export function isExactIdentifierShape(raw: string): boolean {
  return isExactCinShape(raw) || isExactLlpinShape(raw);
}

/**
 * Returns true for partial CIN prefixes of length [MIN_CIN_PREFIX, 20].
 * Requires at least one digit at position 1 so ordinary words starting with
 * L or U (e.g., "LTD", "UNION") are never treated as CIN prefixes.
 */
export function isCinPrefixShape(raw: string): boolean {
  const trimmed = raw.normalize("NFKC").trim().toUpperCase();
  if (/\s/.test(trimmed)) {
    return false;
  }
  const canonical = canonicalizeIdentifier(trimmed);
  if (canonical.length < MIN_CIN_PREFIX || canonical.length >= 21) {
    return false;
  }
  return isValidCinPositionPrefix(canonical);
}

/**
 * Returns true for partial LLPIN prefixes like "AAB-12" or "AAB12".
 * Requires at least 1 trailing digit so 3-letter words ("ABC") remain names.
 */
export function isLlpinPrefixShape(raw: string): boolean {
  const trimmed = raw.normalize("NFKC").trim().toUpperCase();
  if (!/^[A-Z]{3}[\s-]?\d{1,3}$/.test(trimmed)) {
    return false;
  }
  const canonical = canonicalizeIdentifier(trimmed);
  return canonical.length >= MIN_CIN_PREFIX && LLPIN_PREFIX_REGEX.test(canonical);
}

/**
 * Classifies a raw string as an exact CIN/LLPIN, a valid prefix, a too-short
 * prefix (e.g. "U9" or "L1"), a likely-invalid identifier attempt, or non-identifier.
 */
export function analyzeIdentifier(raw: string): IdentifierAnalysis {
  const trimmed = raw.normalize("NFKC").trim().toUpperCase();
  const canonical = canonicalizeIdentifier(trimmed);

  const parsedCin = parseCin(trimmed);
  if (parsedCin) {
    return {
      canonical: parsedCin.canonical,
      isExactCin: true,
      isExactLlpin: false,
      isCinPrefix: false,
      isLlpinPrefix: false,
      isShortPrefix: false,
      isLikelyInvalid: false,
      entityKindHint: "company",
      parsed: parsedCin,
    };
  }

  const parsedLlpin = parseLlpin(trimmed);
  if (parsedLlpin) {
    return {
      canonical: parsedLlpin.canonical,
      isExactCin: false,
      isExactLlpin: true,
      isCinPrefix: false,
      isLlpinPrefix: false,
      isShortPrefix: false,
      isLikelyInvalid: false,
      entityKindHint: "llp",
      parsed: parsedLlpin,
    };
  }

  const hasInternalWhitespace = /\s/.test(trimmed);

  if (!hasInternalWhitespace && isCinPrefixShape(trimmed)) {
    return {
      canonical,
      isExactCin: false,
      isExactLlpin: false,
      isCinPrefix: true,
      isLlpinPrefix: false,
      isShortPrefix: false,
      isLikelyInvalid: false,
      entityKindHint: "company",
      parsed: null,
    };
  }

  if (isLlpinPrefixShape(trimmed)) {
    return {
      canonical,
      isExactCin: false,
      isExactLlpin: false,
      isCinPrefix: false,
      isLlpinPrefix: true,
      isShortPrefix: false,
      isLikelyInvalid: false,
      entityKindHint: "llp",
      parsed: null,
    };
  }

  const isShortPrefix =
    !hasInternalWhitespace &&
    canonical.length >= 2 &&
    canonical.length < MIN_CIN_PREFIX &&
    isValidCinPositionPrefix(canonical);

  if (isShortPrefix) {
    return {
      canonical,
      isExactCin: false,
      isExactLlpin: false,
      isCinPrefix: false,
      isLlpinPrefix: false,
      isShortPrefix: true,
      isLikelyInvalid: false,
      entityKindHint: "company",
      parsed: null,
    };
  }

  const isLikelyInvalid =
    !hasInternalWhitespace &&
    ((LIKELY_CIN_ATTEMPT_REGEX.test(canonical) && canonical.length >= 6) ||
      LIKELY_LLPIN_ATTEMPT_REGEX.test(trimmed) ||
      LIKELY_LONG_LLPIN_REGEX.test(canonical));

  return {
    canonical,
    isExactCin: false,
    isExactLlpin: false,
    isCinPrefix: false,
    isLlpinPrefix: false,
    isShortPrefix: false,
    isLikelyInvalid,
    entityKindHint: LIKELY_LLPIN_ATTEMPT_REGEX.test(trimmed) || LIKELY_LONG_LLPIN_REGEX.test(canonical)
      ? "llp"
      : isLikelyInvalid
        ? "company"
        : null,
    parsed: null,
  };
}
