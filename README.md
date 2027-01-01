# FileSure Search — Indian Corporate Identity Resolution

A static, client-side search application for resolving Indian corporate identities across **600 fictional company records** (`companies.csv`). Built for high-stakes compliance and legal-entity lookup workflows where exact CIN/LLPIN precedence, former-name lineage, near-twin disambiguation, explainable match reasons, and 100% deterministic ordering matter more than generic fuzzy text scoring.

> [!NOTE]
> `companies.csv` is synthetic/fictional evaluation data. No external API calls are made at runtime; the app runs locally over a pre-indexed JSON corpus behind a swappable `CompanySearchAdapter` interface.

---

## Architecture

```mermaid
flowchart LR
  CSV["companies.csv (600 rows)"] --> Ingest["Build-time ingest (npm run data:build)"]
  Ingest --> Corpus["Normalized corpus JSON (schemaVersion 1.0.0)"]
  User["User query + filters"] --> UI["React UI (SearchBar, FilterRail / FilterDrawer, ResultCard)"]
  UI --> Adapter["CompanySearchAdapter (LocalSearchAdapter / ApiSearchAdapter)"]
  Corpus --> Adapter
  Adapter --> Parser["Query parser (limits, mode, warnings, state hints)"]
  Parser --> Candidates["Candidate generation (CIN prefix, exact name/former, trigrams)"]
  Candidates --> Ranker["Deterministic 8-tier ranker + 7-level tie-breaker"]
  Ranker --> Facets["Post-rank facet filtering + disjunctive counts"]
  Facets --> Recovery["Zero-result recovery (filter_constrained / did_you_mean / no_matches)"]
  Recovery --> Response["SearchResponse (results, MatchReason, highlightSpans, warnings)"]
  Response --> UI
```

ESLint enforces strict module boundaries (`eslint.config.js` `no-restricted-imports`): UI components, hooks, and `src/App.tsx` cannot import `companies.csv`, `scripts/*`, `src/generated/*`, `src/search/scorer*`, `src/search/candidates*`, or `src/search/distance*`. All UI data flows through `CompanySearchAdapter` and frozen types in `src/contracts/search.ts`.

---

## Why Static and Client-Side for 600 Rows?

- **Tiny payload:** The raw CSV is `61,117` bytes (`600` rows, UTF-8 without BOM). The prebuilt `src/generated/companies.corpus.json` (`schemaVersion: "1.0.0"`) is `873,015` bytes raw (`117,855` bytes gzipped; raw CSV SHA-256 `fad7d590ec092e0fd3c67a2cd499b39f7e7a84906cfc5357fde6277b1a572e09`, deterministic corpus JSON SHA-256 `4E32D776D81DD1ECAB585C00FA236483F206837DEEE5C044B2643AE3F8A52117`). Index sizes: `trigramIndex=472`, `cinPrefixIndex=10717`, `exactNameIndex=367`, `exactFormerNameIndex=80` (`0` warnings).
- **Low-millisecond latency:** With prebuilt indexes and early-exit token scoring, search runs locally with zero network round-trips or cold starts. Verified warm latencies on the 600-row corpus: `U91543WB1991PTC100411` `0.07–0.96 ms`, `Everline Foods Pvt Ltd` `0.60–2.08 ms`, `Chandika Textils` `1.74–6.41 ms`, 16 unknown tokens `11.16 ms`, repeated-token stress `"Chandika ".repeat(80)` `21.98 ms`, `"Chnadika Maharashtra ".repeat(12)` `35.86 ms`, and edge inputs (`"Limited"`, `"Pvt Ltd"`, `"!@#$%^&*()"`, `"a".repeat(550)`) `< 4 ms`.
- **100% determinism:** Pure integer math and ASCII tie-breaking guarantee identical ordering across every browser, device, and reload, unaffected by backend index shards or eventual consistency.
- **Zero backend failure modes:** No database downtime, rate limits, CORS issues, or auth token expiration during local evaluation. Deployment is a static `dist/` bundle.

---

## Swapping `LocalSearchAdapter` to `ApiSearchAdapter`

The UI depends strictly on the `CompanySearchAdapter` contract (`src/contracts/search.ts`):

