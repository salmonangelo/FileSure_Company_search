import {
  INDIAN_STATE_CODES,
  MAX_QUERY_LENGTH,
  MAX_QUERY_TOKENS,
  MIN_CIN_PREFIX,
} from "../config/ranking";
import type {
  EntityKind,
  ParsedQuery,
  QueryMode,
  QueryWarning,
} from "../contracts/search";
import { analyzeIdentifier } from "./identifiers";
import {
  buildTrigrams,
  expandTokens,
  normalizeName,
} from "./normalize";

/**
 * Maps lowercased canonical Indian state/UT names to all matching ROC/MCA
 * 2-letter aliases (e.g. "telangana" -> ["TG", "TS"]).
 */
const STATE_NAME_TO_CODES: readonly {
  readonly tokens: readonly string[];
  readonly codes: readonly string[];
}[] = (() => {
  const byName = new Map<string, Set<string>>();
  for (const [code, name] of Object.entries(INDIAN_STATE_CODES)) {
    const key = name.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    let set = byName.get(key);
    if (!set) {
      set = new Set<string>();
      byName.set(key, set);
    }
    set.add(code);
  }
  return [...byName.entries()]
    .map(([name, codes]) => ({
      tokens: name.split(/\s+/).filter(Boolean),
      codes: [...codes].sort(),
    }))
    .sort((a, b) => b.tokens.length - a.tokens.length);
})();

const STATE_CODE_TO_ALIASES: ReadonlyMap<string, readonly string[]> = (() => {
  const map = new Map<string, readonly string[]>();
  for (const entry of STATE_NAME_TO_CODES) {
    for (const code of entry.codes) {
      map.set(code, entry.codes);
    }
  }
  return map;
})();

function containsTokenSequence(
  haystack: readonly string[],
  needle: readonly string[]
): boolean {
  if (needle.length === 0 || needle.length > haystack.length) {
    return false;
  }
  for (let i = 0; i <= haystack.length - needle.length; i += 1) {
    let matched = true;
    for (let j = 0; j < needle.length; j += 1) {
      if (haystack[i + j] !== needle[j]) {
        matched = false;
        break;
      }
    }
    if (matched) {
      return true;
    }
  }
  return false;
}

/**
 * Detects Indian state codes from:
 * 1) Full state/UT names appearing as contiguous token sequences (case-insensitive).
 * 2) Explicit uppercase 2-letter ROC/MCA codes (so ordinary lowercase words
 *    like "up", "or", "as", "an" never falsely trigger state matching).
 */
