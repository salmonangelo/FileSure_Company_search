import type {
  CompanyStatus,
  CompanyType,
  RankingTier,
} from "../contracts/search";

export const RANKING_TIERS = {
  CIN_EXACT: 1,
  CIN_PREFIX: 2,
  NAME_EXACT: 3,
  FORMER_NAME_EXACT: 4,
  ALL_TOKENS: 5,
  PREFIX_MATCH: 6,
  TYPO_RESCUE: 7,
  SYNONYM_MATCH: 8,
} as const satisfies Record<string, RankingTier>;

export interface RankingTierMeta {
  tier: RankingTier;
  code:
    | "cin_exact"
    | "cin_prefix"
    | "name_exact"
    | "former_name_exact"
    | "all_tokens"
    | "prefix_match"
    | "typo_rescue"
    | "synonym_match";
  label: string;
  shortLabel: string;
}

export const RANKING_TIER_META: Readonly<Record<RankingTier, RankingTierMeta>> =
  {
    1: {
      tier: 1,
      code: "cin_exact",
      label: "Exact CIN / LLPIN match",
      shortLabel: "Exact CIN",
    },
    2: {
      tier: 2,
      code: "cin_prefix",
      label: "CIN / LLPIN prefix match",
      shortLabel: "CIN Prefix",
    },
    3: {
      tier: 3,
      code: "name_exact",
      label: "Exact legal name match",
      shortLabel: "Exact Name",
    },
    4: {
      tier: 4,
      code: "former_name_exact",
      label: "Former name match",
      shortLabel: "Former Name",
    },
    5: {
      tier: 5,
      code: "all_tokens",
      label: "All tokens matched",
      shortLabel: "All Tokens",
    },
    6: {
      tier: 6,
      code: "prefix_match",
      label: "Prefix token match",
      shortLabel: "Prefix",
    },
    7: {
      tier: 7,
      code: "typo_rescue",
      label: "Typo-tolerant match",
      shortLabel: "Typo Rescue",
    },
    8: {
      tier: 8,
      code: "synonym_match",
      label: "Variant / synonym match",
      shortLabel: "Variant",
    },
  };

export const STATUS_ORDER: Readonly<Record<CompanyStatus, number>> = {
  Active: 0,
  Dormant: 1,
  "Under Liquidation": 2,
  Amalgamated: 3,
  "Strike Off": 4,
};

export const MAX_QUERY_LENGTH = 200;
export const MAX_QUERY_TOKENS = 16;
export const MIN_CIN_PREFIX = 3;
export const SUGGESTION_LIMIT = 3;
export const TRIGRAM_SIZE = 3;
export const TRIGRAM_MIN_OVERLAP = 1;

export function maxEditDistanceForLength(len: number): number {
  if (len <= 3) return 0;
  if (len <= 6) return 1;
  return 2;
}

/**
 * Corporate legal suffixes ordered strictly longest-first so multi-word
 * suffixes strip before their shorter fragments.
 * Note: bare "india" is intentionally excluded; only parenthesized "(India)"
 * and "(I)" are removed via COUNTRY_PAREN_MARKERS.
 */
export const LEGAL_SUFFIXES: readonly string[] = [
  "limited liability partnership",
  "opc private limited",
  "one person company",
  "company limited",
  "private limited",
  "public limited",
  "opc pvt ltd",
  "private ltd",
  "pvt limited",
  "co limited",
  "limited",
  "pvt ltd",
  "co ltd",
  "p ltd",
  "inc",
  "llp",
  "ltd",
  "opc",
  "pvt",
] as const;

export const COUNTRY_PAREN_MARKERS: readonly string[] = ["india", "i"] as const;

export const TRANSLITERATION_GROUPS: readonly (readonly string[])[] = [
  ["shree", "shri", "sri"],
] as const;

export const ABBREVIATION_GROUPS: readonly (readonly string[])[] = [
  ["tech", "technologies", "technology"],
  ["pharma", "pharmaceuticals", "pharmaceutical"],
  ["intl", "international"],
] as const;

/**
 * All Indian states and union territories with MCA/ROC 2-letter aliases
 * (including TG/TS for Telangana, OR/OD for Odisha, UA/UK/UR for Uttarakhand,
 * DN/DD/DH for Dadra & Nagar Haveli and Daman & Diu, CG/CT for Chhattisgarh,
 * and PN/PY for Puducherry).
 */
export const INDIAN_STATE_CODES: Readonly<Record<string, string>> = {
  AN: "Andaman and Nicobar Islands",
  AP: "Andhra Pradesh",
  AR: "Arunachal Pradesh",
  AS: "Assam",
  BR: "Bihar",
  CG: "Chhattisgarh",
  CH: "Chandigarh",
  CT: "Chhattisgarh",
  DD: "Dadra and Nagar Haveli and Daman and Diu",
  DH: "Dadra and Nagar Haveli and Daman and Diu",
  DL: "Delhi",
  DN: "Dadra and Nagar Haveli and Daman and Diu",
  GA: "Goa",
  GJ: "Gujarat",
  HP: "Himachal Pradesh",
  HR: "Haryana",
  JH: "Jharkhand",
  JK: "Jammu and Kashmir",
  KA: "Karnataka",
  KL: "Kerala",
  LA: "Ladakh",
  LD: "Lakshadweep",
  MH: "Maharashtra",
  ML: "Meghalaya",
  MN: "Manipur",
  MP: "Madhya Pradesh",
  MZ: "Mizoram",
  NL: "Nagaland",
  OD: "Odisha",
  OR: "Odisha",
  PB: "Punjab",
  PN: "Puducherry",
  PY: "Puducherry",
  RJ: "Rajasthan",
  SK: "Sikkim",
  TG: "Telangana",
  TN: "Tamil Nadu",
  TR: "Tripura",
  TS: "Telangana",
  UA: "Uttarakhand",
  UK: "Uttarakhand",
  UP: "Uttar Pradesh",
  UR: "Uttarakhand",
  WB: "West Bengal",
} as const;

export const COMPANY_TYPE_BY_CIN_CODE: Readonly<Record<string, CompanyType>> = {
  FLC: "Public Limited",
  FTC: "Private Limited",
  GAP: "Government",
  GOI: "Government",
  LLP: "LLP",
  NPL: "Section 8",
  OPC: "One Person Company",
  PLC: "Public Limited",
  PTC: "Private Limited",
  SGC: "Government",
  ULL: "Public Limited",
  ULT: "Private Limited",
} as const;

export interface DiscoveryExample {
  label: string;
  query: string;
  kind: "cin" | "former_name" | "typo";
}

export const DISCOVERY_EXAMPLES: readonly DiscoveryExample[] = [
  {
    label: "Exact CIN",
    query: "U91543WB1991PTC100411",
    kind: "cin",
  },
  {
    label: "Former Name",
    query: "Everline Foods Pvt Ltd",
    kind: "former_name",
  },
  {
    label: "Typo Rescue",
    query: "Chandika Textils",
    kind: "typo",
  },
] as const;

export const API_CONFIG = {
  baseUrl: "https://api.filesure.in/v1",
  searchEndpoint: "/companies/search",
  detailEndpoint: "/companies",
  facetsEndpoint: "/companies/facets",
  timeoutMs: 10_000,
} as const;
