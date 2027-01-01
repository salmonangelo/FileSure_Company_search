import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { ActiveFilterPills } from "./components/ActiveFilterPills";
import { DiscoveryState } from "./components/DiscoveryState";
import { FilterDrawer } from "./components/FilterDrawer";
import { FilterRail } from "./components/FilterRail";
import { Header } from "./components/Header";
import { ResultList } from "./components/ResultList";
import { SearchBar } from "./components/SearchBar";
import { ZeroResultState } from "./components/ZeroResultState";
import { useClipboard } from "./hooks/useClipboard";
import { useCompanySearch } from "./hooks/useCompanySearch";

export default function App() {
  const {
    query,
    setQuery,
    submitSearch,
    filters,
    toggleState,
    toggleStatus,
    toggleCompanyType,
    toggleListingStatus,
    toggleEntityKind,
    clearYearRange,
    clearFilters,
    clearAll,
    resetAndSearch,
    response,
    corpusCount,
    activeFilterCount,
    isSearching,
  } = useCompanySearch();

  const { copiedValue, announcement, copy } = useClipboard();
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [searchBarHeight, setSearchBarHeight] = useState(100);

  const filterButtonRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const searchBarContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const node = searchBarContainerRef.current;
    if (!node) return;

    const updateHeight = () => {
      const nextHeight = Math.ceil(node.getBoundingClientRect().height);
      if (nextHeight > 0) {
        setSearchBarHeight(nextHeight);
      }
    };

    updateHeight();

    if (typeof ResizeObserver === "undefined") {
      return;
    }

    const observer = new ResizeObserver(updateHeight);
    observer.observe(node);
    return () => {
      observer.disconnect();
    };
  }, []);

  const handleOpenFilters = useCallback(() => {
    setIsFilterDrawerOpen(true);
  }, []);

  const handleCloseFilters = useCallback(() => {
    setIsFilterDrawerOpen(false);
  }, []);

  const handleClearQuery = useCallback(() => {
    setQuery("");
  }, [setQuery]);

  const handleSelectExample = useCallback(
    (exampleQuery: string) => {
      resetAndSearch(exampleQuery);
    },
    [resetAndSearch]
  );

  const handleSelectSuggestion = useCallback(
    (suggestedQuery: string) => {
      resetAndSearch(suggestedQuery);
      searchInputRef.current?.focus();
    },
    [resetAndSearch]
  );

  const handleResetHome = useCallback(() => {
    clearAll();
    searchInputRef.current?.focus();
  }, [clearAll]);

  const trimmedQuery = query.trim();
  const hasQuery = trimmedQuery.length > 0;
  const hasFacetDefinitions =
    response !== null &&
    (response.facetDefinitions.statuses.length > 0 ||
      response.facetDefinitions.states.length > 0);

  const isErrorState = response?.recovery.kind === "error";
  const hasResults = response !== null && response.results.length > 0;
  const showDiscovery =
    !isErrorState &&
    ((!hasQuery && activeFilterCount === 0) ||
      (!hasQuery &&
        response !== null &&
        response.recovery.kind === "empty_query" &&
        !hasResults &&
        activeFilterCount === 0));
  const showResults = !isErrorState && !showDiscovery && hasResults;
  const showZeroResults =
    isErrorState ||
    (!showDiscovery &&
      response !== null &&
      !hasResults &&
      (hasQuery || activeFilterCount > 0));

  const showMetaBar = response !== null && (showResults || showZeroResults);

  const displayCount = response?.totalCount ?? 0;
  const resultLabel = displayCount === 1 ? "result" : "results";
  const showTruncatedEcho =
    response !== null &&
    response.query.trim().length > 0 &&
    response.query.trim().length <= 80;

  const layoutVars = {
    "--search-bar-h": `${searchBarHeight}px`,
  } as CSSProperties;

  return (
    <div
      style={layoutVars}
      className="min-h-screen bg-[#f4f5f7] text-[#111827]"
    >
      <a
        href="#main-results"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#1b365d] focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-white"
      >
        Skip to search results
      </a>

      <div aria-live="polite" aria-atomic="true" className="sr-only">
        {announcement}
      </div>

      <Header corpusCount={corpusCount} onReset={handleResetHome} />

      <SearchBar
        value={query}
        onChange={setQuery}
        onSubmit={submitSearch}
        onClear={handleClearQuery}
        warnings={response?.warnings ?? []}
        isSearching={isSearching}
        activeFilterCount={activeFilterCount}
        isFilterOpen={isFilterDrawerOpen}
        onOpenFilters={handleOpenFilters}
        filterButtonRef={filterButtonRef}
        inputRef={searchInputRef}
        containerRef={searchBarContainerRef}
      />

      <main
        id="main-results"
        className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8"
      >
        <div className="lg:flex lg:items-start lg:gap-6">
          <div className="hidden lg:block lg:w-[264px] lg:shrink-0">
            {hasFacetDefinitions && response ? (
              <FilterRail
                facetDefinitions={response.facetDefinitions}
                facetCounts={response.facetCounts}
                filters={filters}
                onToggleStatus={toggleStatus}
                onToggleState={toggleState}
                onToggleCompanyType={toggleCompanyType}
                onClearAll={clearFilters}
                isSearching={isSearching}
                className="lg:top-[calc(var(--search-bar-h,96px)+16px)] lg:max-h-[calc(100vh-var(--search-bar-h,96px)-32px)]"
              />
            ) : (
              <div
                aria-hidden="true"
                className="h-96 rounded-xl border border-[rgba(17,24,39,0.08)] bg-white"
              />
            )}
          </div>

          <section
            aria-label="Company search results"
            className="min-w-0 flex-1"
          >
            {activeFilterCount > 0 && (
              <div className="mb-3">
                <ActiveFilterPills
                  filters={filters}
                  facetDefinitions={response?.facetDefinitions}
                  onRemoveStatus={toggleStatus}
                  onRemoveState={toggleState}
                  onRemoveCompanyType={toggleCompanyType}
                  onRemoveListingStatus={toggleListingStatus}
                  onRemoveEntityKind={toggleEntityKind}
                  onRemoveYearRange={clearYearRange}
                  onClearAll={clearFilters}
                />
              </div>
            )}

            {showMetaBar && response && (
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#4b5565]">
                <p className="min-w-0 truncate tabular-nums">
                  <span className="font-medium text-[#111827]">
                    {displayCount.toLocaleString("en-IN")}
                  </span>{" "}
                  {resultLabel}
                  {showTruncatedEcho && (
                    <span>
                      {" "}
                      for{" "}
                      <span className="font-medium text-[#111827]">
                        &ldquo;{response.query.trim()}&rdquo;
                      </span>
                    </span>
                  )}
                </p>

                {!isErrorState && (
                  <span className="shrink-0 font-mono text-xs tabular-nums text-[#647084]">
                    {response.executionTimeMs.toFixed(1)} ms
                  </span>
                )}
              </div>
            )}

            {showDiscovery && (
              <DiscoveryState onSelectExample={handleSelectExample} />
            )}

            {showResults && response && (
              <ResultList
                results={response.results}
                totalCount={response.totalCount}
                copiedValue={copiedValue}
                onCopy={copy}
              />
            )}

            {showZeroResults && response && (
              <ZeroResultState
                recovery={response.recovery}
                query={query}
                warnings={response.warnings}
                onClearFilters={clearFilters}
                onSelectSuggestion={handleSelectSuggestion}
                onClearQuery={handleClearQuery}
              />
            )}
          </section>
        </div>
      </main>

      {hasFacetDefinitions && response && (
        <FilterDrawer
          isOpen={isFilterDrawerOpen}
          onClose={handleCloseFilters}
          facetDefinitions={response.facetDefinitions}
          facetCounts={response.facetCounts}
          filters={filters}
          totalCount={response.totalCount}
          onToggleStatus={toggleStatus}
          onToggleState={toggleState}
          onToggleCompanyType={toggleCompanyType}
          onClearAll={clearFilters}
          isSearching={isSearching}
          triggerRef={filterButtonRef}
        />
      )}
    </div>
  );
}
