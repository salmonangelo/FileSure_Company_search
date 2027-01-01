import { useEffect, useRef, type RefObject } from "react";
import { RotateCcw, SlidersHorizontal, X } from "lucide-react";
import type {
  CompanyStatus,
  CompanyType,
  FacetCounts,
  FacetDefinitions,
  SearchFilters,
} from "../contracts/search";
import { FilterFacetGroups, countActiveFilters } from "./FilterRail";

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(",");

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
  ).filter((element) => {
    if (element.tabIndex < 0) return false;
    if (element.getAttribute("aria-hidden") === "true") return false;
    return true;
  });
}

export interface FilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  facetDefinitions: FacetDefinitions;
  facetCounts: FacetCounts;
  filters: SearchFilters;
  totalCount: number;
  onToggleStatus: (status: CompanyStatus) => void;
  onToggleState: (state: string) => void;
  onToggleCompanyType?: (companyType: CompanyType) => void;
  onClearAll: () => void;
  isSearching?: boolean;
  triggerRef?: RefObject<HTMLElement | null>;
}

export function FilterDrawer({
  isOpen,
  onClose,
  facetDefinitions,
  facetCounts,
  filters,
  totalCount,
  onToggleStatus,
  onToggleState,
  onToggleCompanyType,
  onClearAll,
  isSearching = false,
  triggerRef,
}: FilterDrawerProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previousActiveRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const triggerRefHolder = useRef(triggerRef);

  useEffect(() => {
    onCloseRef.current = onClose;
    triggerRefHolder.current = triggerRef;
  }, [onClose, triggerRef]);

  useEffect(() => {
    if (!isOpen) return;

    const triggerEl = triggerRefHolder.current?.current;
    if (triggerEl instanceof HTMLElement) {
      previousActiveRef.current = triggerEl;
    } else if (document.activeElement instanceof HTMLElement) {
      previousActiveRef.current = document.activeElement;
    } else {
      previousActiveRef.current = null;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    if (closeButtonRef.current) {
      closeButtonRef.current.focus();
    } else if (dialogRef.current) {
      const focusables = getFocusableElements(dialogRef.current);
      focusables[0]?.focus();
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (event.key !== "Tab" || !dialogRef.current) return;

      const focusables = getFocusableElements(dialogRef.current);
      if (focusables.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (event.shiftKey) {
        if (
          active === first ||
          !(active instanceof Node) ||
          !dialogRef.current.contains(active)
        ) {
          event.preventDefault();
          last.focus();
        }
      } else if (
        active === last ||
        !(active instanceof Node) ||
        !dialogRef.current.contains(active)
      ) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", handleKeyDown, true);

    return () => {
      document.removeEventListener("keydown", handleKeyDown, true);
      document.body.style.overflow = previousOverflow;

      const restoreTarget = previousActiveRef.current;
      previousActiveRef.current = null;
      if (restoreTarget && restoreTarget.isConnected) {
        restoreTarget.focus();
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const activeCount = countActiveFilters(filters);
  const formattedCount = totalCount.toLocaleString("en-IN");
  const primaryLabel = isSearching
    ? "Updating results"
    : `Show ${formattedCount} ${totalCount === 1 ? "result" : "results"}`;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#111827]/40"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Filter companies"
        aria-busy={isSearching || undefined}
        className="relative flex max-h-[85dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-b-0 border-[rgba(17,24,39,0.08)] bg-white shadow-[0_8px_24px_rgba(17,24,39,0.12)]"
      >
        <div className="flex shrink-0 justify-center pt-2" aria-hidden="true">
          <div className="h-1 w-10 rounded-full bg-[rgba(17,24,39,0.16)]" />
        </div>

        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-[rgba(17,24,39,0.08)] px-4 py-3 sm:px-5">
          <div className="flex min-w-0 items-center gap-2">
            <SlidersHorizontal
              size={16}
              strokeWidth={1.5}
              className="shrink-0 text-[#4b5565]"
              aria-hidden="true"
            />
            <h2 className="truncate text-base font-medium text-[#111827]">
              Filters
            </h2>
            {activeCount > 0 && (
              <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded bg-[#1b365d] px-1 font-mono text-xs font-medium tabular-nums text-white">
                {activeCount}
                <span className="sr-only">
                  {" "}
                  active {activeCount === 1 ? "filter" : "filters"}
                </span>
              </span>
            )}
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg text-[#4b5565] transition-colors hover:bg-[#eceff2] hover:text-[#111827] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b365d] focus-visible:ring-offset-1"
          >
            <X size={16} strokeWidth={1.5} aria-hidden="true" />
          </button>
        </div>

        <div className="min-w-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
          <FilterFacetGroups
            facetDefinitions={facetDefinitions}
            facetCounts={facetCounts}
            filters={filters}
            onToggleStatus={onToggleStatus}
            onToggleState={onToggleState}
            onToggleCompanyType={onToggleCompanyType}
            idPrefix="drawer"
            touchComfortable
          />
        </div>

        <div className="flex shrink-0 items-center gap-3 border-t border-[rgba(17,24,39,0.08)] bg-white px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
          <button
            type="button"
            onClick={onClearAll}
            disabled={activeCount === 0}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg border border-[rgba(17,24,39,0.14)] bg-white px-4 text-sm font-medium text-[#111827] transition-colors hover:bg-[#eceff2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b365d] focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-white"
          >
            <RotateCcw size={16} strokeWidth={1.5} aria-hidden="true" />
            Reset
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-11 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-lg bg-[#1b365d] px-4 text-sm font-medium tabular-nums text-white transition-colors hover:bg-[#142847] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1b365d] focus-visible:ring-offset-2"
          >
            <span className="truncate">{primaryLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
