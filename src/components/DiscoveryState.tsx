import { ArrowUpRight, Hash, History, SpellCheck } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { DISCOVERY_EXAMPLES } from "../config/ranking";
import type { DiscoveryExample } from "../config/ranking";

export interface DiscoveryStateProps {
  onSelectExample: (query: string) => void;
}

const EXAMPLE_ICON: Readonly<Record<DiscoveryExample["kind"], LucideIcon>> = {
  cin: Hash,
  former_name: History,
  typo: SpellCheck,
};

const EXAMPLE_LABEL: Readonly<Record<DiscoveryExample["kind"], string>> = {
  cin: "Exact CIN",
  former_name: "Former name",
  typo: "Typo rescue",
};

export function DiscoveryState({ onSelectExample }: DiscoveryStateProps) {
  return (
    <section
      aria-label="Search examples"
      className="animate-fade-rise mx-auto flex w-full max-w-2xl flex-col items-center px-1 py-12 text-center sm:py-16"
    >
      <h1 className="text-2xl font-medium leading-tight text-[#111827] sm:text-3xl">
        Resolve any Indian company or LLP
      </h1>
      <p className="mt-3 max-w-lg text-sm leading-5 text-[#4b5565]">
        Search 600 fictional MCA records by legal name, former name, CIN, or
        LLPIN with exact match reasons
      </p>

      <div className="mt-8 grid w-full grid-cols-1 gap-3 sm:grid-cols-3">
        {DISCOVERY_EXAMPLES.map((example) => {
          const Icon = EXAMPLE_ICON[example.kind];
          const isIdentifier = example.kind === "cin";

          return (
            <button
              key={example.query}
              type="button"
              onClick={() => onSelectExample(example.query)}
              className="group flex min-w-0 cursor-pointer flex-col items-start justify-between rounded-xl border border-[rgba(17,24,39,0.08)] bg-white p-4 text-left shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition-colors hover:border-[#1b365d]/40 hover:bg-[#eef2f7]/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b365d]"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-medium text-[#647084] transition-colors group-hover:text-[#1b365d]">
                  <Icon size={16} strokeWidth={1.5} aria-hidden="true" />
                  <span>{EXAMPLE_LABEL[example.kind]}</span>
                </span>
                <ArrowUpRight
                  size={16}
                  strokeWidth={1.5}
                  className="shrink-0 text-[#647084] transition-colors group-hover:text-[#1b365d]"
                  aria-hidden="true"
                />
              </div>
              <span
                className={`mt-3 w-full truncate text-sm font-medium text-[#111827] ${
                  isIdentifier ? "font-mono text-xs tabular-nums" : ""
                }`}
                title={example.query}
              >
                {example.query}
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