```ts
export interface CompanySearchAdapter {
  search(input: SearchQueryInput): Promise<SearchResponse>;
  getFacets(): Promise<FacetDefinitions>;
  getByCin(cin: string): Promise<CompanyDisplay | null>;
  getCorpusStats(): Promise<{
    recordCount: number;
    schemaVersion: CorpusFile["schemaVersion"];
    generatedAt: string;
  }>;
}
```

- **Default (local):** `createSearchAdapter()` in `src/search/index.ts` returns `LocalSearchAdapter`, which lazily loads `src/generated/companies.corpus.json` once. Unit tests inject synthetic corpora directly via `createLocalSearchAdapter(corpus)`.
- **Future backend swap:** Replace the default return in `createSearchAdapter()` with `ApiSearchAdapter`, which targets `API_CONFIG` in `src/config/ranking.ts`:
  - Base URL: `https://api.filesure.in/v1`
  - Search: `/companies/search`
  - Detail: `/companies`
  - Facets: `/companies/facets`
  - Timeout: `10_000 ms`

No component or hook changes are required when moving from local 600-row evaluation to a production API backing millions of MCA records.

---

## Search Engine Comparison

| Option | Strengths | Limitations for Legal-Entity Resolution | Verdict |
| --- | --- | --- | --- |
| **Custom deterministic scorer** | Explicit 8-tier legal precedence (exact CIN > CIN prefix > current name > former name > token > prefix > typo > variant); alias provenance (`MatchReason`); cross-multiplied integer tie-breaking; original-string `[start, end]` span alignment; zero runtime search dependency bloat | More domain code to maintain and test; tailored for client-side corpora up to tens of thousands of rows before migrating behind `ApiSearchAdapter` | **Chosen** |
| **MiniSearch** | Compact, fast inverted index with prefix, fuzzy, and field boosting; strong JS/TS ergonomics | Does not natively enforce strict non-overlapping legal tiers, former-name vs current-name precedence, exact rational tie-breakers, or literal-vs-synonym tier separation without heavy custom post-scoring | **Strongest library fallback** |
| **Fuse.js** | Zero-config Bitap fuzzy matching for small lists | Weighted float scores can allow noisy fuzzy matches or former names to outrank clean legal matches; weak explainability and span guarantees; poor identifier semantics for CIN/LLPIN | Rejected as primary |
| **FlexSearch** | Very fast tokenizer/context index for large plain-text corpora | Optimized for throughput over transparent legal-entity provenance; harder to extract exact character-offset highlight spans, typo edit distances, and strict tier monotonicity | Rejected |

See [docs/decisions.md](docs/decisions.md) (ADR-001) for the full trade-off record.

---

## Dataset Audit Summary (`companies.csv`)

Every figure below was audited directly against the root `companies.csv` file (never altered):

- **File format:** `61,117` bytes, UTF-8 without BOM, LF-only line endings, `600` data rows, `7` columns (`company_number,name,old_name,state,incorporated,status,paid_up_capital_inr`).
- **Identifiers:** `600` unique valid 21-character **Unlisted (`U`)** CINs — **`506 PTC`** (Private Limited), **`94 PLC`** (Public Limited). **`0` LLPINs**. `0` CIN-to-state mismatches and `0` CIN-to-incorporation-year mismatches.
- **Incorporation & capital:** Dates span `1985`–`2024`; paid-up capital spans `₹2,00,000` to `₹4,99,00,000`.
- **States (10):** Delhi (`70`), Uttar Pradesh (`70`), Gujarat (`67`), Rajasthan (`65`), Karnataka (`62`), Maharashtra (`60`), West Bengal (`57`), Kerala (`52`), Tamil Nadu (`52`), Telangana (`45`).
- **Statuses (4 present; `Dormant` retained in types/UI order for API parity):** Active (`339`), Amalgamated (`91`), Strike Off (`85`), Under Liquidation (`85`), **Dormant (`0`)**.
- **Former names (`old_name`):** `90` populated (`510` empty), single value per row (`0` multi-name delimiters), `86` unique strings. Of the `90` populated rows:
  - **`66` collide with current company core names** (keeping bare `India`; `77` if bare `India` were stripped).
  - `30` collide as exact case-insensitive full names; `40` collide after suffix stripping alone.
