import { TRIGRAM_MIN_OVERLAP } from "../config/ranking";
import type {
  CompanyRecord,
  CorpusFile,
  ParsedQuery,
} from "../contracts/search";
import { boundedDamerauLevenshtein } from "./distance";
import { buildSkeletonToken } from "./normalize";

interface AuxIndexes {
  tokenIndex: Map<string, number[]>;
  tokenFrequency: Map<string, number>;
  skeletonIndex: Map<string, number[]>;
  collapsedCurrentIndex: Map<string, number[]>;
  collapsedFormerIndex: Map<string, number[]>;
  vocabulary: string[];
  vocabularyByLength: Map<number, string[]>;
}

export interface SearchIndex {
  readonly corpus: CorpusFile;
  readonly recordsById: ReadonlyMap<number, CompanyRecord>;
  readonly recordsByCin: ReadonlyMap<string, CompanyRecord>;
  readonly exactNameIndex: Readonly<Record<string, readonly number[]>>;
  readonly exactFormerNameIndex: Readonly<Record<string, readonly number[]>>;
  readonly cinPrefixIndex: Readonly<Record<string, readonly number[]>>;
  readonly trigramIndex: Readonly<Record<string, readonly number[]>>;
  aux: AuxIndexes | null;
}

function appendUniqueSortedId(
  map: Map<string, Set<number>>,
  key: string,
  id: number
): void {
  if (key.length === 0) {
    return;
  }
  let set = map.get(key);
  if (!set) {
    set = new Set<number>();
    map.set(key, set);
  }
  set.add(id);
}

function freezeIdMap(source: Map<string, Set<number>>): Map<string, number[]> {
  const result = new Map<string, number[]>();
  for (const [key, set] of source.entries()) {
    result.set(key, [...set].sort((a, b) => a - b));
  }
  return result;
}

function buildAuxIndexes(records: readonly CompanyRecord[]): AuxIndexes {
  const tokenSets = new Map<string, Set<number>>();
  const skeletonSets = new Map<string, Set<number>>();
  const collapsedCurrentSets = new Map<string, Set<number>>();
  const collapsedFormerSets = new Map<string, Set<number>>();

  for (const record of records) {
    const id = record.id;

    appendUniqueSortedId(
      collapsedCurrentSets,
      record.currentName.collapsed,
      id
    );
    for (const token of record.currentName.tokens) {
      appendUniqueSortedId(tokenSets, token, id);
    }
    for (const skel of record.currentName.skeletonTokens) {
      appendUniqueSortedId(skeletonSets, skel, id);
    }

    for (const former of record.formerNamesIndexed) {
      appendUniqueSortedId(collapsedFormerSets, former.collapsed, id);
      for (const token of former.tokens) {
        appendUniqueSortedId(tokenSets, token, id);
      }
      for (const skel of former.skeletonTokens) {
        appendUniqueSortedId(skeletonSets, skel, id);
      }
    }
  }

  const tokenIndex = freezeIdMap(tokenSets);
  const tokenFrequency = new Map<string, number>();
  const vocabulary: string[] = [];
  const vocabularyByLength = new Map<number, string[]>();

  for (const [token, ids] of tokenIndex.entries()) {
    tokenFrequency.set(token, ids.length);
    vocabulary.push(token);
  }
  vocabulary.sort();

  for (const token of vocabulary) {
    const len = token.length;
    let bucket = vocabularyByLength.get(len);
    if (!bucket) {
      bucket = [];
      vocabularyByLength.set(len, bucket);
    }
    bucket.push(token);
  }

  return {
    tokenIndex,
    tokenFrequency,
    skeletonIndex: freezeIdMap(skeletonSets),
    collapsedCurrentIndex: freezeIdMap(collapsedCurrentSets),
    collapsedFormerIndex: freezeIdMap(collapsedFormerSets),
    vocabulary,
    vocabularyByLength,
  };
}

function ensureAuxIndexes(index: SearchIndex): AuxIndexes {
  if (index.aux === null) {
    index.aux = buildAuxIndexes(index.corpus.records);
  }
  return index.aux;
}

/**
 * Wraps a CorpusFile with O(1) ID/CIN lookup maps. Auxiliary token, skeleton,
 * collapsed-name, and vocabulary indexes are constructed lazily on first query.
 */
export function buildSearchIndex(corpus: CorpusFile): SearchIndex {
  const recordsById = new Map<number, CompanyRecord>();
  const recordsByCin = new Map<string, CompanyRecord>();

  for (const record of corpus.records) {
    recordsById.set(record.id, record);
    recordsByCin.set(record.normalizedCin, record);
  }

  return {
    corpus,
    recordsById,
    recordsByCin,
    exactNameIndex: corpus.exactNameIndex,
    exactFormerNameIndex: corpus.exactFormerNameIndex,
    cinPrefixIndex: corpus.cinPrefixIndex,
    trigramIndex: corpus.trigramIndex,
    aux: null,
  };
}

/**
 * Binary-searches the sorted vocabulary for all tokens starting with prefix.
 */
export function findPrefixTokens(
  index: SearchIndex,
  prefix: string,
  limit = 200
): string[] {
  if (prefix.length === 0) {
    return [];
  }
  const { vocabulary } = ensureAuxIndexes(index);

  let lo = 0;
  let hi = vocabulary.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (vocabulary[mid] < prefix) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }

  const matches: string[] = [];
  for (let i = lo; i < vocabulary.length && matches.length < limit; i += 1) {
    const token = vocabulary[i];
    if (!token.startsWith(prefix)) {
      break;
    }
    matches.push(token);
  }
  return matches;
}

