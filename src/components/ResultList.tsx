import type { SearchResult } from "../contracts/search";
import { ResultCard } from "./ResultCard";

export interface ResultListProps {
  results: readonly SearchResult[];
  totalCount: number;
  copiedValue: string | null;
  onCopy: (value: string, label: string) => void;
}

export function ResultList({
  results,
  totalCount,
  copiedValue,
  onCopy,
}: ResultListProps) {
  return (
    <div>
      <ol aria-label="Search results" className="animate-fade-rise space-y-3">
        {results.map((result) => (
          <li key={result.company.cin} className="min-w-0">
            <ResultCard
              result={result}
              copiedValue={copiedValue}
              onCopy={onCopy}
            />
          </li>
        ))}
      </ol>

      {totalCount > results.length && (
        <p className="mt-4 text-center text-xs tabular-nums text-[#647084]">
          Showing top {results.length.toLocaleString("en-IN")} of{" "}
          {totalCount.toLocaleString("en-IN")} matches. Refine your query or
          apply filters to narrow further.
        </p>
      )}
    </div>
  );
}