- **Name ambiguity & near-twins:**
  - `424` unique exact current names (`132` exact-name-only twin groups covering `308` rows).
  - **`159` core-name twin groups covering `392` rows** (`367` unique core names) when preserving bare `India` and stripping `(India)`/`(I)` + legal suffixes. *(Note: stripping bare `India` or grouping by only the first two words yields `177` groups / `517` rows.)*
  - **`8` exact `(name, state, status)` twin groups covering `16` rows** — all `Active` (e.g., `Manthan Logistics Private Limited`, Telangana, Active: `U16488TG1997PTC100685` and `U98736TG2000PTC157129`).
- **Pattern absence (important for honest testing):** `0` LLPINs, `0` `Dormant`, `0` `&`, `0` `Shree`/`Shri`/`Sri`, `0` `Tech`/`Technologies`/`Technology`, `0` `Pharma`/`Pharmaceuticals`/`Pharmaceutical`, `0` `Intl`/`International`, `0` `(I)`, and `0` non-ASCII characters. By contrast, `20` rows contain parenthesized `(India)` and `191` contain bare `India`.
- **Synthetic 5-digit CIN codes:** Digits 2–6 span `600` unique values (`10105`–`99973`). The app derives structured fields (`companyType`, `listingStatus`, `rocCode`, `stateCode`, `incorporatedYear`, `registrationNumber`, `paidUpCapitalInr`) and stores raw `nicCode` neutrally as `CIN Activity Code` — it does **not** fabricate fake NIC industry descriptions.

---

## Normalization Rules

All rules live in `src/config/ranking.ts` and are executed purely in `src/search/normalize.ts` and `src/search/identifiers.ts`:

- **Display vs match keys:** Original CSV strings (`display.name`, `display.formerNames`, `display.cin`) are never overwritten. Normalized keys (`normalized`, `collapsed`, `tokens`, `skeletonTokens`, `trigrams`, `identityClusterKey`) exist solely for matching and indexing.
- **Unicode & punctuation folding:** NFKC normalization -> diacritic stripping -> lowercase -> punctuation (`.`, `,`, `'`, `"`, `-`, `_`, `/`, `(`, `)`) folded to spaces while recording original character offsets (`TokenSpan[]`) on the unmodified raw string.
- **Bare `India` preserved vs parenthesized stripped:** Only parenthesized `(India)` and `(I)` markers (`COUNTRY_PAREN_MARKERS = ["india", "i"]`) are removed. Bare `India` is intentionally kept so `"Chandika Textiles India Private Limited"` does not falsely collapse into `"Chandika Textiles Private Limited"` (see ADR-004).
- **Legal suffix stripping (matching only):** `LEGAL_SUFFIXES` are ordered strictly longest-first (`limited liability partnership` down to `pvt`, `opc`, `ltd`, `llp`, `inc`). A non-empty guard preserves at least 1 core token so querying `"Limited"` alone does not collapse to an empty string.
- **Ampersand folding:** `&` <-> `and` equivalence (including `M&M` -> `m and m`).
- **Transliteration & abbreviation groups (isolated for Tier 8):**
  - `TRANSLITERATION_GROUPS`: `["shree", "shri", "sri"]`
  - `ABBREVIATION_GROUPS`: `["tech", "technologies", "technology"]`, `["pharma", "pharmaceuticals", "pharmaceutical"]`, `["intl", "international"]`
  - Literal tokens are kept separate from expanded variant tokens so literal matches remain Tier 3 while variant/alias matches land in Tier 8.
- **CIN / LLPIN canonicalization:**
  - CIN: uppercase, strip spaces/hyphens, validate strict 21-char MCA shape `^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$`.
  - LLPIN: accept `^[A-Z]{3}[\s-]?\d{4}$`, canonical key `AAANNNN`, display `AAA-NNNN`, `entityKind: "llp"`, `listingStatus: "LLP"`, `companyType: "LLP"`.
  - `INDIAN_STATE_CODES` maps all Indian states/UTs and ROC aliases (e.g., `TG`/`TS` Telangana, `OR`/`OD` Odisha, `CG`/`CT` Chhattisgarh, `UA`/`UK`/`UR` Uttarakhand, `DD`/`DH`/`DN` DNH & DD, `PN`/`PY` Puducherry).

