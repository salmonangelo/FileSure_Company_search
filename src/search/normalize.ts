import {
  ABBREVIATION_GROUPS,
  COUNTRY_PAREN_MARKERS,
  LEGAL_SUFFIXES,
  TRANSLITERATION_GROUPS,
  TRIGRAM_SIZE,
} from "../config/ranking";
import type { IndexedNameEntry, TokenSpan } from "../contracts/search";

export interface NormalizedNameResult extends IndexedNameEntry {
  allTokens: string[];
  allTokenSpans: TokenSpan[];
  strippedSuffixes: string[];
  strippedCountryMarkers: string[];
  isSuffixOnly: boolean;
  hasInvalidCharacters: boolean;
  identityClusterKey: string;
}

const COUNTRY_MARKER_SET: ReadonlySet<string> = new Set(COUNTRY_PAREN_MARKERS);

const LEGAL_SUFFIX_TOKEN_LISTS: readonly {
  readonly phrase: string;
  readonly tokens: readonly string[];
}[] = [...LEGAL_SUFFIXES]
  .map((phrase) => ({
    phrase,
    tokens: phrase.split(/\s+/).filter(Boolean),
  }))
  .sort((a, b) => {
    if (b.tokens.length !== a.tokens.length) {
      return b.tokens.length - a.tokens.length;
    }
    return b.phrase.length - a.phrase.length;
  });

const VARIANT_GROUP_MAP: ReadonlyMap<string, readonly string[]> = (() => {
  const map = new Map<string, Set<string>>();
  for (const group of [...TRANSLITERATION_GROUPS, ...ABBREVIATION_GROUPS]) {
    for (const term of group) {
      let set = map.get(term);
      if (!set) {
        set = new Set<string>();
        map.set(term, set);
      }
      for (const member of group) {
        set.add(member);
      }
    }
  }
  const frozen = new Map<string, readonly string[]>();
  for (const [key, values] of map.entries()) {
    frozen.set(key, [...values].sort());
  }
  return frozen;
})();

const TRANSLITERATION_SET_MAP: ReadonlyMap<string, ReadonlySet<string>> = (() => {
  const map = new Map<string, Set<string>>();
  for (const group of TRANSLITERATION_GROUPS) {
    for (const term of group) {
      let set = map.get(term);
      if (!set) {
        set = new Set<string>();
        map.set(term, set);
      }
      for (const member of group) {
        set.add(member);
      }
    }
  }
  return map;
})();

const COMBINING_MARK_RE = /\p{M}+/gu;
const COMBINING_ONLY_RE = /^\p{M}+$/u;
const PUNCTUATION_SEPARATOR_SET: ReadonlySet<string> = new Set([
  ".",
  ",",
  "'",
  '"',
  "-",
  "_",
  "/",
  "(",
  ")",
]);
const ASCII_ALNUM_RE = /^[a-z0-9]$/;

interface MaskRange {
  start: number;
  end: number;
  rawText: string;
}

function foldSegmentText(text: string): string {
  return text
    .normalize("NFKC")
    .normalize("NFD")
    .replace(COMBINING_MARK_RE, "")
    .toLowerCase();
}

function isWhitespaceChar(ch: string): boolean {
  return /\s/.test(ch);
}

/**
 * Finds parenthesized ranges whose inner text matches COUNTRY_PAREN_MARKERS
 * (e.g., "(India)" or "(I)"). Bare "India" is never matched or stripped.
 */
