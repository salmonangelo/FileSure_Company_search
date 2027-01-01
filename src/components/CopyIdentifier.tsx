import { Check, Copy } from "lucide-react";
import type { EntityKind } from "../contracts/search";

export interface CopyIdentifierProps {
  value: string;
  entityKind: EntityKind;
  isCopied: boolean;
  onCopy: (value: string, label: string) => void;
  className?: string;
}

export function CopyIdentifier({
  value,
  entityKind,
  isCopied,
  onCopy,
  className = "",
}: CopyIdentifierProps) {
  const label = entityKind === "llp" ? "LLPIN" : "CIN";

  return (
    <div
      className={`inline-flex max-w-full flex-wrap items-center gap-1.5 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 ${className}`}
    >
      <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
        {label}
      </span>
      <code className="font-mono text-[12.5px] font-medium tabular-nums tracking-[0.01em] text-slate-900 break-all sm:break-normal">
        {value}
      </code>
      <button
        type="button"
        onClick={() => onCopy(value, label)}
        aria-label={
          isCopied
            ? `${label} ${value} copied`
            : `Copy ${label} ${value}`
        }
        className={`inline-flex min-h-[26px] shrink-0 cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue-700 ${
          isCopied
            ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200"
            : "bg-white text-slate-700 ring-1 ring-inset ring-slate-200 hover:bg-slate-100 hover:text-slate-900"
        }`}
      >
        {isCopied ? (
          <>
            <Check size={12} strokeWidth={2.25} aria-hidden="true" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy size={12} strokeWidth={2} aria-hidden="true" />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  );
}