---

## Ranking Tiers & Deterministic Tie-Breaker

### Strict 8-Tier Ranking (`RANKING_TIERS`)

No lower tier may ever outrank a higher tier.

| Tier | Code | Label | Example |
| ---: | --- | --- | --- |
| **1** | `cin_exact` | Exact CIN / LLPIN match | `U91543WB1991PTC100411`, `u91543 wb1991 ptc100411`, `AAB-1234` (synthetic) |
| **2** | `cin_prefix` | CIN / LLPIN prefix match (`>= 3` chars) | `U91543WB` |
| **3** | `name_exact` | Exact legal name match (current name, after suffix & `(India)` normalization) | `Chandika Textiles`, `Harbourly Electricals Private Limited` |
| **4** | `former_name_exact` | Former name match (`old_name`) | `Everline Foods Pvt Ltd` -> `Quillon Agro India Private Limited` |
| **5** | `all_tokens` | All tokens matched | `Quillon Private Limited` |
| **6** | `prefix_match` | Prefix token match | Leading token prefix hit |
| **7** | `typo_rescue` | Typo-tolerant match (bounded OSA Damerau-Levenshtein) | `Chandika Textils`, `Chanidka Textiles` (`editDistance: 1`) |
| **8** | `synonym_match` | Variant / synonym / transliteration match | `Shri` -> `Shree`, `Tech` -> `Technologies` (synthetic) |

Bounded edit-distance thresholds (`maxEditDistanceForLength`): length `<= 3` -> `0`, length `4..6` -> `1`, length `>= 7` -> `2` (transposition cost `1`). Trigram pre-filtering uses `TRIGRAM_SIZE = 3`, `TRIGRAM_MIN_OVERLAP = 1`.

### Exact 7-Level Deterministic Tie-Breaker

All ratios are stored as integer `{ num, den }` pairs and compared by cross-multiplication (`a.num * b.den` vs `b.num * a.den`) with ASCII `< / >` string ordering — **zero floating-point drift and zero `localeCompare` variance**:

1. Higher token coverage (`coverage`: `a.num * b.den` vs `b.num * a.den`)
2. Lower normalized edit distance (`editRatio`: `a.num * b.den` vs `b.num * a.den`)
3. Current legal name before former name (`currentName` before `formerName`)
4. Corporate status order (`STATUS_ORDER`: `Active: 0`, `Dormant: 1`, `Under Liquidation: 2`, `Amalgamated: 3`, `Strike Off: 4`)
5. State hint match (`stateMatch === true` first)
6. Shorter `normalized.length`
7. `normalizedCin` ASCII ascending

---

## `MatchReason` Explainability & Span Highlighting

Every `SearchResult` carries structured provenance defined in `src/contracts/search.ts`:

```ts
export type MatchReason = {
  matchType:
    | "cin_exact"
    | "cin_prefix"
    | "name_exact"
    | "former_name_exact"
    | "all_tokens"
    | "prefix_match"
    | "typo_rescue"
    | "synonym_match";
  matchedField: "cin" | "llpin" | "currentName" | "formerName";
  matchedText: string;
  querySpan?: [number, number];
  resultSpan?: [number, number];
  editDistance?: number;
};
```

Additional explainability fields on `SearchResult`:
- `explanation`: concise human-readable reason (e.g. exact CIN, former name match, typo distance, all tokens).
- `highlightSpans`: `[start, end][]` character offsets on the **unmodified** `company.name`.
- `formerHighlightSpans?` & `matchedFormerIndex?`: character offsets and index pointing to the exact `formerNames` entry matched.
- `nearTwinCount`: count of results sharing `identityClusterKey` in the result set so identical `(name, state, status)` twins surface an explicit disambiguation cue (`verify CIN, state & date`).
- Highlights are rendered as pure React `<mark>` nodes after merging overlapping/unsorted spans — zero `dangerouslySetInnerHTML`.

---

## UX & Zero-Result Recovery Decisions

