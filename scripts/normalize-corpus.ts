import { createHash } from "node:crypto";
import {
  INDIAN_STATE_CODES,
  MIN_CIN_PREFIX,
  STATUS_ORDER,
} from "../src/config/ranking";
import type {
  CompanyRecord,
  CompanyStatus,
  CompanyType,
  CorpusFile,
  EntityKind,
  FacetDefinitions,
  FacetOption,
  ListingStatus,
} from "../src/contracts/search";
import { parseIdentifier } from "../src/search/identifiers";
import {
  computeIdentityClusterKey,
  createIndexedNameEntry,
} from "../src/search/normalize";

export const REQUIRED_HEADERS: readonly string[] = [
  "company_number",
  "name",
  "old_name",
  "state",
  "incorporated",
  "status",
  "paid_up_capital_inr",
] as const;

export const DEFAULT_GENERATED_AT = "2026-01-01T00:00:00.000Z";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const POSITIVE_INT_RE = /^[0-9]+$/;
const VALID_STATUSES: ReadonlySet<string> = new Set(Object.keys(STATUS_ORDER));

const STATE_NAME_TO_CODE: ReadonlyMap<string, string> = (() => {
  const map = new Map<string, string>();
  const codes = Object.keys(INDIAN_STATE_CODES).sort(compareAscii);
  for (const code of codes) {
    const stateName = INDIAN_STATE_CODES[code].toLowerCase();
    if (!map.has(stateName)) {
      map.set(stateName, code);
    }
  }
  return map;
})();

export interface ParsedCsvRow {
  lineNumber: number;
  fields: string[];
}

export interface BuildCorpusOptions {
  generatedAt?: string;
}

export interface CorpusValidationStats {
  rowCount: number;
  cinCount: number;
  llpinCount: number;
  formerNameCount: number;
  statusCounts: Record<string, number>;
  stateCounts: Record<string, number>;
  companyTypeCounts: Record<string, number>;
}

export interface BuildCorpusResult {
  corpus: CorpusFile;
  warnings: string[];
  stats: CorpusValidationStats;
}

export class CorpusValidationError extends Error {
  readonly issues: readonly string[];

  constructor(issues: readonly string[]) {
    super(
      issues.length === 1
        ? issues[0]
        : `CSV validation failed with ${issues.length} issue(s):\n${issues
            .map((issue) => `- ${issue}`)
            .join("\n")}`
    );
    this.name = "CorpusValidationError";
    this.issues = [...issues];
  }
}

function compareAscii(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function stripUtf8Bom(rawCsv: string): string {
  return rawCsv.startsWith("\uFEFF") ? rawCsv.slice(1) : rawCsv;
}

export function computeSha256(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

export function isValidIsoDate(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) {
    return false;
  }
  const year = Number.parseInt(match[1], 10);
  const month = Number.parseInt(match[2], 10);
  const day = Number.parseInt(match[3], 10);

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const timestamp = Date.UTC(year, month - 1, day);
  const date = new Date(timestamp);
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

/**
 * RFC-4180 CSV parser supporting quoted fields, escaped double quotes (""),
 * embedded newlines, CRLF/LF/CR endings, UTF-8 BOM stripping, and trailing
 * blank line removal while preserving 1-indexed source line numbers.
 */
export function parseCsv(rawCsv: string): ParsedCsvRow[] {
  const input = stripUtf8Bom(rawCsv);
  const rows: ParsedCsvRow[] = [];

  let fields: string[] = [];
  let field = "";
  let inQuotes = false;
  let fieldStartedQuoted = false;
  let line = 1;
  let rowStartLine = 1;

  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
          if (
            next !== undefined &&
            next !== "," &&
            next !== "\r" &&
            next !== "\n"
          ) {
            throw new CorpusValidationError([
              `Line ${line}: unexpected character "${next}" after closing quote.`,
            ]);
          }
        }
      } else if (ch === "\r") {
        if (next === "\n") {
          field += "\r\n";
          i += 1;
        } else {
          field += "\r";
        }
        line += 1;
      } else if (ch === "\n") {
        field += "\n";
        line += 1;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      if (field.length === 0 && !fieldStartedQuoted) {
        inQuotes = true;
        fieldStartedQuoted = true;
      } else {
        throw new CorpusValidationError([
          `Line ${line}: unexpected quote inside unquoted field.`,
        ]);
      }
    } else if (ch === ",") {
      fields.push(field);
      field = "";
      fieldStartedQuoted = false;
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && next === "\n") {
        i += 1;
      }
      fields.push(field);
      rows.push({ lineNumber: rowStartLine, fields });
      fields = [];
      field = "";
      fieldStartedQuoted = false;
      line += 1;
      rowStartLine = line;
    } else {
      field += ch;
    }
  }

  if (inQuotes) {
    throw new CorpusValidationError([
      `Line ${rowStartLine}: unclosed quoted field.`,
    ]);
  }

  if (field.length > 0 || fields.length > 0 || fieldStartedQuoted) {
    fields.push(field);
    rows.push({ lineNumber: rowStartLine, fields });
  }

  while (rows.length > 0) {
    const last = rows[rows.length - 1];
    if (last.fields.length === 1 && last.fields[0].trim() === "") {
      rows.pop();
    } else {
      break;
    }
  }

  return rows;
}

