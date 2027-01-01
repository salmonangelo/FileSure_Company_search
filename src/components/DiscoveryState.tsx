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

export function DiscoveryState({ onSelectExample }: DiscoveryStateProps) {
  return (
    <section
      aria-label="Search examples"
      className="mx-auto flex w-full max-w-2xl flex-col items-center px-1 py-10 text-center sm:py-16"
    >
      <h1 className="text-xl font-semibold tracking-tight text-slate-950 sm:text-2xl">
        Corporate identity resolution
      </h1>
      <p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600">
        Look up Indian companies by legal name, former name, CIN, or LLPIN with
        deterministic ranking and match provenance.
      </p>

      <div className="mt-7 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-3">
        {DISCOVERY_EXAMPLES.map((example) => {
          const Icon = EXAMPLE_ICON[example.kind];
          const isIdentifier = example.kind === "cin";

          return (
            <button
              key={example.query}
              type="button"
              onClick={() => onSelectExample(example.query)}
              className="group flex min-w-0 cursor-pointer flex-col items-start justify-between rounded-xl border border-slate-200 bg-white px-3.5 py-3 text-left transition-colors hover:border-blue-600/50 hover:bg-blue-50/30 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 group-hover:text-blue-800">
                  <Icon size={13} strokeWidth={2} aria-hidden="true" />
                  <span>{example.label}</span>
                </span>
                <ArrowUpRight
                  size={14}
                  strokeWidth={2}
                  className="shrink-0 text-slate-400 transition-colors group-hover:text-blue-700"
                  aria-hidden="true"
                />
              </div>
              <span
                className={`mt-2 w-full truncate text-[13px] font-medium text-slate-900 ${
                  isIdentifier ? "font-mono tabular-nums text-[12px]" : ""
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