- **Discovery state & filter-only browsing:** Minimal centered entry with helper text (`"Search by company name, former name, CIN, or LLPIN."`) and 3 clickable `DISCOVERY_EXAMPLES` chips (`U91543WB1991PTC100411`, `Everline Foods Pvt Ltd`, `Chandika Textils`) — no wall of instructions. Facet counts on `/` show live corpus totals (e.g. `Active: 339`, `Delhi: 70`), and toggling a filter with an empty query browses matching entities directly (clearing filters restores discovery state).
- **WCAG AA status badges:** All 5 `CompanyStatus` values (including `Dormant` for API parity) combine **color + `lucide-react` icon + text label** so status is never communicated by color alone.
- **Desktop vs mobile ergonomics:**
  - Desktop (`>= lg`): opaque sticky `SearchBar` + dynamically offset sticky left `FilterRail` (measured via `ResizeObserver` `--search-bar-h` so warning banners never cause overlap) showing only facets present in the corpus (4 statuses, 10 states, company types), disjunctive counts in `tabular-nums`, active count badge (ARIA 1.2 compliant `.sr-only` text), and `"Clear all"`.
  - Mobile (`< lg`): sticky `SearchBar` + Filter trigger opening `FilterDrawer` bottom sheet (`role="dialog"`, `aria-modal="true"`, focus trap, Escape/backdrop close, body scroll lock), removable `ActiveFilterPills`, single-column cards, zero horizontal overflow (`375px` and `390px`), and no hover-only controls (CIN/LLPIN copy button always visible with `aria-live="polite"` confirmation).
- **Zero-result recovery (`RecoveryState`):**
  - `empty_query`: returns cleanly to discovery examples.
  - `filter_constrained`: shows unfiltered match count hidden by active filters plus a primary one-click **`Show all matches`** button that clears filters while preserving the query.
  - `did_you_mean`: surfaces up to `SUGGESTION_LIMIT = 3` clickable recovery suggestions (relaxed Damerau-Levenshtein, token drop, CIN prefix hints).
  - `no_matches` / `error`: clear query restatement, short actionable checklist, or accessible `role="alert"` recovery banner.

---

## Edge-Case Handling

- **Empty / whitespace queries:** Return `recovery.kind === "empty_query"` with zero errors and no wasted scan.
- **Symbol-only queries (e.g., `!!!@@@`):** Sanitized safely with `invalid_characters_removed` warning instead of throwing or matching everything.
- **Suffix-only queries (e.g., `Limited`):** Guarded from collapsing to empty; emits `suffix_only_query` warning cleanly.
- **Short / invalid CIN prefixes:** Prefixes shorter than `MIN_CIN_PREFIX = 3` emit `cin_prefix_too_short`; malformed CIN/LLPIN lengths fail gracefully without false exact hits.
- **500+ character pastes:** Accepted safely into the input and truncated deterministically at `MAX_QUERY_LENGTH = 200` (emitting `query_truncated` warning) and `MAX_QUERY_TOKENS = 16` (emitting `tokens_capped` warning). Never freezes or runs unbounded quadratic edit distance.

---

## Test & Verification Summary

- **Real-corpus tests (`src/generated/companies.corpus.json`):** Covers the 600-row dataset — exact/spaced/hyphenated CIN, partial CIN prefix, exact/suffix-stripped current names, `Pvt Ltd` vs `Private Limited`, `Everline Foods Pvt Ltd` former-name lineage, `Harbourly Electricals Private Limited` Tier 3 > Tier 4 precedence, typo deletion/transposition, dropped-word coverage, near-twin disambiguation, ROC/MCA alias expansion (`"Manthan Logistics TS"` -> `TG` twins), empty-query corpus facets & filter-only browsing, `filter_constrained` recovery, edge-case inputs, performance smoke (`< 100 ms`), and corpus parity/checksum.
- **Synthetic-fixture tests (`createLocalSearchAdapter`):** Covers patterns absent from `companies.csv` — LLPIN (`AAB-1234`, `aab1234`, `matchedField: "llpin"`), `&` / `and`, `Shree`/`Shri`/`Sri` (Tier 3 literal vs Tier 8 variant), `Tech`/`Pharma`/`Intl`, `(I)` stripping, `OR`/`OD` ROC alias expansion, and `Dormant` badge/status order.
- **Unit & integration suites (`npm test`, exit `0` — `4` files, `68 passed (68)`, `6.37s`):**
  - `tests/unit/ingest.test.ts` (`14` tests)
  - `tests/unit/normalize.test.ts` (`13` tests)
  - `tests/unit/identifiers.test.ts` (`7` tests)
  - `tests/unit/search.test.ts` (`34` tests; `328ms` total)