export function getTokenFrequency(index: SearchIndex, token: string): number {
  const aux = ensureAuxIndexes(index);
  return aux.tokenFrequency.get(token) ?? 0;
}

export function hasExactToken(index: SearchIndex, token: string): boolean {
  const aux = ensureAuxIndexes(index);
  return aux.tokenIndex.has(token);
}

export interface FuzzyTokenMatch {
  token: string;
  distance: number;
  frequency: number;
}

/**
 * Finds corpus vocabulary tokens within bounded Damerau-Levenshtein distance
 * of the target token, sorted by lowest distance then highest frequency then ASCII.
 */
export function findFuzzyTokens(
  index: SearchIndex,
  token: string,
  maxDistance: number,
  limit = 8
): FuzzyTokenMatch[] {
  if (token.length === 0 || maxDistance <= 0) {
    return [];
  }
  const aux = ensureAuxIndexes(index);
  const matches: FuzzyTokenMatch[] = [];

  const minLen = Math.max(1, token.length - maxDistance);
  const maxLen = token.length + maxDistance;

  for (let len = minLen; len <= maxLen; len += 1) {
    const bucket = aux.vocabularyByLength.get(len);
    if (!bucket) {
      continue;
    }
    for (const candidate of bucket) {
      if (candidate === token) {
        continue;
      }
      const dist = boundedDamerauLevenshtein(token, candidate, maxDistance);
      if (dist !== null && dist > 0) {
        matches.push({
          token: candidate,
          distance: dist,
          frequency: aux.tokenFrequency.get(candidate) ?? 0,
        });
      }
    }
  }

  matches.sort((a, b) => {
    if (a.distance !== b.distance) return a.distance - b.distance;
    if (b.frequency !== a.frequency) return b.frequency - a.frequency;
    if (a.token < b.token) return -1;
    if (a.token > b.token) return 1;
    return 0;
  });

  return matches.slice(0, limit);
}

function addIds(target: Set<number>, ids?: readonly number[]): void {
  if (!ids) {
    return;
  }
  for (const id of ids) {
    target.add(id);
  }
}

/**
 * Gathers deduplicated candidate records (ordered by record ID) across CIN,
 * exact-name, collapsed-name, token, variant/synonym, prefix, skeleton, and
 * trigram indexes.
 */
export function gatherCandidates(
  index: SearchIndex,
  parsedQuery: ParsedQuery
): CompanyRecord[] {
  if (parsedQuery.mode === "empty") {
    return [];
  }

  const candidateIds = new Set<number>();

  if (parsedQuery.normalizedCin.length > 0) {
    const exactRecord = index.recordsByCin.get(parsedQuery.normalizedCin);
    if (exactRecord) {
      candidateIds.add(exactRecord.id);
    }
    if (parsedQuery.isCinPrefixShape) {
      addIds(candidateIds, index.cinPrefixIndex[parsedQuery.normalizedCin]);
    }
  }

  if (parsedQuery.mode !== "identifier" && parsedQuery.tokens.length > 0) {
    const aux = ensureAuxIndexes(index);

    // Tier 3 / 4 exact & collapsed name candidates
    if (parsedQuery.normalizedName.length > 0) {
      addIds(candidateIds, index.exactNameIndex[parsedQuery.normalizedName]);
      addIds(
        candidateIds,
        index.exactFormerNameIndex[parsedQuery.normalizedName]
      );
    }
    if (parsedQuery.collapsedName.length > 0) {
      addIds(
        candidateIds,
        aux.collapsedCurrentIndex.get(parsedQuery.collapsedName)
      );
      addIds(
        candidateIds,
        aux.collapsedFormerIndex.get(parsedQuery.collapsedName)
      );
    }

    // Exact token, transliteration/abbreviation variants, prefix & skeleton hits
    // Deduplicate query tokens so repeated tokens (e.g. pasted spam) do each lookup once.
    const seenTokens = new Set<string>();
    for (let i = 0; i < parsedQuery.tokens.length; i += 1) {
      const token = parsedQuery.tokens[i];
      if (seenTokens.has(token)) {
        continue;
      }
      seenTokens.add(token);
      addIds(candidateIds, aux.tokenIndex.get(token));

      const variants = parsedQuery.expandedTokens[i];
      if (variants) {
        for (const variant of variants) {
          addIds(candidateIds, aux.tokenIndex.get(variant));
        }
      }

      const prefixTokens = findPrefixTokens(index, token, 500);
      for (const pTok of prefixTokens) {
        addIds(candidateIds, aux.tokenIndex.get(pTok));
      }

      if (token.length >= 4) {
        const skel = buildSkeletonToken(token);
        addIds(candidateIds, aux.skeletonIndex.get(skel));
      }
    }

    // Trigram overlap candidates for typo rescue
    if (parsedQuery.trigrams.length > 0) {
      const overlapCounts = new Map<number, number>();
      for (const trigram of parsedQuery.trigrams) {
        const ids = index.trigramIndex[trigram];
        if (!ids) {
          continue;
        }
        for (const id of ids) {
          overlapCounts.set(id, (overlapCounts.get(id) ?? 0) + 1);
        }
      }
      for (const [id, count] of overlapCounts.entries()) {
        if (count >= TRIGRAM_MIN_OVERLAP) {
          candidateIds.add(id);
        }
      }
    }
  }

  const sortedIds = [...candidateIds].sort((a, b) => a - b);
  const records: CompanyRecord[] = [];
  for (const id of sortedIds) {
    const record = index.recordsById.get(id);
    if (record) {
      records.push(record);
    }
  }
  return records;
}
