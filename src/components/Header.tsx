import { Building2 } from "lucide-react";

export interface HeaderProps {
  corpusCount?: number;
  onReset: () => void;
}

export function Header({ corpusCount, onReset }: HeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onReset}
          className="group flex min-w-0 cursor-pointer items-center gap-2.5 rounded-md py-1 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          aria-label="FileSure Corporate Search — return to discovery view"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1E3A5F] text-white transition-colors group-hover:bg-[#172f4e]">
            <Building2 size={17} strokeWidth={2} aria-hidden="true" />
          </span>
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="text-[15px] font-semibold tracking-tight text-slate-950">
              FileSure
            </span>
            <span
              className="hidden h-3.5 w-px bg-slate-300 sm:inline-block"
              aria-hidden="true"
            />
            <span className="hidden truncate text-[13px] font-medium text-slate-600 sm:inline">
              Corporate Identity Search
            </span>
          </span>
        </button>

        {typeof corpusCount === "number" && corpusCount > 0 && (
          <div className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
            <span
              className="h-1.5 w-1.5 rounded-full bg-emerald-600"
              aria-hidden="true"
            />
            <span className="tabular-nums">
              {corpusCount.toLocaleString("en-IN")}
            </span>
            <span className="hidden sm:inline">entities indexed</span>
            <span className="sm:hidden">entities</span>
          </div>
        )}
      </div>
    </header>
  );
}