- **Coverage (`npm run test:coverage`, exit `0`, threshold `80%`):**
  - All covered files: **`94.91%` Stmts | `90.59%` Branch | `98.38%` Funcs | `94.91%` Lines**
  - `scripts/normalize-corpus.ts`: `99.21%` lines / `97.74%` branch / `100%` funcs
  - `src/search`: `94.65%` lines / `89.30%` branch / `100%` funcs (`scorer.ts`: `94.92%` lines / `86.13%` branch; `recovery.ts`: `92.24%` lines / `78.87%` branch)
  - `src/search/adapters`: `89.87%` lines / `85.00%` branch / `90.90%` funcs (lowest file: `LocalSearchAdapter.ts` `87.96%` lines)
- **Additional command checks (latest verified runs):**
  - `npm run data:build`: exit `0` (`600` records, `0` warnings, `873,015` bytes)
  - `npm run typecheck`: exit `0`
  - `npm run lint`: exit `0`
  - `npm run build`: exit `0` (`index-BjweGE3D.js` `318.48 kB` / `95.39 kB` gzip, `index-Bdh4R3Hv.css` `35.06 kB` / `7.41 kB` gzip, lazy `companies.corpus-DdThM-oH.js` `873.18 kB` / `118.09 kB` gzip)
- **Playwright E2E (`npm run test:e2e`, exit `0` — `5 passed, 5 skipped`, `19.1s` in verifier run; `4` `desktop-chromium` + `1` `mobile-pixel-5` covering `390x844` & `375x667`):**
  - Discovery chips + live corpus facet counts (`339`) + filter-only browsing from `/`
  - Keyboard-only desktop flow (`/` focus, `Everline Foods Pvt Ltd` former-name highlight, Tab/Enter copy CIN + `aria-live="polite"`, Tab/Space state filter hide, `"hidden by your filters"` + Enter `"Show all matches"`)
  - Near-twin disambiguation (scrolled to `y=0`, zero sticky-bar overlap)
  - Empty / symbol-only / 500+ char paste truncation / `did_you_mean` / no-match recovery
  - Mobile `390x844` and `375x667` single-column layout, Filter bottom sheet, removable pills, and zero horizontal overflow
- **Verifier verdicts:**
  - **`@verifier-engine`: PASS** — `data:build`, `typecheck`, `lint`, `test` (`64/64` at verifier pass; expanded to `68/68` after post-verifier branch-gap tests), `test:coverage` (`93.95%` at verifier pass; now `94.91%` lines / `90.59%` branch), 12,000-case OSA fuzz (`0` mismatches), all 90 former-name span & monotonicity checks (`0` errors), corpus parity (`0` fabricated NIC descriptions), and ROC alias / latency / filter-only regression checks passed.
  - **`@verifier-ui`: PASS** — `typecheck`, `lint`, `test` (`64/64` at verifier pass; expanded to `68/68` after post-verifier branch-gap tests), `build`, `test:e2e` (`5 passed, 5 skipped`), boundary scan (`0` restricted imports, `0` `dangerouslySetInnerHTML`, `0` `console.log`, `0` `any`, `0` fabricated NIC descriptions), 5-screenshot UI/UX/a11y audit, and `README.md` / `docs/decisions.md` verification all passed after fixing the 3 reported findings.

---

## Known Limitations & Rejected Alternatives

