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
      className={`inline-flex max-w-full flex-wrap items-center gap-2 rounded-lg border border-[rgba(17,24,39,0.08)] bg-[#f4f5f7] px-2 py-1 ${className}`}
    >
      <span className="font-mono text-xs font-medium text-[#647084]">
        {label}
      </span>
      <code className="break-all font-mono text-[13px] font-medium tabular-nums text-[#111827] sm:break-normal">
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
        className={`inline-flex h-7 shrink-0 cursor-pointer items-center gap-1 rounded px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1b365d] ${
          isCopied
            ? "bg-emerald-50 text-emerald-800 ring-1 ring-inset ring-emerald-200"
            : "bg-white text-[#4b5565] ring-1 ring-inset ring-[rgba(17,24,39,0.12)] hover:bg-[#eceff2] hover:text-[#111827]"
        }`}
      >
        {isCopied ? (
          <>
            <Check size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy size={14} strokeWidth={1.5} aria-hidden="true" />
            <span>Copy</span>
          </>
        )}
      </button>
    </div>
  );
}