function validateHeaders(headerRow: ParsedCsvRow): string[] {
  const actual = headerRow.fields;
  const mismatch =
    actual.length !== REQUIRED_HEADERS.length ||
    REQUIRED_HEADERS.some((expected, idx) => actual[idx] !== expected);

  if (!mismatch) {
    return [];
  }

  return [
    `Line ${headerRow.lineNumber}: invalid CSV headers. Expected [${REQUIRED_HEADERS.join(", ")}], received [${actual.join(", ")}].`,
  ];
}

function addPosting(
  indexMap: Map<string, Set<number>>,
  key: string,
  recordId: number
): void {
  if (key.length === 0) {
    return;
  }
  let bucket = indexMap.get(key);
  if (!bucket) {
    bucket = new Set<number>();
    indexMap.set(key, bucket);
  }
  bucket.add(recordId);
}

function finalizeIndex(
  indexMap: Map<string, Set<number>>
): Record<string, number[]> {
  const sortedKeys = [...indexMap.keys()].sort(compareAscii);
  const result: Record<string, number[]> = {};
  for (const key of sortedKeys) {
    const ids = [...(indexMap.get(key) as Set<number>)].sort((a, b) => a - b);
    Object.defineProperty(result, key, {
      value: ids,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return result;
}

function incrementCount(map: Map<string, number>, key: string): void {
  map.set(key, (map.get(key) ?? 0) + 1);
}

function toSortedPlainCounts(map: Map<string, number>): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of [...map.keys()].sort(compareAscii)) {
    result[key] = map.get(key) as number;
  }
  return result;
}

function toFacetOptions<T extends string>(
  counts: Map<T, number>,
  compareFn: (a: T, b: T) => number
): FacetOption<T>[] {
  return [...counts.keys()].sort(compareFn).map((value) => ({
    value,
    label: value,
    count: counts.get(value) as number,
  }));
}

interface PendingRecord {
  normalizedCin: string;
  record: Omit<CompanyRecord, "id">;
}

function buildFacets(records: readonly CompanyRecord[]): {
  facets: FacetDefinitions;
  statusCounts: Record<string, number>;
  stateCounts: Record<string, number>;
  companyTypeCounts: Record<string, number>;
} {
  const statusMap = new Map<CompanyStatus, number>();
  const stateMap = new Map<string, number>();
  const companyTypeMap = new Map<CompanyType, number>();
  const listingStatusMap = new Map<ListingStatus, number>();
  const entityKindMap = new Map<EntityKind, number>();

  let minYear = Number.POSITIVE_INFINITY;
  let maxYear = Number.NEGATIVE_INFINITY;

  for (const record of records) {
    const { status, state, companyType, listingStatus, entityKind, incorporatedYear } =
      record.display;
    incrementCount(statusMap, status);
    incrementCount(stateMap, state);
    incrementCount(companyTypeMap, companyType);
    incrementCount(listingStatusMap, listingStatus);
    incrementCount(entityKindMap, entityKind);

    if (incorporatedYear < minYear) minYear = incorporatedYear;
    if (incorporatedYear > maxYear) maxYear = incorporatedYear;
  }

  const facets: FacetDefinitions = {
    statuses: toFacetOptions(
      statusMap,
      (a, b) => STATUS_ORDER[a] - STATUS_ORDER[b]
    ),
    states: toFacetOptions(stateMap, compareAscii),
    companyTypes: toFacetOptions(companyTypeMap, compareAscii),
    listingStatuses: toFacetOptions(listingStatusMap, compareAscii),
    entityKinds: toFacetOptions(entityKindMap, compareAscii),
    incorporationYearRange: {
      min: minYear,
      max: maxYear,
    },
  };

  return {
    facets,
    statusCounts: toSortedPlainCounts(statusMap),
    stateCounts: toSortedPlainCounts(stateMap),
    companyTypeCounts: toSortedPlainCounts(companyTypeMap),
  };
}

/**
 * Parses, strictly validates, normalizes, and indexes a company registry CSV
 * into a deterministic CorpusFile payload.
 */
export function buildCorpusFromCsv(
  rawCsv: string,
  options: BuildCorpusOptions = {}
): BuildCorpusResult {
  const sourceChecksum = computeSha256(rawCsv);
  const rows = parseCsv(rawCsv);

  if (rows.length === 0) {
    throw new CorpusValidationError([
      "CSV input is empty: missing required header row.",
    ]);
  }

  const headerIssues = validateHeaders(rows[0]);
  if (headerIssues.length > 0) {
    throw new CorpusValidationError(headerIssues);
  }

  const dataRows = rows.slice(1);
  if (dataRows.length === 0) {
    throw new CorpusValidationError([
      "CSV input contains a header row but no data rows.",
    ]);
  }

  const issues: string[] = [];
  const warnings: string[] = [];
  const pendingRecords: PendingRecord[] = [];
  const linesByCanonicalId = new Map<string, number[]>();

  let cinCount = 0;
  let llpinCount = 0;
  let formerNameCount = 0;

  for (const row of dataRows) {
    const { lineNumber, fields } = row;

    if (fields.length !== REQUIRED_HEADERS.length) {
      issues.push(
        `Line ${lineNumber}: expected ${REQUIRED_HEADERS.length} columns, found ${fields.length}.`
      );
      continue;
    }

    const companyNumber = fields[0].trim();
    const name = fields[1].trim();
    const oldName = fields[2].trim();
    const state = fields[3].trim();
    const incorporated = fields[4].trim();
    const status = fields[5].trim();
    const capitalRaw = fields[6].trim();

    let rowValid = true;

    if (!companyNumber) {
      issues.push(`Line ${lineNumber}: missing required field "company_number".`);
      rowValid = false;
    }
    if (!name) {
      issues.push(`Line ${lineNumber}: missing required field "name".`);
      rowValid = false;
    }
    if (!state) {
      issues.push(`Line ${lineNumber}: missing required field "state".`);
      rowValid = false;
    }
    if (!incorporated) {
      issues.push(`Line ${lineNumber}: missing required field "incorporated".`);
      rowValid = false;
    }
    if (!status) {
      issues.push(`Line ${lineNumber}: missing required field "status".`);
      rowValid = false;
    }
    if (!capitalRaw) {
      issues.push(
        `Line ${lineNumber}: missing required field "paid_up_capital_inr".`
      );
      rowValid = false;
    }

    const parsedId = companyNumber ? parseIdentifier(companyNumber) : null;
    if (companyNumber && !parsedId) {
      issues.push(
        `Line ${lineNumber}: invalid CIN/LLPIN "${companyNumber}".`
      );
      rowValid = false;
    }

    if (parsedId) {
      const seenLines = linesByCanonicalId.get(parsedId.canonical);
      if (seenLines) {
        seenLines.push(lineNumber);
      } else {
        linesByCanonicalId.set(parsedId.canonical, [lineNumber]);
      }
    }

    const dateValid = incorporated ? isValidIsoDate(incorporated) : false;
    if (incorporated && !dateValid) {
      issues.push(
        `Line ${lineNumber}: invalid ISO incorporation date "${incorporated}".`
      );
      rowValid = false;
    }

    if (status && !VALID_STATUSES.has(status)) {
      issues.push(
        `Line ${lineNumber}: invalid status "${status}". Expected one of: ${Object.keys(STATUS_ORDER).join(", ")}.`
      );
      rowValid = false;
    }

    const capitalInt =
      capitalRaw && POSITIVE_INT_RE.test(capitalRaw)
        ? Number.parseInt(capitalRaw, 10)
        : Number.NaN;
    if (capitalRaw && (!Number.isSafeInteger(capitalInt) || capitalInt <= 0)) {
      issues.push(
        `Line ${lineNumber}: paid_up_capital_inr "${capitalRaw}" must be a positive integer.`
      );
      rowValid = false;
    }

    if (parsedId && parsedId.kind === "cin" && state) {
      if (parsedId.stateName === null) {
        issues.push(
          `Line ${lineNumber}: unknown CIN state code "${parsedId.stateCode}" in "${companyNumber}".`
        );
        rowValid = false;
      } else if (parsedId.stateName !== state) {
        issues.push(
          `Line ${lineNumber}: CIN state code "${parsedId.stateCode}" (${parsedId.stateName}) does not match state "${state}".`
        );
        rowValid = false;
      }
    }

    if (!rowValid || !parsedId) {
      continue;
    }

    const incorporatedYear = Number.parseInt(incorporated.slice(0, 4), 10);
    if (
      parsedId.kind === "cin" &&
      parsedId.incorporatedYear !== incorporatedYear
    ) {
      warnings.push(
        `Line ${lineNumber}: CIN year (${parsedId.incorporatedYear}) differs from incorporated date (${incorporated}).`
      );
    }

    if (parsedId.kind === "cin") {
      cinCount += 1;
    } else {
      llpinCount += 1;
    }

    const formerNames = oldName ? [oldName] : [];
    if (formerNames.length > 0) {
      formerNameCount += 1;
    }

    const stateCode =
      parsedId.kind === "cin"
        ? parsedId.stateCode
        : (STATE_NAME_TO_CODE.get(state.toLowerCase()) ?? "");
    const rocCode = parsedId.kind === "cin" ? parsedId.stateCode : "";
    const nicCode = parsedId.kind === "cin" ? parsedId.nicCode : "";
    const registrationNumber =
      parsedId.kind === "cin" ? parsedId.registrationNumber : "";

    pendingRecords.push({
      normalizedCin: parsedId.canonical,
      record: {
        display: {
          cin: parsedId.display,
          entityKind: parsedId.entityKind,
          name,
          formerNames,
          state,
          stateCode,
          incorporated,
          incorporatedYear,
          status: status as CompanyStatus,
          paidUpCapitalInr: capitalInt,
          companyType: parsedId.companyType,
          listingStatus: parsedId.listingStatus,
          nicCode,
          rocCode,
          registrationNumber,
        },
        normalizedCin: parsedId.canonical,
        currentName: createIndexedNameEntry(name),
        formerNamesIndexed: formerNames.map(createIndexedNameEntry),
        identityClusterKey: computeIdentityClusterKey(name),
      },
    });
  }

  for (const [canonicalId, lines] of [...linesByCanonicalId.entries()].sort(
    ([a], [b]) => compareAscii(a, b)
  )) {
    if (lines.length > 1) {
      issues.push(
        `Duplicate company identifier "${canonicalId}" on lines ${lines.join(", ")}.`
      );
    }
  }

  if (issues.length > 0) {
    throw new CorpusValidationError(issues);
  }

  pendingRecords.sort((a, b) => compareAscii(a.normalizedCin, b.normalizedCin));

  const trigramMap = new Map<string, Set<number>>();
  const cinPrefixMap = new Map<string, Set<number>>();
  const exactNameMap = new Map<string, Set<number>>();
  const exactFormerNameMap = new Map<string, Set<number>>();

  const records: CompanyRecord[] = pendingRecords.map((pending, id) => {
    const record: CompanyRecord = { id, ...pending.record };

    for (const trigram of record.currentName.trigrams) {
      addPosting(trigramMap, trigram, id);
    }
    for (const former of record.formerNamesIndexed) {
      for (const trigram of former.trigrams) {
        addPosting(trigramMap, trigram, id);
      }
      addPosting(exactFormerNameMap, former.normalized, id);
    }

    addPosting(exactNameMap, record.currentName.normalized, id);

    for (
      let len = MIN_CIN_PREFIX;
      len <= record.normalizedCin.length;
      len += 1
    ) {
      addPosting(cinPrefixMap, record.normalizedCin.slice(0, len), id);
    }

    return record;
  });

  const { facets, statusCounts, stateCounts, companyTypeCounts } =
    buildFacets(records);

  const corpus: CorpusFile = {
    schemaVersion: "1.0.0",
    generatedAt: options.generatedAt ?? DEFAULT_GENERATED_AT,
    sourceChecksum,
    recordCount: records.length,
    facets,
    records,
    trigramIndex: finalizeIndex(trigramMap),
    cinPrefixIndex: finalizeIndex(cinPrefixMap),
    exactNameIndex: finalizeIndex(exactNameMap),
    exactFormerNameIndex: finalizeIndex(exactFormerNameMap),
  };

  return {
    corpus,
    warnings,
    stats: {
      rowCount: records.length,
      cinCount,
      llpinCount,
      formerNameCount,
      statusCounts,
      stateCounts,
      companyTypeCounts,
    },
  };
}