function detectStateCodes(
  sanitized: string,
  allNormalizedTokens: readonly string[]
): string[] {
  const detected = new Set<string>();

  for (const entry of STATE_NAME_TO_CODES) {
    if (containsTokenSequence(allNormalizedTokens, entry.tokens)) {
      for (const code of entry.codes) {
        detected.add(code);
      }
    }
  }

  const rawChunks = sanitized.split(/[\s.,'"\-_/()]+/).filter(Boolean);
  for (const chunk of rawChunks) {
    if (chunk.length === 2 && chunk === chunk.toUpperCase()) {
      const aliases = STATE_CODE_TO_ALIASES.get(chunk);
      if (aliases) {
        for (const alias of aliases) {
          detected.add(alias);
        }
      }
    }
  }

  return [...detected].sort();
}

function isDisallowedControlCode(code: number): boolean {
  return (
    code <= 0x08 ||
    code === 0x0b ||
    code === 0x0c ||
    (code >= 0x0e && code <= 0x1f) ||
    code === 0x7f
  );
}

function stripControlChars(input: string): {
  cleaned: string;
  removedControlChars: boolean;
} {
  let cleaned = "";
  let removedControlChars = false;
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    if (isDisallowedControlCode(code)) {
      removedControlChars = true;
    } else {
      cleaned += input[i];
    }
  }
  return { cleaned, removedControlChars };
}

/**
 * Parses a raw user query into a bounded, normalized ParsedQuery with
 * identifier classification, token expansion, detected state codes, and
 * structured diagnostic warnings.
 */
export function parseQuery(raw: string): ParsedQuery {
  const warnings: QueryWarning[] = [];
  const truncated = raw.length > MAX_QUERY_LENGTH;
  const boundedRaw = truncated ? raw.slice(0, MAX_QUERY_LENGTH) : raw;

  if (truncated) {
    warnings.push({
      code: "query_truncated",
      message: `Query exceeded ${MAX_QUERY_LENGTH} characters and was truncated to the first ${MAX_QUERY_LENGTH} characters.`,
    });
  }

  const { cleaned: withoutControls, removedControlChars } =
    stripControlChars(boundedRaw);
  const sanitized = withoutControls.trim();

  if (sanitized.length === 0) {
    if (removedControlChars) {
      warnings.push({
        code: "invalid_characters_removed",
        message: "Unsupported characters were removed from the query.",
      });
    }
    return {
      raw,
      sanitized: "",
      mode: "empty",
      truncated,
      wasTokenCapped: false,
      normalizedCin: "",
      isExactCinShape: false,
      isCinPrefixShape: false,
      entityKindHint: null,
      normalizedName: "",
      collapsedName: "",
      tokens: [],
      expandedTokens: [],
      strippedSuffixes: [],
      detectedStateCodes: [],
      trigrams: [],
      warnings,
    };
  }

  // First analyze whole query as a CIN / LLPIN identifier (handles spaced or
  // hyphenated forms like "U91543 WB 1991 PTC 100411" or "AAB-1234").
  const wholeId = analyzeIdentifier(sanitized);
  let normalizedCin = "";
  let isExactCinShape = false;
  let isCinPrefixShape = false;
  let entityKindHint: EntityKind | null = null;
  let mode: QueryMode = "name";
  let nameInput = sanitized;

  if (wholeId.isExactCin || wholeId.isExactLlpin) {
    normalizedCin = wholeId.canonical;
    isExactCinShape = true;
    entityKindHint = wholeId.entityKindHint;
    mode = "identifier";
    nameInput = "";
  } else if (wholeId.isCinPrefix || wholeId.isLlpinPrefix) {
    normalizedCin = wholeId.canonical;
    isCinPrefixShape = true;
    entityKindHint = wholeId.entityKindHint;
    mode = "identifier";
    nameInput = "";
  } else if (wholeId.isShortPrefix) {
    normalizedCin = wholeId.canonical;
    entityKindHint = wholeId.entityKindHint;
    mode = "identifier";
    nameInput = "";
    warnings.push({
      code: "cin_prefix_too_short",
      message: `Enter at least ${MIN_CIN_PREFIX} characters to search by CIN or LLPIN prefix.`,
    });
  } else {
    // Check for mixed queries containing an identifier token alongside name tokens.
    const parts = sanitized.split(/\s+/).filter(Boolean);
    if (parts.length > 1) {
      let idPartIndex = -1;
      let idPartAnalysis: ReturnType<typeof analyzeIdentifier> | null = null;

      for (let i = 0; i < parts.length; i += 1) {
        const analysis = analyzeIdentifier(parts[i]);
        if (
          analysis.isExactCin ||
          analysis.isExactLlpin ||
          analysis.isCinPrefix ||
          analysis.isLlpinPrefix
        ) {
          idPartIndex = i;
          idPartAnalysis = analysis;
          break;
        }
      }

      if (idPartAnalysis !== null && idPartIndex >= 0) {
        normalizedCin = idPartAnalysis.canonical;
        isExactCinShape =
          idPartAnalysis.isExactCin || idPartAnalysis.isExactLlpin;
        isCinPrefixShape =
          idPartAnalysis.isCinPrefix || idPartAnalysis.isLlpinPrefix;
        entityKindHint = idPartAnalysis.entityKindHint;
        const remainingParts = parts.filter((_, idx) => idx !== idPartIndex);
        nameInput = remainingParts.join(" ");
        mode = remainingParts.length > 0 ? "mixed" : "identifier";
      }
    }
  }

  const normalized =
    nameInput.length > 0 ? normalizeName(nameInput) : normalizeName("");

  const hasInvalidChars =
    removedControlChars ||
    (mode !== "identifier" && normalized.hasInvalidCharacters);

  if (hasInvalidChars) {
    warnings.push({
      code: "invalid_characters_removed",
      message: "Unsupported symbols were ignored while parsing the query.",
    });
  }

  const rawTokens = normalized.tokens;
  const wasTokenCapped = rawTokens.length > MAX_QUERY_TOKENS;
  const tokens = wasTokenCapped
    ? rawTokens.slice(0, MAX_QUERY_TOKENS)
    : rawTokens;

  if (wasTokenCapped) {
    warnings.push({
      code: "tokens_capped",
      message: `Query exceeded ${MAX_QUERY_TOKENS} tokens; only the first ${MAX_QUERY_TOKENS} tokens were used.`,
    });
  }

  if (
    mode === "name" &&
    tokens.length === 0 &&
    !normalizedCin &&
    !wholeId.isShortPrefix
  ) {
    mode = "empty";
  }

  if (mode === "name" && normalized.isSuffixOnly) {
    warnings.push({
      code: "suffix_only_query",
      message:
        "Query contains only a legal suffix (e.g., Pvt Ltd). Add a company name word for meaningful results.",
    });
  }

  const normalizedName = tokens.join(" ");
  const collapsedName = tokens.join("");
  const expandedTokens = expandTokens(tokens);
  const trigrams = buildTrigrams(collapsedName);
  const detectedStateCodes =
    mode === "identifier"
      ? []
      : detectStateCodes(nameInput, normalized.allTokens);

  return {
    raw,
    sanitized,
    mode,
    truncated,
    wasTokenCapped,
    normalizedCin,
    isExactCinShape,
    isCinPrefixShape,
    entityKindHint,
    normalizedName,
    collapsedName,
    tokens,
    expandedTokens,
    strippedSuffixes: normalized.strippedSuffixes,
    detectedStateCodes,
    trigrams,
    warnings,
  };
}