- **Synthetic dataset gaps:** Because `companies.csv` has 0 LLPINs, 0 `Dormant`, 0 `&`, 0 `Shree`/`Shri`/`Sri`, 0 `Tech`/`Pharma`/`Intl`, and 0 `(I)`, those behaviors are proven via isolated synthetic fixtures rather than real rows in the 600-company sample.
- **No fabricated NIC descriptions:** Synthetic 5-digit CIN activity codes are surfaced neutrally without inventing industry labels.
- **Static scale ceiling:** In-browser corpus loading is ideal for 600–10,000 entities; full MCA registries (millions of rows) should swap `createSearchAdapter()` to `ApiSearchAdapter`.
- **No Hindi/regional-script transliteration:** Only Latin transliteration group `shree`/`shri`/`sri` is configured; broader phonetic/Indic script folding is deferred.
- **Rejected alternatives:**
  - *Backend search server:* Unnecessary operational overhead, latency, and failure modes for a 600-row static dataset.
  - *Fuse.js as primary engine:* Poor tier determinism, opaque float scores, and weak CIN/former-name semantics.
  - *Semantic / vector search as primary engine:* Hallucination/drift risk on legal entity resolution where exact identifiers, spelling variants, and former-name boundaries must be auditable and deterministic.
  - *Generic fuzzy ranking without legal-entity rules:* Allows `Strike Off` or former-name matches to eclipse live current registrations and collapses bare `India` twins.

---

## ECC & Swarm Process Log

- **Global ECC assets used** *(no project-level `.agent/` directory created; `/tdd` workflow not used)*:
  - `~/.gemini/config/workflows/plan.md`
  - `~/.gemini/config/workflows/code-review.md`
  - `~/.gemini/config/plugins/ecc/skills/tdd-workflow/SKILL.md`
- **Swarm decomposition & non-overlapping file ownership:**
  - `@bootstrap`: repo init, configs, `package.json`, ESLint boundaries, frozen `src/contracts/search.ts` & `src/config/ranking.ts` (`360f6b1`), Playwright IPv4 host fix (`0bbfc39`).
  - `@search-core`: all modules under `src/search/` (normalization, identifiers, parser, candidates, distance, scorer, facets, recovery, adapters).
  - `@data-pipeline`: `scripts/normalize-corpus.ts`, `scripts/ingest-csv.ts`, and generated `src/generated/companies.corpus.json`.
  - `@ui-shell`: `src/main.tsx`, `src/index.css`, `src/App.tsx`, hooks, and core display/search components.
  - `@filters-recovery`: `FilterRail.tsx`, `FilterDrawer.tsx`, `ActiveFilterPills.tsx`, `ZeroResultState.tsx`.
  - `@tests`: `tests/unit/*.test.ts` and `tests/e2e/search.spec.ts`.
  - `@docs`: `README.md` and `docs/decisions.md`.
  - `@verifier-engine` & `@verifier-ui`: read-only adversarial verifiers (no edit scope).
  - `@monitor`: stall detection only.
- **What tests & verifiers caught, and what changed after review:**
  1. **HIGH — Repeated-token latency (`1,396.09 ms` -> `21.98 ms` worst-case):** `@tests` found `"Chandika ".repeat(65)` (truncated to 16 repeated tokens) exceeded the `< 100 ms` budget because `evaluateNameEntry` did not early-exit on unmatched non-state tokens and `distance.ts` allocated 3 `Int32Array`s per call. `@search-core` added entry-length/early-exit guards, length-diff pre-checks, reused scratch buffers, and deduplicated candidate lookups.
  2. **HIGH — Windows Playwright dev-server hang:** `@tests` found Vite bound `[::1]:4173` while Playwright polled `127.0.0.1:4173`. `@bootstrap` pinned `--host 127.0.0.1` in `playwright.config.ts` (`0bbfc39`).
  3. **MEDIUM — ROC/MCA 2-letter alias expansion:** `@verifier-engine` found uppercase 2-letter alias codes (`TS` vs `TG`, `OR` vs `OD`, `UA`/`UK`/`UR`, `CG`/`CT`, `PN`/`PY`, `DN`/`DD`/`DH`) did not expand to sibling state codes in `src/search/queryParser.ts`. `@search-core` added `STATE_CODE_TO_ALIASES` expansion (while keeping lowercase words non-state) and `@tests` added regression coverage.
  4. **HIGH — Empty-query `0` facet counts & filter-only dead-end:** `@verifier-ui` caught `0` counts next to `600 entities indexed` on `/` and checking `Active` with an empty query staying stuck on `DiscoveryState`. `@search-core` added `facetCountsFromDefinitions` and filter-only corpus browsing in `LocalSearchAdapter.ts`, `@ui-shell` updated `showDiscovery` in `src/App.tsx`, and `@tests` added unit + E2E assertions.
  5. **MEDIUM — Sticky `FilterRail` overlap on tall `SearchBar`:** `@verifier-ui` flagged hardcoded `lg:top-[116px]` under translucent `SearchBar`. `@ui-shell` switched `SearchBar` to opaque `bg-white` and tracked dynamic height with `ResizeObserver` (`--search-bar-h`).
  6. **LOW — ARIA 1.2 compliance:** `@verifier-ui` flagged `aria-label` on generic `<span>` (`FilterRail`, `FilterDrawer`) and `<dd>` (`ResultCard`). `@filters-recovery` and `@ui-shell` replaced them with nested `.sr-only` text spans.
  7. **Post-verifier coordinator ECC review:** Final coordinator ECC `/code-review` + `tdd-workflow` uncovered-branch review ran after `@verifier-engine` and `@verifier-ui` passed (caught the `ai-chats/` filename mismatch below and flagged uncovered branch-gap checks in `src/search/scorer.ts`, `src/search/recovery.ts`, and `src/search/normalize.ts` for `@tests`).
