import { Building2 } from "lucide-react";

export interface HeaderProps {
  corpusCount?: number;
  onReset: () => void;
}

export function Header({ corpusCount, onReset }: HeaderProps) {
  return (
    <header className="border-b border-[rgba(17,24,39,0.08)] bg-white">
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onReset}
          className="group flex min-w-0 cursor-pointer items-center gap-2 rounded-lg py-1 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b365d]"
          aria-label="FileSure Corporate Search — return to discovery view"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#1b365d] text-white transition-colors group-hover:bg-[#142847]">
            <Building2 size={16} strokeWidth={1.5} aria-hidden="true" />
          </span>
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="text-base font-semibold leading-none text-[#111827]">
              FileSure
            </span>
            <span
              className="hidden h-3 w-px bg-[rgba(17,24,39,0.14)] sm:inline-block"
              aria-hidden="true"
            />
            <span className="hidden truncate text-sm font-normal text-[#4b5565] sm:inline">
              Corporate identity search
            </span>
          </span>
        </button>

        {typeof corpusCount === "number" && corpusCount > 0 && (
          <p className="shrink-0 font-mono text-xs tabular-nums text-[#647084]">
            {corpusCount.toLocaleString("en-IN")}{" "}
            <span className="hidden sm:inline">records indexed</span>
            <span className="sm:hidden">records</span>
          </p>
        )}
      </div>
    </header>
  );
}
