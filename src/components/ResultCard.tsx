import { GitCompareArrows } from "lucide-react";
import { RANKING_TIER_META } from "../config/ranking";
import type { RankingTier, SearchResult } from "../contracts/search";
import { CopyIdentifier } from "./CopyIdentifier";
import { HighlightedText } from "./HighlightedText";
import { StatusBadge } from "./StatusBadge";

export interface ResultCardProps {
  result: SearchResult;
  copiedValue: string | null;
  onCopy: (value: string, label: string) => void;
}

const ONE_CRORE = 10_000_000;
const ONE_LAKH = 100_000;

function formatIndianCapitalShort(amountInr: number): string {
  if (!Number.isFinite(amountInr) || amountInr < 0) return "—";
  if (amountInr >= ONE_CRORE) {
    return `₹${(amountInr / ONE_CRORE).toFixed(2)} Cr`;
  }
  if (amountInr >= ONE_LAKH) {
    return `₹${(amountInr / ONE_LAKH).toFixed(2)} L`;
  }
  return `₹${Math.round(amountInr).toLocaleString("en-IN")}`;
}

function formatIndianCapitalFull(amountInr: number): string {
  if (!Number.isFinite(amountInr) || amountInr < 0) return "Unavailable";
  return `₹${Math.round(amountInr).toLocaleString("en-IN")}`;
}

function getTierBadgeClasses(tier: RankingTier): string {
  if (tier === 1 || tier === 2 || tier === 3) {
    return "border-blue-200 bg-blue-50 text-blue-900";
  }
  if (tier === 4) {
    return "border-amber-200 bg-amber-50 text-amber-900";
  }
  return "border-slate-200 bg-slate-100 text-slate-700";
}

export function ResultCard({ result, copiedValue, onCopy }: ResultCardProps) {
  const {
    company,
    tier,
    explanation,
    highlightSpans,
    formerHighlightSpans,
    matchedFormerIndex,
    nearTwinCount,
  } = result;

  const isNearTwin = nearTwinCount >= 2;
  const tierMeta = RANKING_TIER_META[tier];
  const shortCapital = formatIndianCapitalShort(company.paidUpCapitalInr);
  const fullCapital = formatIndianCapitalFull(company.paidUpCapitalInr);
  const showListingStatus =
    company.listingStatus !== "Unknown" &&
    company.listingStatus !== company.companyType;

  return (
    <article
      data-testid="result-card"
      data-cin={company.cin}
      data-tier={tier}
      className={`min-w-0 rounded-xl border bg-white p-4 transition-colors hover:border-slate-300 sm:p-5 ${
        isNearTwin
          ? "border-slate-200 border-l-[3px] border-l-[#1E3A5F]"
          : "border-slate-200"
      }`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <h2 className="min-w-0 break-words text-[16px] font-semibold leading-snug text-slate-950 sm:text-[17px]">
          <HighlightedText text={company.name} spans={highlightSpans} />
        </h2>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <StatusBadge status={company.status} />
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <CopyIdentifier
          value={company.cin}
          entityKind={company.entityKind}
          isCopied={copiedValue === company.cin}
          onCopy={onCopy}
        />

        {isNearTwin && (
          <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-900">
            <GitCompareArrows
              size={12}
              strokeWidth={2}
              className="shrink-0 text-amber-700"
              aria-hidden="true"
            />
            <span>Similar name — verify CIN, state &amp; date</span>
          </span>
        )}
      </div>

      {company.formerNames.length > 0 && (
        <p className="mt-2.5 break-words text-[13px] leading-relaxed text-slate-700">
          <span className="font-medium text-slate-500">Formerly: </span>
          {company.formerNames.map((formerName, index) => (
            <span key={`${formerName}-${index}`}>
              {index > 0 && <span className="text-slate-400">; </span>}
              {matchedFormerIndex === index ? (
                <HighlightedText
                  text={formerName}
                  spans={formerHighlightSpans}
                />
              ) : (
                <span>{formerName}</span>
              )}
            </span>
          ))}
        </p>
      )}

      <div className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
        <span
          className={`inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 text-[11px] font-semibold tracking-tight ${getTierBadgeClasses(tier)}`}
        >
          {tierMeta.shortLabel}
        </span>
        <span className="min-w-0 break-words text-slate-600">
          {explanation}
        </span>
      </div>

      <dl className="mt-3.5 grid grid-cols-2 gap-x-4 gap-y-2.5 border-t border-slate-100 pt-3.5 sm:grid-cols-4">
        <div className="min-w-0">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            State
          </dt>
          <dd className="mt-0.5 break-words text-[13px] font-medium text-slate-900">
            {company.state}
            {company.stateCode && (
              <span className="ml-1 font-mono text-[11px] font-normal text-slate-500">
                ({company.stateCode})
              </span>
            )}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Incorporated
          </dt>
          <dd className="mt-0.5 font-mono text-[13px] font-medium tabular-nums text-slate-900">
            {company.incorporated || "—"}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Entity Type
          </dt>
          <dd className="mt-0.5 break-words text-[13px] font-medium text-slate-900">
            {company.companyType}
            {showListingStatus && (
              <span className="ml-1 text-xs font-normal text-slate-500">
                · {company.listingStatus}
              </span>
            )}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            Paid-up Capital
          </dt>
          <dd
            className="mt-0.5 text-[13px] font-medium tabular-nums text-slate-900"
            title={fullCapital}
          >
            {shortCapital}
            <span className="sr-only"> ({fullCapital})</span>
          </dd>
        </div>
      </dl>

      {(company.nicCode || company.rocCode || company.registrationNumber) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] text-slate-500 tabular-nums">
          {company.nicCode && (
            <span>
              CIN Activity Code{" "}
              <span className="font-mono text-slate-700">{company.nicCode}</span>
            </span>
          )}
          {company.rocCode && (
            <span>
              ROC{" "}
              <span className="font-mono text-slate-700">{company.rocCode}</span>
            </span>
          )}
          {company.registrationNumber && (
            <span>
              Reg.{" "}
              <span className="font-mono text-slate-700">
                {company.registrationNumber}
              </span>
            </span>
          )}
        </div>
      )}
    </article>
  );
}