- **Kept out of worker scope:** `companies.csv` remained untouched; frozen contract/config files stayed read-only after `360f6b1`; no fabricated `ai-chats/` transcripts or scripted walkthrough prose were created; no `.agent/` directory was added.

---

## `ai-chats/` Export Guide & Walkthrough Talking Points

Place **real, complete, unedited exported chat transcripts** in `ai-chats/` using these exact 6 filenames (no PDFs, screenshots, summaries, or fabricated logs):

1. `ai-chats/01-requirements-and-constraints.md`
2. `ai-chats/02-search-engine-evaluation.md`
3. `ai-chats/03-ranking-and-normalization.md`
4. `ai-chats/04-ui-and-edge-cases.md`
5. `ai-chats/05-swarm-plan-and-ownership.md`
6. `ai-chats/06-verification-and-fixes.md`

### Suggested Talking Points for an Unscripted Walkthrough

- **Opening problem:** Why Indian corporate search breaks on naive fuzzy matching (former names colliding with live entities, near-twin CINs, bare `India` distinctions).
- **Live dataset audit:** `600` rows, `90` `old_name` rows (`66` core-name collisions), `8` identical `(name, state, status)` twin groups, `0` LLPINs/Dormant/`&`/Shree (tested via synthetic fixtures).
- **Demo sequence:** Exact/formatted CIN -> `Everline Foods Pvt Ltd` (Tier 4 former name) -> `Harbourly Electricals Private Limited` (Tier 3 strictly above Tier 4) -> `Chandika Textils` (Tier 7 typo rescue) -> `Manthan Logistics Private Limited` twins -> filter hide + `"Show all matches"` -> mobile drawer + copy feedback.
- **Architecture:** Build-time ingest, ESLint-enforced boundaries, frozen contracts, 1-line `LocalSearchAdapter` -> `ApiSearchAdapter` swap.
- **Honesty & tradeoffs:** Why custom scorer beat MiniSearch/Fuse.js/FlexSearch, why synthetic NIC descriptions were omitted, what verifiers caught, and what remains deferred.

---

## Quickstart

```bash
npm install
npm run dev
```

All scripts:

```bash
npm run data:build      # Rebuild src/generated/companies.corpus.json from companies.csv
npm run build           # Run data:build, typecheck (tsc --noEmit), and production vite build
npm run preview         # Preview dist/ locally
npm run typecheck       # Strict TypeScript check
npm run lint            # ESLint across src, scripts, tests (incl. module boundaries)
npm test                # Vitest unit & integration test suite
npm run test:coverage   # Vitest with v8 coverage (80% threshold on src/search/** & normalize-corpus.ts)
npm run test:e2e        # Playwright E2E across desktop Chromium & mobile 390x844
```
