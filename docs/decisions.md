# Architecture Decision Records (ADRs)

Concise record of key engineering decisions for FileSure Search.

---

## ADR-001: Custom Deterministic Scorer Over Third-Party Fuzzy Libraries

- **Status:** Accepted
- **Context:** Legal-entity resolution requires strict identifier precedence (CIN/LLPIN exact > prefix > current name > former name > token > prefix > typo > variant), explicit alias provenance (`MatchReason`), exact original-string highlight spans, and identical ordering across environments.
- **Decision:** Implement a small pure-TypeScript deterministic pipeline (`normalize`, `identifiers`, `queryParser`, `candidates`, `distance`, `scorer`, `facets`, `recovery`) using cross-multiplied integer rational math and ASCII `normalizedCin` tie-breaking instead of adopting Fuse.js, FlexSearch, or MiniSearch as the primary ranker.
- **Alternatives considered:**
  - *MiniSearch (strongest library fallback):* Fast and lightweight, but enforcing strict non-overlapping legal tiers, former-name separation, and integer tie-breakers requires substantial post-scoring anyway.
  - *Fuse.js:* Weighted float scores blur tier boundaries and poorly model identifiers and former-name precedence.
  - *FlexSearch:* Throughput-oriented; weak provenance for character-offset highlights and edit distances.
  - *Semantic/vector search:* Non-deterministic drift and poor auditability on legal entity identifiers.
- **Consequences:** Zero runtime search library dependencies, full explainability, and predictable behavior; requires thorough unit testing of edge cases and normalization rules.

---

## ADR-002: Static Build-Time Corpus Behind `CompanySearchAdapter`

- **Status:** Accepted
- **Context:** `companies.csv` contains 600 rows (`61,117` bytes) and changes only when explicitly updated. Running a backend search service adds hosting overhead, latency, and failure modes without delivering value at this scale.
- **Decision:** Validate and index `companies.csv` at build time (`scripts/ingest-csv.ts` -> `src/generated/companies.corpus.json`, `schemaVersion: "1.0.0"`), and expose all runtime access solely through the async `CompanySearchAdapter` interface (`LocalSearchAdapter` default; `ApiSearchAdapter` stub targeting `https://api.filesure.in/v1`).
- **Alternatives considered:**
  - *Runtime CSV parsing in browser:* Repeats validation/indexing work on every page load and leaks raw CSV ingestion code into the client bundle.
  - *Live backend API / database:* Unjustified infrastructure complexity for 600 static rows.
- **Consequences:** Instant, deterministic offline-capable search with a clean one-line swap (`createSearchAdapter()`) when migrating to a server-side MCA registry.

---

## ADR-003: Literal Tier 3 Separated From Alias / Transliteration Tier 8

- **Status:** Accepted
- **Context:** In Indian corporate registries, near-twins frequently differ only by transliteration (`Shree` vs `Shri` vs `Sri`) or abbreviation (`Tech` vs `Technologies`, `Pharma` vs `Pharmaceuticals`, `Intl` vs `International`). Collapsing aliases straight into the primary normalized key hides provenance and lets variant names tie with exact legal names.
- **Decision:** Keep literal normalized tokens separate from expanded transliteration/abbreviation tokens. Literal matches score as Tier 3 (`name_exact`); alias/variant matches score as Tier 8 (`synonym_match`), strictly below exact, former-name, token, prefix, and typo-rescue tiers.
- **Alternatives considered:**
  - *Canonicalizing aliases destructively during ingest:* Breaks distinction between exact legal wording and inferred equivalence, potentially misranking registered twins.
- **Consequences:** Querying `"Shree"` matches `"Shree ..."` at Tier 3 while `"Shri"` matches `"Shree ..."` at Tier 8 with explicit variant provenance.

---

## ADR-004: Preserve Bare `India` While Stripping `(India)` and `(I)`

- **Status:** Accepted
- **Context:** Audit of `companies.csv` shows `20` names containing parenthesized `(India)` and `191` names containing bare `India` (e.g., `Chandika Textiles India Private Limited` alongside `Chandika Textiles Private Limited`). Stripping bare `India` collapses distinct legal names from `159` core-name twin groups (`392` rows) into `177` groups (`517` rows) and increases former-name core collisions from `66` to `77`.
- **Decision:** Strip only parenthesized `(India)` and `(I)` via `COUNTRY_PAREN_MARKERS = ["india", "i"]`. Preserve bare `India` in normalized tokens and `identityClusterKey`.
- **Alternatives considered:**
  - *Strip all occurrences of `India`:* Over-collapses distinct companies (e.g., `Chandika Textiles India` vs `Chandika Textiles`) and weakens Tier 3 precision.
  - *Keep `(India)` too:* Fails common user lookups where parenthetical country tags are omitted.
- **Consequences:** Higher precision on legal names that meaningfully include `India`, while still matching optional parenthesized `(India)`/`(I)` tags cleanly.

---

## ADR-005: Derived CIN Fields Without Fabricated NIC Descriptions

- **Status:** Accepted
- **Context:** All 600 CINs in `companies.csv` pass strict 21-char MCA shape validation (`506 PTC`, `94 PLC`, `0` state/year mismatches), so `companyType`, `listingStatus`, `rocCode`, `stateCode`, `incorporatedYear`, and `registrationNumber` can be parsed factually. However, digits 2–6 are `600` distinct synthetic values (`10105`–`99973`) rather than curated real-world NIC mappings.
- **Decision:** Display all genuinely derivable CIN attributes plus formatted `paid_up_capital_inr`, and show the 5-digit `nicCode` neutrally as `CIN Activity Code` without inventing industry names.
- **Alternatives considered:**
  - *Mapping synthetic digits to real NIC-2008 tables:* Produces misleading or contradictory industry labels (e.g., calling an Agro company by an unrelated industry code).
- **Consequences:** Complete factual fidelity and trustworthiness during compliance review.

---

## ADR-006: ESLint-Enforced Module Boundaries

- **Status:** Accepted
- **Context:** Without automated guardrails, UI components tend to reach directly into raw CSV data, build scripts, generated JSON, or scorer internals, breaking adapter swappability and leaking implementation details into presentation code.
- **Decision:** Configure `no-restricted-imports` in `eslint.config.js` so `src/components/**/*.{ts,tsx}`, `src/hooks/**/*.{ts,tsx}`, and `src/App.tsx` cannot import `*companies.csv*`, `scripts/*`, `src/generated/*`, `src/search/scorer*`, `src/search/candidates*`, or `src/search/distance*`.
- **Alternatives considered:**
  - *Code-review convention only:* Easy to regress during rapid iteration or multi-agent parallel work.
- **Consequences:** Boundary compliance is verified automatically on every `npm run lint` run, guaranteeing clean separation between UI and search engine/data pipeline internals.
