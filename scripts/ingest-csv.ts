import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  CorpusValidationError,
  buildCorpusFromCsv,
  type CorpusValidationStats,
} from "./normalize-corpus";

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = resolve(SCRIPT_DIR, "..");
const DEFAULT_INPUT_PATH = resolve(REPO_ROOT, "companies.csv");
const DEFAULT_OUTPUT_PATH = resolve(
  REPO_ROOT,
  "src/generated/companies.corpus.json"
);

interface CliOptions {
  inputPath: string;
  outputPath: string;
  generatedAt?: string;
}

function parseCliArgs(argv: readonly string[]): CliOptions {
  let inputPath = DEFAULT_INPUT_PATH;
  let outputPath = DEFAULT_OUTPUT_PATH;
  let generatedAt: string | undefined;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--input" && i + 1 < argv.length) {
      inputPath = resolve(argv[i + 1]);
      i += 1;
    } else if (arg === "--output" && i + 1 < argv.length) {
      outputPath = resolve(argv[i + 1]);
      i += 1;
    } else if (arg === "--generated-at" && i + 1 < argv.length) {
      generatedAt = argv[i + 1];
      i += 1;
    } else {
      throw new Error(`Unknown or incomplete CLI argument: ${arg}`);
    }
  }

  if (generatedAt === undefined && process.env.SOURCE_DATE_EPOCH) {
    const epochSeconds = Number(process.env.SOURCE_DATE_EPOCH);
    if (Number.isFinite(epochSeconds) && epochSeconds >= 0) {
      generatedAt = new Date(epochSeconds * 1000).toISOString();
    }
  }

  return { inputPath, outputPath, generatedAt };
}

function formatCounts(counts: Record<string, number>): string {
  return Object.entries(counts)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, count]) => `${key}=${count}`)
    .join(", ");
}

function printSummary(
  stats: CorpusValidationStats,
  warningCount: number,
  sourceChecksum: string,
  outputBytes: number,
  outputPath: string
): void {
  process.stdout.write(
    [
      `Corpus built: ${outputPath}`,
      `Records: ${stats.rowCount} (CIN: ${stats.cinCount}, LLPIN: ${stats.llpinCount}, former names: ${stats.formerNameCount})`,
      `Statuses: ${formatCounts(stats.statusCounts)}`,
      `States: ${formatCounts(stats.stateCounts)}`,
      `Types: ${formatCounts(stats.companyTypeCounts)}`,
      `Warnings: ${warningCount}`,
      `SHA-256: ${sourceChecksum.slice(0, 12)}`,
      `Output size: ${outputBytes} bytes`,
      "",
    ].join("\n")
  );
}

function main(): void {
  try {
    const options = parseCliArgs(process.argv.slice(2));
    const rawCsv = readFileSync(options.inputPath, "utf8");
    const result = buildCorpusFromCsv(rawCsv, {
      generatedAt: options.generatedAt,
    });
    const serialized = JSON.stringify(result.corpus);
    const outputBytes = Buffer.byteLength(serialized, "utf8");

    mkdirSync(dirname(options.outputPath), { recursive: true });
    writeFileSync(options.outputPath, serialized, "utf8");

    for (const warning of result.warnings) {
      process.stderr.write(`WARN: ${warning}\n`);
    }

    printSummary(
      result.stats,
      result.warnings.length,
      result.corpus.sourceChecksum,
      outputBytes,
      options.outputPath
    );
  } catch (error) {
    if (error instanceof CorpusValidationError) {
      process.stderr.write(`Corpus validation failed (${error.issues.length} issue(s)):\n`);
      for (const issue of error.issues) {
        process.stderr.write(`  - ${issue}\n`);
      }
    } else if (error instanceof Error) {
      process.stderr.write(`Corpus ingest error: ${error.message}\n`);
    } else {
      process.stderr.write(`Corpus ingest error: ${String(error)}\n`);
    }
    process.exitCode = 1;
  }
}

main();
