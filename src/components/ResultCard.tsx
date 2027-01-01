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
    return "border-[#1b365d]/20 bg-[#eef2f7] text-[#1b365d]";
  }
  if (tier === 4) {
    return "border-amber-200/80 bg-amber-50/70 text-amber-900";
  }
  return "border-[rgba(17,24,39,0.08)] bg-[#f4f5f7] text-[#4b5565]";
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
      className={`min-w-0 rounded-xl border bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition-colors hover:border-[rgba(17,24,39,0.16)] ${
        isNearTwin
          ? "border-[rgba(17,24,39,0.08)] border-l-2 border-l-[#1b365d]"
          : "border-[rgba(17,24,39,0.08)]"
      }`}
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
        <h2 className="min-w-0 break-words text-base font-medium leading-6 text-[#111827] sm:text-lg">
          <HighlightedText text={company.name} spans={highlightSpans} />
        </h2>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <StatusBadge status={company.status} />
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <CopyIdentifier
          value={company.cin}
          entityKind={company.entityKind}
          isCopied={copiedValue === company.cin}
          onCopy={onCopy}
        />

        {isNearTwin && (
          <span className="inline-flex items-center gap-2 rounded-md border border-[rgba(17,24,39,0.08)] bg-[#f4f5f7] px-2 py-1 text-xs font-normal text-[#4b5565]">
            <GitCompareArrows
              size={14}
              strokeWidth={1.5}
              className="shrink-0 text-[#647084]"
              aria-hidden="true"
            />
            <span>Similar name · compare CIN, date, and capital</span>
          </span>
        )}
      </div>

      {company.formerNames.length > 0 && (
        <p className="mt-3 break-words text-sm leading-5 text-[#4b5565]">
          <span className="text-[#647084]">Formerly: </span>
          {company.formerNames.map((formerName, index) => (
            <span key={`${formerName}-${index}`}>
              {index > 0 && <span className="text-[#647084]">; </span>}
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

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
        <span
          className={`inline-flex shrink-0 items-center rounded-md border px-2 py-0.5 text-xs font-medium ${getTierBadgeClasses(tier)}`}
        >
          {tierMeta.shortLabel}
        </span>
        <span className="min-w-0 break-words text-[#4b5565]">
          {explanation}
        </span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-[rgba(17,24,39,0.08)] pt-4 sm:grid-cols-4">
        <div className="min-w-0">
          <dt className="text-xs font-normal text-[#647084]">State</dt>
          <dd className="mt-1 break-words text-sm font-medium text-[#111827]">
            {company.state}
            {company.stateCode && (
              <span className="ml-1 font-mono text-xs font-normal text-[#647084]">
                ({company.stateCode})
              </span>
            )}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-xs font-normal text-[#647084]">Incorporated</dt>
          <dd className="mt-1 font-mono text-sm font-medium tabular-nums text-[#111827]">
            {company.incorporated || "—"}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-xs font-normal text-[#647084]">Entity type</dt>
          <dd className="mt-1 break-words text-sm font-medium text-[#111827]">
            {company.companyType}
            {showListingStatus && (
              <span className="block text-xs font-normal text-[#647084] sm:ml-1 sm:inline">
                <span className="hidden sm:inline" aria-hidden="true">
                  ·{" "}
                </span>
                {company.listingStatus}
              </span>
            )}
          </dd>
        </div>

        <div className="min-w-0">
          <dt className="text-xs font-normal text-[#647084]">
            Paid-up capital
          </dt>
          <dd
            className="mt-1 text-sm font-medium tabular-nums text-[#111827]"
            title={fullCapital}
          >
            {shortCapital}
            <span className="sr-only"> ({fullCapital})</span>
          </dd>
        </div>
      </dl>

      {(company.nicCode || company.rocCode || company.registrationNumber) && (
        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-[#647084]">
          {company.nicCode && (
            <span>
              CIN activity code{" "}
              <span className="font-mono text-[#4b5565]">{company.nicCode}</span>
            </span>
          )}
          {company.rocCode && (
            <span>
              ROC{" "}
              <span className="font-mono text-[#4b5565]">{company.rocCode}</span>
            </span>
          )}
          {company.registrationNumber && (
            <span>
              Reg.{" "}
              <span className="font-mono text-[#4b5565]">
                {company.registrationNumber}
              </span>
            </span>
          )}
        </div>
      )}
    </article>
  );
}