function findCountryParenRanges(raw: string): MaskRange[] {
  const ranges: MaskRange[] = [];
  let i = 0;
  while (i < raw.length) {
    if (raw[i] === "(") {
      const closeIdx = raw.indexOf(")", i + 1);
      if (closeIdx !== -1) {
        const innerRaw = raw.slice(i + 1, closeIdx);
        const innerClean = foldSegmentText(innerRaw)
          .replace(/[.,'"\-_/()]/g, " ")
          .replace(/\s+/g, " ")
          .trim();
        if (COUNTRY_MARKER_SET.has(innerClean)) {
          ranges.push({
            start: i,
            end: closeIdx + 1,
            rawText: raw.slice(i, closeIdx + 1),
          });
          i = closeIdx + 1;
          continue;
        }
      }
    }
    i += 1;
  }
  return ranges;
}

function isMasked(index: number, ranges: readonly MaskRange[]): boolean {
  for (const range of ranges) {
    if (index >= range.start && index < range.end) {
      return true;
    }
  }
  return false;
}

interface TokenizeRawOutput {
  spans: TokenSpan[];
  hasInvalidCharacters: boolean;
}

/**
 * Walks the unmodified raw string code-point-by-code-point, performing NFKC,
 * diacritic stripping, lowercasing, punctuation folding, and '&' -> 'and'
 * expansion while preserving exact UTF-16 [start, end] offsets into raw.
 */
function tokenizeRawWithSpans(
  raw: string,
  maskRanges: readonly MaskRange[]
): TokenizeRawOutput {
  const spans: TokenSpan[] = [];
  let hasInvalidCharacters = false;

  let currentToken = "";
  let currentStart = -1;
  let currentEnd = -1;

  const flush = (): void => {
    if (currentToken.length > 0 && currentStart >= 0 && currentEnd >= currentStart) {
      spans.push({ token: currentToken, start: currentStart, end: currentEnd });
      currentToken = "";
      currentStart = -1;
      currentEnd = -1;
    }
  };

  let i = 0;
  while (i < raw.length) {
    const codePoint = raw.codePointAt(i);
    const step = codePoint !== undefined && codePoint > 0xffff ? 2 : 1;
    const origStart = i;
    const origEnd = i + step;
    i = origEnd;

    if (isMasked(origStart, maskRanges)) {
      flush();
      continue;
    }

    const rawChar = raw.slice(origStart, origEnd);

    if (COMBINING_ONLY_RE.test(rawChar)) {
      if (currentToken.length > 0) {
        currentEnd = origEnd;
      }
      continue;
    }

    const folded = foldSegmentText(rawChar);
    if (folded.length === 0) {
      continue;
    }

    for (let j = 0; j < folded.length; j += 1) {
      const ch = folded[j];

      if (ch === "&") {
        flush();
        spans.push({ token: "and", start: origStart, end: origEnd });
        continue;
      }

      if (isWhitespaceChar(ch) || PUNCTUATION_SEPARATOR_SET.has(ch)) {
        flush();
        continue;
      }

      if (ASCII_ALNUM_RE.test(ch)) {
        if (currentToken.length === 0) {
          currentStart = origStart;
        }
        currentToken += ch;
        currentEnd = origEnd;
        continue;
      }

      hasInvalidCharacters = true;
      flush();
    }
  }

  flush();
  return { spans, hasInvalidCharacters };
}

function endsWithTokens(
  tokens: readonly string[],
  suffixTokens: readonly string[]
): boolean {
  if (suffixTokens.length > tokens.length) {
    return false;
  }
  const offset = tokens.length - suffixTokens.length;
  for (let i = 0; i < suffixTokens.length; i += 1) {
    if (tokens[offset + i] !== suffixTokens[i]) {
      return false;
    }
  }
  return true;
}

function matchesSuffixPhraseExact(tokens: readonly string[]): boolean {
  let remaining = tokens.length;
  while (remaining > 0) {
    let matched = false;
    for (const suffix of LEGAL_SUFFIX_TOKEN_LISTS) {
      const len = suffix.tokens.length;
      if (len <= remaining) {
        const offset = remaining - len;
        let eq = true;
        for (let i = 0; i < len; i += 1) {
          if (tokens[offset + i] !== suffix.tokens[i]) {
            eq = false;
            break;
          }
        }
        if (eq) {
          remaining -= len;
          matched = true;
          break;
        }
      }
    }
    if (!matched) {
      return false;
    }
  }
  return tokens.length > 0;
}

/**
 * Strips trailing corporate legal suffixes longest-first.
 * Guards against empty collapse by preserving at least 1 core token.
 */
function stripTrailingLegalSuffixes(spans: readonly TokenSpan[]): {
  coreSpans: TokenSpan[];
  strippedSuffixes: string[];
  isSuffixOnly: boolean;
} {
  const allTokens = spans.map((s) => s.token);
  if (allTokens.length === 0) {
    return { coreSpans: [], strippedSuffixes: [], isSuffixOnly: false };
  }

  if (matchesSuffixPhraseExact(allTokens)) {
    return {
      coreSpans: [...spans],
      strippedSuffixes: [],
      isSuffixOnly: true,
    };
  }

  let endIdx = spans.length;
  const strippedSuffixes: string[] = [];

  while (endIdx > 1) {
    const activeTokens = allTokens.slice(0, endIdx);
    let matched = false;
    for (const suffix of LEGAL_SUFFIX_TOKEN_LISTS) {
      if (
        suffix.tokens.length < endIdx &&
        endsWithTokens(activeTokens, suffix.tokens)
      ) {
        strippedSuffixes.push(suffix.phrase);
        endIdx -= suffix.tokens.length;
        matched = true;
        break;
      }
    }
    if (!matched) {
      break;
    }
  }

  return {
    coreSpans: spans.slice(0, endIdx),
    strippedSuffixes,
    isSuffixOnly: false,
  };
}

/**
 * Produces a deterministic consonant/deduplicated skeleton for a single token.
 * Digits are preserved unchanged; consecutive duplicate characters collapse;
 * internal vowels after index 0 are dropped.
 */
export function buildSkeletonToken(token: string): string {
  if (token.length === 0) return "";
  if (/^\d+$/.test(token)) return token;

  let collapsed = "";
  for (let i = 0; i < token.length; i += 1) {
    const ch = token[i];
    if (i === 0 || ch !== token[i - 1]) {
      collapsed += ch;
    }
  }

  if (collapsed.length <= 2) {
    return collapsed;
  }

  const first = collapsed[0];
  const rest = collapsed.slice(1).replace(/[aeiou]/g, "");
  return first + rest;
}

/**
 * Generates deterministic sorted unique trigrams of length TRIGRAM_SIZE.
 * For non-empty strings shorter than TRIGRAM_SIZE, returns [value].
 */
export function buildTrigrams(value: string): string[] {
  if (value.length === 0) {
    return [];
  }
  if (value.length < TRIGRAM_SIZE) {
    return [value];
  }
  const set = new Set<string>();
  for (let i = 0; i <= value.length - TRIGRAM_SIZE; i += 1) {
    set.add(value.slice(i, i + TRIGRAM_SIZE));
  }
  return [...set].sort();
}

/**
 * Normalizes a raw company name or query string while tracking exact UTF-16
 * character spans on the unmodified input string.
 */
export function normalizeName(raw: string): NormalizedNameResult {
  const candidateRanges = findCountryParenRanges(raw);
  const tokenizedWithMask = tokenizeRawWithSpans(raw, candidateRanges);

  let effectiveSpans = tokenizedWithMask.spans;
  let strippedCountryMarkers = candidateRanges.map((r) => r.rawText);
  let hasInvalidCharacters = tokenizedWithMask.hasInvalidCharacters;

  // Guard: if stripping parenthesized country markers would erase every token,
  // re-tokenize without masking so the input does not silently collapse to empty.
  if (effectiveSpans.length === 0 && candidateRanges.length > 0) {
    const unmasked = tokenizeRawWithSpans(raw, []);
    effectiveSpans = unmasked.spans;
    strippedCountryMarkers = [];
    hasInvalidCharacters = unmasked.hasInvalidCharacters;
  }

  const { coreSpans, strippedSuffixes, isSuffixOnly } =
    stripTrailingLegalSuffixes(effectiveSpans);

  const tokens = coreSpans.map((s) => s.token);
  const normalized = tokens.join(" ");
  const collapsed = tokens.join("");
  const skeletonTokens = tokens.map(buildSkeletonToken);
  const trigrams = buildTrigrams(collapsed);

  return {
    raw,
    normalized,
    collapsed,
    tokens,
    tokenSpans: coreSpans,
    skeletonTokens,
    trigrams,
    allTokens: effectiveSpans.map((s) => s.token),
    allTokenSpans: effectiveSpans,
    strippedSuffixes,
    strippedCountryMarkers,
    isSuffixOnly,
    hasInvalidCharacters,
    identityClusterKey: normalized,
  };
}

/**
 * Builds the frozen IndexedNameEntry shape used in CorpusFile records.
 */
export function createIndexedNameEntry(raw: string): IndexedNameEntry {
  const result = normalizeName(raw);
  return {
    raw: result.raw,
    normalized: result.normalized,
    collapsed: result.collapsed,
    tokens: result.tokens,
    tokenSpans: result.tokenSpans,
    skeletonTokens: result.skeletonTokens,
    trigrams: result.trigrams,
  };
}

/**
 * Computes the canonical identity cluster key for deduplication / near-twin
 * grouping (core normalized name without legal suffixes or "(India)"/"(I)").
 */
export function computeIdentityClusterKey(raw: string): string {
  return normalizeName(raw).identityClusterKey;
}

/**
 * Returns the literal token followed by any sorted transliteration or
 * abbreviation variants. Literal token is always index 0.
 */
export function expandTokenVariants(token: string): string[] {
  const group = VARIANT_GROUP_MAP.get(token);
  if (!group) {
    return [token];
  }
  return [token, ...group.filter((member) => member !== token)];
}

/**
 * Returns strictly non-literal synonym/transliteration variants for a token.
 */
export function getTokenSynonyms(token: string): string[] {
  const group = VARIANT_GROUP_MAP.get(token);
  if (!group) {
    return [];
  }
  return group.filter((member) => member !== token);
}

export function expandTokens(tokens: readonly string[]): string[][] {
  return tokens.map(expandTokenVariants);
}

export function areVariantTokens(a: string, b: string): boolean {
  if (a === b) return false;
  const group = VARIANT_GROUP_MAP.get(a);
  return group !== undefined && group.includes(b);
}

export function areTransliterationTokens(a: string, b: string): boolean {
  if (a === b) return false;
  const set = TRANSLITERATION_SET_MAP.get(a);
  return set !== undefined && set.has(b);
}
