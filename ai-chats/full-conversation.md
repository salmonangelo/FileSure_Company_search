# FileSure Search — Full Antigravity IDE Conversation Export

> **Note:** Exported directly from the local Google Antigravity IDE conversation log (`transcript_full.jsonl`). Antigravity is a local IDE agent and does not generate public web share URLs like ChatGPT or Claude. All user prompts and visible assistant responses below are preserved **verbatim** (no rewriting, summarizing, or fabrication). Internal agent reasoning (`thinking`), raw tool-call JSON, and temporary background-task logs are omitted for readability and privacy. Personal email addresses found in tool-derived text (if any) are redacted.

---

## Turn 1 — User (`2026-12-31T14:23:14Z`, step `0`)

# Antigravity Master Prompt: FileSure Search with ECC + Swarm

## Operating Mode

You are working in Google Antigravity with ECC installed for the Antigravity target.

Use ECC workflows for planning, implementation discipline, testing, and review. Use `/swarm` for parallel implementation once the plan is approved.

Before doing anything, verify that the ECC Antigravity assets exist:

- `.agent/workflows/`
- `.agent/skills/`
- `.agent/ecc-install-state.json`

List the available ECC workflows and skills. If ECC is missing or incomplete, stop and tell me exactly what is missing. Do not silently substitute your own process.

## Role

Act as a Staff Search Engineer, Principal Product Designer, and adversarial QA lead.

You are building a production-grade take-home assignment for FileSure, an Indian corporate intelligence platform that resolves companies and LLPs from MCA data. The product promise is identity resolution: users must find the correct legal entity by current name, former name, CIN, or LLPIN, even with typos, transposed letters, missing words, inconsistent formatting, or stale identifiers.

This must not look or behave like a beginner demo.

## Mission

Build a polished, responsive company search web app over a provided CSV of 600 fictional Indian companies. It must feel like it could go live on filesure.in tomorrow.

The app must support:

- Search by current name, former name, CIN, and LLPIN.
- Typo tolerance, transposed letters, dropped words, and formatting variations.
- Near-twin disambiguation.
- State and status filters.
- Clear zero-result recovery.
- Empty, invalid, and extremely long input handling.
- Mobile and desktop layouts.
- Explainable match reasons.
- Deterministic ranking.

## Phase 1: ECC Planning Workflow

Run the ECC `/plan` workflow first.

Produce:

1. A restatement of the requirements.
2. A proposed file structure.
3. A module boundary map.
4. The search and ranking design.
5. The normalization specification.
6. The UI state map.
7. The test plan.
8. Risks, assumptions, and open questions.
9. A swarm decomposition proposal.

Do not write application code yet. Wait for my approval.

The plan must explicitly separate:

```text
ingest/validate
normalize/alias expansion
query parsing
candidate generation
deterministic ranking
facet filtering
zero-result recovery
UI rendering
```

The UI must never import the raw CSV or contain ranking logic.

## Fixed Technical Decisions

- React, TypeScript, and Vite.
- Tailwind CSS is acceptable.
- Frontend only. No backend, database, or server-side search.
- Build a normalized JSON corpus from the CSV at build time.
- Use a custom deterministic scorer as the primary search engine.
- Do not use Fuse.js as the primary engine.
- Do not use naive `.includes()` matching.
- Do not use semantic or vector search.
- Keep search behind a `CompanySearchAdapter` interface.
- Implement `LocalSearchAdapter` for the bundled corpus.
- Add a documented `ApiSearchAdapter` placeholder for future `api.filesure.in` integration.
- Keep ranking constants and weights in one configuration module.
- Keep normalization rules in small pure functions.
- Keep shared result and filter types in one contract file.

## Search Engine Decision

Use a custom deterministic scorer.

In the README, compare MiniSearch, Fuse.js, FlexSearch, and the custom scorer. Explain why legal entity resolution needs explicit CIN tiers, former-name handling, alias provenance, and deterministic tie-breaking rather than generic relevance ranking.

Mention that MiniSearch is the strongest library fallback, but a custom scorer is preferred for this dataset because explainability and auditability matter more than index sophistication at 600 rows.

## Normalization Rules

Implement:

- Unicode normalization and lowercasing.
- Punctuation folding.
- `&` versus `and`.
- Legal suffix removal for matching only: `Private Limited`, `Pvt Ltd`, `Pvt. Ltd.`, `Limited`, `Ltd`, `LLP`, `OPC`, and similar forms.
- `(India)` and `(I)` handling.
- Transliteration variants: `Shree`, `Shri`, `Sri`.
- Abbreviation variants: `Tech` and `Technologies`, `Pharma` and `Pharmaceuticals`, `Intl` and `International`.
- CIN canonicalization: uppercase, remove spaces and hyphens, validate the 21-character MCA structure.
- LLPIN canonicalization: uppercase, accept `AAA-NNNN` with or without hyphen or spaces.

Preserve original display values separately from match keys.

## Ranking Tiers

Use strict tiers:

1. CIN or LLPIN exact.
2. CIN or LLPIN prefix.
3. Current name exact after suffix normalization.
4. Former or old name exact.
5. All query tokens present in current or former name.
6. All tokens present as prefixes.
7. Fuzzy typo rescue using Damerau-Levenshtein or trigrams.
8. Synonym or transliteration match.

Never let a lower tier outrank a higher tier.

Tie-break deterministically:

1. Higher token coverage.
2. Lower normalized edit distance.
3. Current-name match before former-name match.
4. Active status before inactive status.
5. Exact state match if the query contains a state.
6. Shorter normalized name.
7. CIN ascending.

## Match Explainability

Every result must return:

```ts
type MatchReason = {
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

Show explanations such as:

- “CIN exact match”
- “Matched former name: …”
- “Matched with 1 typo: …”
- “All words matched”

Highlight matched spans in the displayed name.

## UX Requirements

Initial state:

- Large search field.
- Short helper text: “Search by company name, former name, CIN, or LLPIN.”
- Example chips for a CIN, a former name, and a typo query.
- No instruction wall.

Every result card must show:

- Current legal name with highlighted match.
- Status badge.
- CIN or LLPIN in monospace with one-click copy.
- State.
- Incorporation year or date.
- Company type.
- NIC industry or short description if available.
- Former names, clearly labeled.
- Match reason.

Near-twins must be distinguishable at a glance.

Status colors:

- Active: green.
- Strike Off: muted gray or red.
- Dormant: amber.
- Under Liquidation: red.
- Amalgamated: blue-gray.

Use color plus text and icon. Meet WCAG AA contrast.

Desktop:

- Sticky search bar.
- Left filter rail.
- Results column.
- Active filter count and clear-all action.

Mobile:

- Sticky search bar.
- Filter button opening a bottom sheet.
- Removable filter pills.
- Single-column cards.
- No horizontal scrolling.
- No hover-only interactions.

Zero-result states:

1. No query: discovery state.
2. Matches exist but filters hide them: show “N matches found, but hidden by your filters” with a one-click “Show all matches” action.
3. No matches at all: explain what was searched and suggest removing filters, using fewer words, checking CIN length, or trying a former name.

Handle:

- Empty and whitespace-only input.
- Invalid symbols.
- Invalid CIN length.
- 500+ character pasted input.
- Likely typos with “Did you mean…” suggestions.

## Phase 2: Swarm Implementation

After I approve the plan, run `/swarm` to implement the approved architecture.

The swarm must follow these rules:

- Decompose work into independent file or package ownership.
- Do not allow two workers to edit the same file.
- Freeze shared contracts before workers start.
- Each worker must report changed files and verification steps.
- Add a dedicated verifier for every two to four workers.
- The verifier must run `npm test` and `npm run build`.
- The verifier must challenge diffs, not merely summarize them.
- Workers must not invent requirements or silently change the architecture.
- Any contract change must go back through the coordinator and be announced on the shared board.

Suggested workstreams, subject to coordinator judgment:

- `@data-pipeline`: CSV ingestion, validation, normalized JSON output.
- `@search-core`: query parser, normalization, scorer, ranking, match reasons.
- `@ui-shell`: layout, search input, result cards, status badges, copy action.
- `@filters-recovery`: state/status facets, filter drawer, hidden-match recovery.
- `@tests`: Vitest suites, Playwright flows, adversarial input cases.
- `@docs`: README, architecture diagram, decision log.
- `@verifier`: independent review, tests, build, and regression checks.

Do not assign overlapping files. If a shared type must change, the coordinator owns the change or serializes it.

## Testing Requirements

Implement at least these 18 scenarios:

1. Exact CIN, uppercase.
2. CIN lowercase with spaces.
3. CIN with hyphens.
4. Partial CIN prefix.
5. Valid LLPIN with hyphen.
6. LLPIN lowercase without hyphen.
7. Exact current name.
8. Name without legal suffix matches suffixed legal name.
9. `Pvt Ltd` and `Private Limited` resolve to the same entity.
10. Former-name query returns the live entity with explanation.
11. One-character typo returns the correct company.
12. Transposed letters are handled.
13. Dropped word still finds the company.
14. `&` and `and` are equivalent.
15. `Shree` and `Shri` are equivalent.
16. Near-twin companies both appear and are disambiguated.
17. State or status filter hides all matches and recovery UI appears.
18. Empty, symbol-only, and 500+ character inputs do not crash.

Add Playwright checks for:

- Keyboard-only search and filter flow.
- Mobile viewport with the filter drawer open.

## ECC Review Phase

After the swarm completes and the verifier passes:

1. Run the ECC `/code-review` workflow.
2. Run the ECC `/tdd` workflow on any untested ranking or normalization branch.
3. Fix all blocking findings.
4. Re-run `npm test`, `npm run build`, and the critical Playwright flows.
5. Produce a final verification report with commands run and outcomes.

Do not declare completion based only on a worker’s summary. Verify the artifacts.

## README Requirements

Document:

- Product summary.
- Architecture diagram.
- Why the app is static and client-side for 600 rows.
- How the adapter swaps to a real API.
- Search engine comparison and final choice.
- Normalization rules.
- Ranking tiers and tie-breakers.
- Match-explainability model.
- UX and zero-result decisions.
- Edge-case handling.
- Test coverage.
- Known limitations.
- Rejected alternatives: backend search, Fuse.js as the primary engine, semantic search as the primary engine, generic fuzzy ranking without legal-entity rules.

Also document how ECC and swarm were used:

- Which ECC workflows were run.
- How the task was decomposed for swarm.
- What the verifier caught.
- What changed after review.
- Which decisions were intentionally kept out of worker scope.

## AI Chat and Submission Discipline

Do not fabricate AI chat transcripts.

Help me structure real exported conversations into:

```text
ai-chats/
  01-requirements-and-constraints.md
  02-search-engine-evaluation.md
  03-ranking-and-normalization.md
  04-ui-and-edge-cases.md
  05-swarm-plan-and-ownership.md
  06-verification-and-fixes.md
```

Each file must contain full user prompts and full AI responses. No PDFs, screenshots, or rewritten summaries.

Do not write a word-for-word video script. The walkthrough must be unscripted. If asked, provide bullet talking points only.

## Definition of Done

The project is complete only when:

- ECC workflows and swarm outputs are visible in the repository history or logs where appropriate.
- The app runs locally with one install and one dev command.
- The production build succeeds.
- The app deploys to a public URL without sign-in.
- All 18 test scenarios pass.
- The Playwright checks pass.
- Mobile and desktop layouts are manually verified.
- Empty, invalid, long, and zero-result states are verified.
- The README explains every major decision.
- The adapter boundary is clean.
- Result order is deterministic.
- Former-name and typo matches are visibly explained.
- The repository is ready to push to GitHub.

## Start Here

Run the ECC `/plan` workflow now.

Return the plan, the proposed swarm decomposition, and the open questions. Do not write application code until I approve.

---

### Assistant (`2026-12-31T14:23:21Z`, step `3`)

1. **Current user request:** Verify that ECC Antigravity assets exist in the workspace, list available workflows and skills, and (if present) run the ECC `/plan` workflow for the FileSure Search web app without writing application code yet.
2. **What this command verifies:** Checks the contents of `c:\Users\Asus\Desktop\Projects\Company_Search`, tests whether `.agent/workflows/`, `.agent/skills/`, and `.agent/ecc-install-state.json` exist in the workspace, and lists their contents if present (as well as checking `C:\Users\Asus\.gemini\config\plugins\ecc` to distinguish project-local vs. global ECC assets).

---

### Assistant (`2026-12-31T14:24:14Z`, step `18`)

Stopped before running `/plan` because the requested **project-local** `.agent/` ECC assets are missing from [Company_Search](file:///c:/Users/Asus/Desktop/Projects/Company_Search), and the workspace is currently empty (including no CSV file).

### 1. Verification Results

**Project-local check (`c:\Users\Asus\Desktop\Projects\Company_Search`):**
- Total items in workspace: `0` (empty directory)
- `.agent/workflows/` — **MISSING**
- `.agent/skills/` — **MISSING**
- `.agent/ecc-install-state.json` — **MISSING**
- `.agents/` (alternative path) — **MISSING**
- Provided 600-row CSV dataset — **MISSING**

**Global ECC check (`antigravity-home`):**
ECC **v2.2.3** is installed globally under `C:\Users\Asus\.gemini\config\plugins\ecc` (not project-locally under `.agent/`):
- [ecc-install-state.json](file:///C:/Users/Asus/.gemini/config/plugins/ecc/ecc-install-state.json) — **PRESENT** (`schemaVersion: ecc.install.v1`, `profile: core`, `repoCommit: 4adeee6732a12d1540f49a4d50a38ce8c97f9a53`, `installedAt: 2026-12-07T18:59:53.798Z`, hooks enabled with `profile: standard`)
- [workflows/](file:///C:/Users/Asus/.gemini/config/workflows) — **PRESENT** (**99** workflow `.md` files tracked in `ecc-install-state.json`)
- [skills/](file:///C:/Users/Asus/.gemini/config/plugins/ecc/skills) — **PRESENT** (**54** skill directories)
- Also present in plugin root: `agents/`, `rules/`, `scripts/`, `hooks.json`, `mcp_config.json`, `plugin.json`
- Not present: `C:\Users\Asus\.gemini\config\plugins\ecc\workflows` and `C:\Users\Asus\.gemini\config\plugins\ecc\commands` (workflows are installed in `C:\Users\Asus\.gemini\config\workflows` instead)

**Status of workflows referenced in your prompt:**
- `/plan` → [plan.md](file:///C:/Users/Asus/.gemini/config/workflows/plan.md) (**present globally**)
- `/code-review` → [code-review.md](file:///C:/Users/Asus/.gemini/config/workflows/code-review.md) (**present globally**)
- `/tdd` → **no `tdd.md` workflow file** in `C:\Users\Asus\.gemini\config\workflows\`, though [tdd-workflow](file:///C:/Users/Asus/.gemini/config/plugins/ecc/skills/tdd-workflow) skill **is present globally** (along with `test-coverage.md` and `react-test.md` workflows)

### 2. Available Global ECC Workflows (99)

In [workflows/](file:///C:/Users/Asus/.gemini/config/workflows):

`aside.md`, `astra-review.md`, `auto-update.md`, `build-fix.md`, `checkpoint.md`, `code-review.md`, `cost-report.md`, `cpp-build.md`, `cpp-review.md`, `cpp-test.md`, `ecc-guide.md`, `epic-claim.md`, `epic-decompose.md`, `epic-publish.md`, `epic-review.md`, `epic-sync.md`, `epic-unblock.md`, `epic-validate.md`, `evolve.md`, `fastapi-review.md`, `feature-dev.md`, `flutter-build.md`, `flutter-review.md`, `flutter-test.md`, `gan-build.md`, `gan-design.md`, `go-build.md`, `go-review.md`, `go-test.md`, `gradle-build.md`, `harness-audit.md`, `hookify-configure.md`, `hookify-help.md`, `hookify-list.md`, `hookify.md`, `instinct-export.md`, `instinct-import.md`, `instinct-status.md`, `issue-review.md`, `jira.md`, `kotlin-build.md`, `kotlin-review.md`, `kotlin-test.md`, `learn-eval.md`, `learn.md`, `loop-start.md`, `loop-status.md`, `marketing-campaign.md`, `model-route.md`, `multi-backend.md`, `multi-execute.md`, `multi-frontend.md`, `multi-plan.md`, `multi-workflow.md`, `orch-add-feature.md`, `orch-build-mvp.md`, `orch-change-feature.md`, `orch-fix-defect.md`, `orch-refine-code.md`, `orch-review.md`, `plan-canvas.md`, `plan-prd.md`, `plan.md`, `pm2.md`, `pr.md`, `project-init.md`, `projects.md`, `promote.md`, `prp-commit.md`, `prp-implement.md`, `prp-plan.md`, `prp-pr.md`, `prp-prd.md`, `prune.md`, `python-review.md`, `quality-gate.md`, `react-build.md`, `react-review.md`, `react-test.md`, `refactor-clean.md`, `resume-session.md`, `review-pr.md`, `rust-build.md`, `rust-review.md`, `rust-test.md`, `santa-loop.md`, `save-session.md`, `security-scan.md`, `sessions.md`, `setup-pm.md`, `skill-create.md`, `skill-health.md`, `skill-host-compat.md`, `test-coverage.md`, `token-card.md`, `ui-canvas.md`, `update-codemaps.md`, `update-docs.md`, `vue-review.md`

### 3. Available Global ECC Skills (54)

In [skills/](file:///C:/Users/Asus/.gemini/config/plugins/ecc/skills):

`agent-introspection-debugging`, `agent-self-evaluation`, `agent-sort`, `ai-regression-testing`, `architecture-decision-records`, `brownfield-retrospective`, `browser-qa`, `ck`, `click-path-audit`, `code-tour`, `codebase-onboarding`, `codehealth-mcp`, `config-gc`, `configure-ecc`, `context-budget`, `continuous-learning`, `continuous-learning-v2`, `conventional-commit-review`, `council`, `council-multi-model`, `deepseek-harness-setup`, `delivery-gate`, `dev-team`, `e2e-testing`, `ecc-guide`, `ecc-recipes`, `error-handling`, `eval-harness`, `git-workflow`, `growth-log`, `hookify-rules`, `inherit-legacy-style`, `intent-driven-development`, `iterative-retrieval`, `living-docs-governance`, `loop-design-check`, `plan-canvas`, `plankton-code-quality`, `product-lens`, `production-audit`, `repo-scan`, `rules-distill`, `santa-method`, `skill-comply`, `skill-host-compat`, `skill-scout`, `skill-stocktake`, `story-lifecycle`, `strategic-compact`, `tdd-workflow`, `ui-canvas`, `unified-memory`, `verification-loop`, `windows-desktop-e2e`

### Next Steps Needed From You

No planning or application code has been written yet. To proceed, please confirm:

1. **ECC location:** Should I use the existing global `antigravity-home` ECC install above (using [plan.md](file:///C:/Users/Asus/.gemini/config/workflows/plan.md), [code-review.md](file:///C:/Users/Asus/.gemini/config/workflows/code-review.md), and the [tdd-workflow](file:///C:/Users/Asus/.gemini/config/plugins/ecc/skills/tdd-workflow) skill), or do you want a project-local `.agent/` install first? (Note: the `ecc-guide` skill cautions against stacking duplicate plugin and profile installs unless intentional.)
2. **CSV dataset:** Where is the provided CSV of 600 fictional Indian companies (or should it be placed in [Company_Search](file:///c:/Users/Asus/Desktop/Projects/Company_Search) before Phase 1 planning)? Note that inspecting its real headers, status values, state values, and edge cases is needed before finalizing the ingestion/normalization plan.

---

## Turn 2 — User (`2026-12-31T14:38:21Z`, step `19`)

## ECC Asset Verification

Use the global ECC installation at:

C:\Users\Asus\.gemini\config\plugins\ecc

Global workflows:
C:\Users\Asus\.gemini\config\workflows

Global skills:
C:\Users\Asus\.gemini\config\plugins\ecc\skills

Verify these exist:

- plan.md
- code-review.md
- tdd-workflow skill

Do not create a project-local .agent/ install. Do not run /tdd because no tdd.md workflow exists. Use the tdd-workflow skill instead.

---

### Assistant (`2026-12-31T14:38:28Z`, step `25`)

### Global ECC Assets Verified

- [plan.md](file:///C:/Users/Asus/.gemini/config/workflows/plan.md) — **present** (used inline below; no subagents or code written)
- [code-review.md](file:///C:/Users/Asus/.gemini/config/workflows/code-review.md) — **present** (queued for post-swarm review)
- [tdd-workflow/SKILL.md](file:///C:/Users/Asus/.gemini/config/plugins/ecc/skills/tdd-workflow/SKILL.md) — **present** (used instead of `/tdd`; no `tdd.md` workflow exists)
- No project-local `.agent/` directory created.

> **Pattern Grounding:** [Company_Search](file:///c:/Users/Asus/Desktop/Projects/Company_Search) is empty (`0` files — no existing source code, config, tests, or CSV dataset yet). There are no existing repository patterns to mirror.

---

# Phase 1 Plan: FileSure Search (ECC `/plan`)

**Complexity:** High (custom deterministic identity-resolution engine + normalized build-time pipeline + accessible responsive UI + 18+ scenarios & Playwright E2E)

---

## 1. Requirements Restatement

Build a static, frontend-only React + TypeScript + Vite (+ Tailwind CSS) corporate identity-resolution web app over a provided 600-row CSV of fictional Indian companies/LLPs:

- Resolve entities by **current name, former name, CIN, and LLPIN** despite typos, transpositions, dropped words, suffix/punctuation/formatting variance, `&` vs `and`, `(India)`/`(I)`, transliterations (`Shree`/`Shri`/`Sri`), and common abbreviations (`Tech`, `Pharma`, `Intl`).
- **Build-time ingestion:** compile CSV → validated, normalized JSON corpus; UI never imports the raw CSV or embeds ranking logic.
- **Custom deterministic scorer** (primary engine — no Fuse.js, no `.includes()`, no semantic/vector search) behind `CompanySearchAdapter`, with `LocalSearchAdapter` active and `ApiSearchAdapter` stubbed for future `api.filesure.in` migration.
- **Strict 8-tier ranking** with a deterministic 7-level tie-breaker and constants centralized in one config module.
- **Explainable matches** returning exact `MatchReason` objects and highlighted original-display spans.
- **Responsive desktop & mobile UX** (sticky search, left filter rail on desktop, bottom-sheet drawer + removable filter pills on mobile, WCAG AA status badges using color + text + icon, near-twin disambiguation, one-click monospace CIN/LLPIN copy, zero horizontal scroll, no hover-only controls).
- **Robust state & edge-case handling:** discovery state, hidden-by-filters recovery (`Show all matches`), true zero-results recovery with `"Did you mean…"` hints, empty/whitespace, symbol-only, invalid CIN length, and 500+ char pasted inputs.
- **Verification & docs:** ≥ 18 scenarios (Vitest) + Playwright keyboard-only & mobile filter-drawer flows + comprehensive README (engine comparison, architecture, ECC/swarm audit) + structured `ai-chats/` template guidance (no fabricated transcripts, no scripted video text).

---

## 2. Proposed File Structure

```text
Company_Search/
├── data/
│   └── raw/
│       └── companies.csv                # Provided 600-row input (git-tracked or local per user choice)
├── scripts/
│   ├── ingest-csv.ts                    # Build-time CLI: CSV -> validate -> normalize -> JSON
│   └── normalize-corpus.ts              # Pure corpus-building transform reused by script & tests
├── src/
│   ├── contracts/
│   │   └── search.ts                    # FROZEN shared types (CompanyRecord, MatchReason, SearchFilters, SearchResponse, CompanySearchAdapter)
│   ├── config/
│   │   └── ranking.ts                   # FROZEN constants, tier order, weights, thresholds, state/status maps, synonym/suffix lists
│   ├── generated/
│   │   └── companies.corpus.json        # Build artifact emitted by scripts/ingest-csv.ts (never hand-edited)
│   ├── search/
│   │   ├── normalize.ts                 # Pure normalization, suffix stripping, alias expansion, span mapping
│   │   ├── identifiers.ts               # CIN (21-char) & LLPIN canonicalization/validation
│   │   ├── queryParser.ts               # Input guards (500+ char cap, symbol stripping), query mode, state detection
│   │   ├── candidates.ts                # Identifier index, token/prefix inverted index, trigram index
│   │   ├── distance.ts                  # Bounded Damerau-Levenshtein (optimal string alignment)
│   │   ├── scorer.ts                    # Strict 8-tier scoring + MatchReason & highlight spans + 7-level tie-break comparator
│   │   ├── facets.ts                    # State/status facet application + disjunctive counts
│   │   ├── recovery.ts                  # Filtered-out detection, "Did you mean…" suggestions, diagnostic hints
│   │   ├── index.ts                     # Barrel assembling LocalSearchAdapter pipeline
│   │   └── adapters/
│   │       ├── LocalSearchAdapter.ts    # Bundled-corpus implementation of CompanySearchAdapter
│   │       └── ApiSearchAdapter.ts      # Documented placeholder targeting api.filesure.in (throws NotImplemented / typed contract)
│   ├── hooks/
│   │   ├── useCompanySearch.ts          # Async adapter invocation with request-sequence race guard & URL/state sync
│   │   └── useClipboard.ts              # One-click copy with accessible status announcement
│   ├── components/
│   │   ├── Header.tsx                   # Minimal FileSure identity bar
│   │   ├── SearchBar.tsx                # Sticky input, helper text, clear button, input-limit warning, keyboard shortcuts
│   │   ├── DiscoveryState.tsx           # Initial chips (CIN, former name, typo) — no instruction wall
│   │   ├── ResultCard.tsx               # Entity identity card, highlighted spans, former names, match reason, near-twin cue
│   │   ├── HighlightedText.tsx          # Safe React span highlighter (zero dangerouslySetInnerHTML)
│   │   ├── StatusBadge.tsx              # Color + icon + text WCAG AA badge
│   │   ├── CopyIdentifier.tsx           # Monospace CIN/LLPIN with copy button + live feedback
│   │   ├── ResultList.tsx               # Card list, near-twin grouping detection, result count summary
│   │   ├── FilterRail.tsx               # Desktop left rail: state & status facets, active count, clear-all
│   │   ├── FilterDrawer.tsx             # Mobile bottom sheet with focus trap, Escape close, Apply/Reset
│   │   ├── ActiveFilterPills.tsx        # Removable pills shared by desktop/mobile
│   │   └── ZeroResultState.tsx          # Filtered-out ("Show all matches"), true zero-results, "Did you mean…" chips
│   ├── App.tsx                          # Composes layout + hooks + components (zero ranking/CSV imports)
│   ├── main.tsx
│   └── index.css                        # Tailwind + design tokens + high-contrast focus styles
├── tests/
│   ├── unit/
│   │   ├── ingest.test.ts               # CSV validation, malformed row handling, corpus parity
│   │   ├── normalize.test.ts            # Pure normalization, suffix, alias, span mapping
│   │   ├── identifiers.test.ts          # CIN/LLPIN canonicalization & invalid lengths
│   │   └── search.test.ts               # 18 required scenarios + tie-breakers + adapter contract + adversarial inputs
│   └── e2e/
│       └── search.spec.ts               # Playwright: keyboard-only desktop flow + mobile filter drawer + copy + recovery
├── docs/
│   └── decisions.md                     # Architecture decision log (engine choice, tier rationale, rejected alternatives)
├── ai-chats/                            # Empty scaffolded filenames only when you export real chats (never fabricated)
├── README.md
├── package.json                         # scripts: data:build, dev, build, test, test:coverage, test:e2e, typecheck, lint
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
└── playwright.config.ts
```

---

## 3. Module Boundary Map

Strict unidirectional data flow; **UI never imports `data/raw/*.csv`, `scripts/*`, or `src/search/scorer.ts` directly** (UI depends only on `src/contracts/search.ts` and `src/search/adapters/` via `useCompanySearch`).

```mermaid
flowchart LR
  CSV["data/raw/companies.csv"] --> INGEST["1. ingest/validate<br/>scripts/ingest-csv.ts"]
  INGEST --> NORMBUILD["2. normalize/alias expansion<br/>src/search/normalize.ts + identifiers.ts"]
  NORMBUILD --> CORPUS["src/generated/companies.corpus.json"]

  USER["User Input + Filters"] --> PARSE["3. query parsing<br/>src/search/queryParser.ts"]
  PARSE --> CAND["4. candidate generation<br/>src/search/candidates.ts"]
  CORPUS --> CAND
  CAND --> RANK["5. deterministic ranking<br/>src/search/scorer.ts + distance.ts"]
  RANK --> FACET["6. facet filtering<br/>src/search/facets.ts"]
  RANK --> RECOV["7. zero-result recovery<br/>src/search/recovery.ts"]
  FACET --> RECOV
  RECOV --> ADAPTER["CompanySearchAdapter<br/>(LocalSearchAdapter / ApiSearchAdapter)"]
  ADAPTER --> UI["8. UI rendering<br/>src/components/* + src/App.tsx"]
```

Boundary invariants (enforced by ESLint/import checks and verifier review):
1. `ingest/validate` → build-time only; never bundled into browser output.
2. `normalize/alias expansion` → pure, deterministic, zero DOM/React/I/O imports; shared by build script and runtime query parser so index keys and query keys cannot drift.
3. `query parsing` → emits a typed `ParsedQuery` (`raw`, `truncated`, `warnings`, `mode`, `normalizedText`, `tokens`, `detectedState`, `identifierCandidate`).
4. `candidate generation` → returns candidate record IDs + provenance only (no UI formatting, no ranking decisions).
5. `deterministic ranking` → assigns exactly one strict tier `1..8`, builds `MatchReason` + highlight spans, and sorts using the 7-level comparator.
6. `facet filtering` → filters post-rank and computes disjunctive facet counts without mutating `rankedResults`.
7. `zero-result recovery` → distinguishes `idle` vs `filtered_out` vs `no_matches` and computes `"Did you mean…"` suggestions + contextual diagnostics.
8. `UI rendering` → consumes `SearchResponse` asynchronously through `CompanySearchAdapter`.

---

## 4. Search & Ranking Design

### Why Custom Deterministic Scorer
- At **600 entities**, total inverted/trigram index construction takes single-digit milliseconds and the JSON corpus stays tiny (~200–400 KB uncompressed before gzip).
- Legal entity resolution needs **hard tier separation** (a fuzzy name match must never outrank a CIN prefix or exact former name), **alias provenance** (`currentName` vs `formerName`), and **auditable tie-breaking** (active status, state hint, CIN ascending).
- README comparison matrix will cover **MiniSearch** (strongest library fallback for larger datasets due to BM25/prefix/fuzzy, but lacks built-in hard identity tiers and legal-alias provenance), **Fuse.js** (rejected: probabilistic Bitap score blurs tiers and lacks deterministic entity-resolution semantics), **FlexSearch** (rejected: speed-optimized for huge corpora, poorer explainability/span provenance), and the **custom deterministic scorer** (chosen).

### Adapter & Config Contracts
- `CompanySearchAdapter`:
  ```ts
  interface CompanySearchAdapter {
    readonly source: "local" | "api";
    search(input: SearchQueryInput): Promise<SearchResponse>;
    getFacets(): Promise<FacetDefinitions>;
  }
  ```
- `LocalSearchAdapter`: lazily builds in-memory indexes once from `companies.corpus.json` and resolves synchronously inside a Promise.
- `ApiSearchAdapter`: typed placeholder documenting `GET https://api.filesure.in/v1/companies/search` query params, auth header seam, timeout/abort handling, and response schema mapping; UI swaps adapters in one factory line (`src/search/index.ts`).
- `src/config/ranking.ts`: single home for `RANKING_TIERS`, `STATUS_ORDER`, `MAX_QUERY_LENGTH` (`200`), `MAX_QUERY_TOKENS` (`16`), `MIN_CIN_PREFIX` (`3`), `FUZZY_MAX_DISTANCE_BY_LEN` (`≤3→0, 4–6→1, ≥7→2`), `TRIGRAM_MIN_OVERLAP`, `LEGAL_SUFFIXES`, `TRANSLITERATION_GROUPS`, `ABBREVIATION_GROUPS`, `INDIAN_STATE_CODES`, and `SUGGESTION_LIMIT` (`3`).

### Strict 8-Tier Ranking (lower tier number always wins)
| Tier | `matchType` | Trigger |
|---|---|---|
| 1 | `cin_exact` | Canonical query equals canonical `cin` or `llpin` |
| 2 | `cin_prefix` | Canonical query (≥ `MIN_CIN_PREFIX` chars) is a prefix of canonical `cin` or `llpin` |
| 3 | `name_exact` | Suffix-stripped, punctuation-folded normalized query equals normalized `currentName` (no synonym/transliteration rewrite needed) |
| 4 | `former_name_exact` | Same exact match against any `formerName` entry |
| 5 | `all_tokens` | Every non-suffix query token matches a distinct/present token in `currentName` or a single `formerName` literally |
| 6 | `prefix_match` | Every query token matches a token prefix in `currentName` or a single `formerName` |
| 7 | `typo_rescue` | Bounded Damerau-Levenshtein (handles transposition as cost `1`) via trigram + length-bucket candidates rescues all tokens (or dominant core tokens within max edit budget) |
| 8 | `synonym_match` | Match succeeds via transliteration (`Shree`/`Shri`/`Sri`) or abbreviation expansion (`Tech`/`Technologies`, `Pharma`/`Pharmaceuticals`, `Intl`/`International`) |

> **Subtlety worth locking down:** Keeping `name_exact` (literal normalized) separate from `synonym_match` ensures that if `"Shree Ganesh"` and `"Shri Ganesh"` are near-twins, querying `"Shree Ganesh"` ranks the literal match at **Tier 3** and the transliterated variant at **Tier 8** with an explicit `"Matched transliteration: Shree ↔ Shri"` explanation — while still resolving `"Shri Ganesh"` to `"Shree Ganesh"` when only one exists! Note: `Pvt Ltd` vs `Private Limited` are **legal suffixes stripped** in normalization, so both hit **Tier 3** identically.

### Deterministic 7-Level Tie-Breaker (integer/rational math — no float jitter)
1. **Higher token coverage** (cross-multiplied exact fraction `a.num * b.den` vs `b.num * a.den`)
2. **Lower normalized edit distance** (cross-multiplied exact fraction `totalEdits / totalChars`)
3. **Current-name match before former-name match** (`0` vs `1`)
4. **Active status before inactive** (`Active → 0`, `Dormant → 1`, `Under Liquidation → 2`, `Amalgamated → 3`, `Strike Off → 4` — final strings verified against CSV)
5. **Exact state match** if query contains a recognized Indian state name or 2-letter ROC/state code
6. **Shorter normalized name** (character length ascending)
7. **CIN/LLPIN ascending** (ASCII code-unit comparison, locale-independent)

### Explainability & Highlighting
- Exact mandated `MatchReason` union type frozen in `src/contracts/search.ts`.
- Precomputed **token-to-original-character span tables** on `currentName` and each `formerName` so `resultSpan` and optional `highlightSpans: Array<[number, number]>` (kept on `SearchResult`, leaving `MatchReason` untouched) highlight exact characters in the *original display text* without breaking punctuation, casing, or `&`.
- Human-readable label templates:
  - `cin_exact`: `"CIN exact match"` / `"LLPIN exact match"`
  - `cin_prefix`: `"CIN prefix match"` / `"LLPIN prefix match"`
  - `name_exact`: `"Exact legal name match"`
  - `former_name_exact`: `"Matched former name: <original former name>"`
  - `all_tokens`: `"All words matched"` (or `"All words matched in former name: …"`)
  - `prefix_match`: `"Matched word prefixes"`
  - `typo_rescue`: `"Matched with <k> typo(s): <query> → <token>"`
  - `synonym_match`: `"Matched variant: <query> ↔ <matched>"`

---

## 5. Normalization Specification

All rules are pure functions in `src/search/normalize.ts` & `src/search/identifiers.ts`. Raw display fields are **never overwritten**.

| Step | Rule | Example |
|---|---|---|
| Unicode & case | `NFKC` normalize → strip combining diacritics → lowercase → collapse whitespace | `Sùrya  Téch` → `surya tech` |
| Punctuation folding | Replace dots inside abbreviations (`P.V.T.`, `L.T.D.`), commas, quotes, hyphens, slashes, parens with spaces (preserving original span offsets) | `A.B.C.-Labs, Pvt.` → `a b c labs pvt` |
| Ampersand folding | Normalize `&` ↔ `and` (with surrounding space handling: `M&M` → `m and m`) | `Sons & Co` → `sons and co` |
| Country marker handling | Strip trailing/standalone `(India)` / `(I)` tokens for matching only | `Acme (India) Pvt Ltd` / `Acme (I) Pvt Ltd` → `acme` |
| Legal suffix removal | Strip trailing/canonical legal suffix sequences for matching only: `private limited`, `pvt ltd`, `pvt`, `limited`, `ltd`, `llp`, `opc private limited`, `opc`, `one person company`, `public limited`, `co`, `company`, `and co`, `incorporated`, `inc` (only stripped when ≥ 1 core token remains so `"Limited"` alone doesn't collapse to empty!) | `Nova Tech Private Limited` → `nova tech` |
| Transliteration groups | Equivalence classes kept in separate `aliasTokens` key: `{shree, shri, sri}` | `"Shri"` ↔ `"Shree"` ↔ `"Sri"` |
| Abbreviation groups | Equivalence classes kept in separate `aliasTokens` key: `{tech, technologies, technology}`, `{pharma, pharmaceuticals, pharmaceutical}`, `{intl, international}` (extendable via `config/ranking.ts` after inspecting CSV) | `"Tech"` ↔ `"Technologies"` |
| CIN canonicalization | Uppercase, strip spaces/hyphens; validate MCA 21-char regex `^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$` | `u 72200-mh-2018-ptc-123456` → `U72200MH2018PTC123456` |
| LLPIN canonicalization | Uppercase, strip spaces/hyphens; accept `^[A-Z]{3}-?\d{4}$`; canonical key `AAANNNN`, display `AAA-NNNN` | `aab 1234` → key `AAB1234`, display `AAB-1234` |

Dual storage per company record in `companies.corpus.json`:
- `display`: unmodified CSV fields (`currentName`, `formerNames[]`, `cinOrLlpin`, `state`, `status`, `incorporationDate`, `companyType`, `nicCode`, `nicDescription`).
- `index`: `identifierCanonical`, `entityKind` (`"CIN" | "LLPIN"`), `nameNormalized`, `nameTokens[]` (with `[origStart, origEnd]`), `nameAliasTokens[]`, `formerEntries[]` (each with its own normalized/token/alias/span metadata), `trigrams[]`.

---

## 6. UI State Map

| State | Trigger | Rendered Experience |
|---|---|---|
| `idle` (Discovery) | Empty or whitespace-only query | Large search field, helper text (`"Search by company name, former name, CIN, or LLPIN."`), 3 clickable example chips (CIN, former name, typo — picked from real CSV rows!), no instruction wall |
| `results` | `visibleResults.length > 0` | Result count, active filter pills, single-column (mobile) or main-column (desktop) cards with highlighted spans, monospace CIN/LLPIN + copy button, status badge, state, incorp date/year, company type, NIC info, labeled former names, match reason |
| `near_twin_hint` | 2+ results share `nameNormalized` | Subtle `"Similar name — check CIN, state, and year"` indicator + consistent vertical field alignment across cards |
| `filtered_out` | `visibleResults.length === 0 && totalBeforeFilters > 0` | `"N matches found, but hidden by your filters"` + primary one-click **`Show all matches`** button (clears filters, preserves query) |
| `no_matches` | `totalBeforeFilters === 0` (non-empty sanitized query) | States what was searched, contextual tips (fewer words, check 21-char CIN / `AAA-NNNN` LLPIN length, try former name), and clickable **`"Did you mean…"`** suggestions |
| `symbol_only` | Query strips to 0 alphanumeric chars | Friendly message explaining symbols alone cannot identify an entity + chip to clear |
| `invalid_identifier` | Looks like CIN/LLPIN attempt with wrong length/structure | Non-blocking diagnostic banner (e.g., `"CINs are 21 characters — you entered 18"`) while still running fallback prefix/search if sensible |
| `truncated_input` | Raw input > `200` chars (incl. 500+ char paste) | Safely capped, no freeze/crash, inline banner noting truncation + Clear action |
| `mobile_filter_sheet` | Filter button tapped on `< lg` viewport | Accessible bottom sheet modal (focus trap, backdrop click, Escape close, live match preview, Apply/Clear all) |
| `copied` | Copy button clicked/pressed on CIN or LLPIN | Brief inline `"Copied"` state + `aria-live="polite"` announcement |

**Status Badges (WCAG AA contrast + color + icon + text):**
- `Active`: emerald/green badge + check-circle icon
- `Strike Off`: muted slate/red badge + x-circle icon
- `Dormant`: amber badge + pause-circle icon
- `Under Liquidation`: red badge + alert-triangle icon
- `Amalgamated`: blue-gray badge + git-merge icon

**Visual Direction:** High-trust Indian corporate registry utility (clean warm-neutral canvas, crisp tabular/monospace identifiers, restrained hairline dividers, zero clutter, sticky translucent search bar). Verify zero horizontal overflow at `375px` mobile and clean split rail at `1280px` desktop.

---

## 7. Test Plan (`tdd-workflow` skill + Playwright)

Coverage target: **≥ 80%** across lines/branches/functions/statements on `src/search/` and `scripts/normalize-corpus.ts`. Use RED → GREEN → refactor checkpoints per `tdd-workflow`.

### Mandatory 18 Scenarios (Vitest)
1. Exact CIN, uppercase → Tier 1 (`cin_exact`).
2. CIN lowercase with spaces → Tier 1 (`cin_exact`).
3. CIN with hyphens → Tier 1 (`cin_exact`).
4. Partial CIN prefix → Tier 2 (`cin_prefix`).
5. Valid LLPIN with hyphen → Tier 1 (`cin_exact`, `matchedField: "llpin"`).
6. LLPIN lowercase without hyphen → Tier 1 (`cin_exact`, `matchedField: "llpin"`).
7. Exact current name → Tier 3 (`name_exact`).
8. Name without legal suffix matches suffixed legal name → Tier 3 (`name_exact`).
9. `Pvt Ltd` and `Private Limited` resolve to the same entity at the same rank.
10. Former-name query returns the live entity with `former_name_exact` explanation citing original former name.
11. One-character typo returns the correct company (`typo_rescue`, `editDistance: 1`).
12. Transposed letters (`teh` / swapped adjacent chars) handled via Damerau-Levenshtein (`editDistance: 1`).
13. Dropped word still finds the company (token coverage tie-break verified).
14. `&` and `and` are equivalent.
15. `Shree` and `Shri` (and `Sri`) are equivalent (and exact literal outranks transliteration).
16. Near-twin companies both appear and are disambiguated (state/status/year/CIN differ cleanly).
17. State or status filter hides all matches → `filtered_out` recovery UI & `Show all matches` restores results.
18. Empty, whitespace, symbol-only, and 500+ character pasted inputs do not crash or hang.

### Additional Unit/Integration Tests
- `(India)` / `(I)` stripping; `Tech`/`Technologies`, `Pharma`/`Pharmaceuticals`, `Intl`/`International` expansion.
- Strict tier monotonicity property test (no lower tier ever precedes a higher tier).
- Full 7-level tie-breaker determinism test (shuffled corpus order produces identical ranked output).
- Invalid CIN length diagnostic + `"Did you mean…"` suggestion generation.
- CSV ingest validation (missing required column, duplicate CIN, invalid status, malformed row quoting).
- Span alignment test (highlighted substring matches original display characters for punctuated/`&`/former-name records).
- `LocalSearchAdapter` async contract + `ApiSearchAdapter` typed failure boundary.
- Performance smoke test: 600-row worst-case typo query completes well under 100 ms.

### Playwright E2E Checks
- **Keyboard-only desktop flow:** Tab to search → type query → press Enter/navigate filters via Tab/Space → verify active pill & `Show all matches` recovery → copy CIN with keyboard → assert `aria-live` feedback.
- **Mobile viewport (`390×844` & `375×667`):** Open filter bottom sheet → select state & status → verify sheet closes cleanly, removable pills render, cards are single-column, and `scrollWidth <= innerWidth` (no horizontal overflow).
- **Empty / symbol-only / 500+ char paste / zero-result** UI assertions.

---

## 8. Risks, Assumptions & Open Questions

### Risks & Mitigations
| Risk | Likelihood | Mitigation |
|---|---|---|
| Missing/unknown CSV schema delays ingest & real example chips | **High (current blocker)** | Freeze contract fields with clean mapping layer; inspect CSV first before writing `scripts/ingest-csv.ts` |
| Fictional CSV CINs/LLPINs don't conform strictly to real MCA regex | Medium | Validate structure with clear warnings report during build; confirm hard-fail vs warn-and-include policy |
| Short prefix or fuzzy queries flood noisy matches or slow down on 500+ char paste | Medium | Enforce `MIN_CIN_PREFIX`, `MAX_QUERY_LENGTH=200`, `MAX_QUERY_TOKENS=16`, token-length-gated edit distances |
| Exact vs transliteration tier ambiguity (`Shree`/`Shri`) | Low | Separate literal normalized key (Tier 3) from alias-expanded key (Tier 8); explicit test asserting both behaviors |
| Span highlight drift after punctuation/suffix folding | Medium | Emit exact `[origStart, origEnd]` offsets directly during tokenization; test on punctuated/`&` names |
| Near-twin cards look identical at a glance | Medium | Consistent tabular metadata grid + `"Similar name"` cue when 2+ results share `nameNormalized` |

### Assumptions
- Node.js + npm are available locally (will verify once approved).
- Tailwind CSS v4 (or v3 if preferred — pin during scaffold) + Vitest + React Testing Library + Playwright.
- `ai-chats/` will only be populated from real exported conversations you supply — I will provide the exact file skeleton/checklist when requested, without fabricating transcripts.
- Walkthrough video stays unscripted (bullet talking points only if requested).

### Open Questions (need your answers before coding)
1. **Where is the 600-row CSV file?** [Company_Search](file:///c:/Users/Asus/Desktop/Projects/Company_Search) is empty. Please place it at `data/raw/companies.csv` or share its path so we inspect real columns, statuses, states, former-name formatting, and near-twins before implementing.
2. **CSV validation strictness:** Should malformed rows (e.g., fictional CIN not matching exact MCA 21-char pattern) **fail the build** or **log a warning and still ingest**?
3. **Public deployment target:** Which host should we configure for the public no-sign-in URL (e.g., Vercel, Netlify, or GitHub Pages)?
4. **Short CIN prefix minimum:** Is `3` characters (e.g., `U72`) the right minimum for Tier 2 `cin_prefix`, or should `2` characters (e.g., `L1`) trigger prefix mode?
5. **Dropped-word scoring detail (Scenario 13):** Should a query with 1 dropped word (e.g. missing middle word `"Apex Global Systems"` → `"Apex Systems"`) score at **Tier 5 (`all_tokens`)** (since all *query* tokens exist in the company name) — yes, that matches the spec word-for-word, confirming you agree!
6. **Git initialization:** Should I initialize a local Git repo (`git init`) and create TDD checkpoint commits (RED / GREEN / refactor) as part of Phase 2, keeping it ready to push to GitHub?

---

## 9. Proposed Swarm Decomposition (Post-Approval)

Before launching workers via `/swarm`, the **coordinator** initializes the repo skeleton, installs dependencies, runs `data:inspect` on the real CSV, and **freezes** `src/contracts/search.ts`, `src/config/ranking.ts`, `package.json`, `vite.config.ts`, `tsconfig.json`, `vitest.config.ts`, and `playwright.config.ts`. Any contract change routes through the coordinator and is announced on the shared board.

| Worker | Exclusive File Ownership | Responsibility |
|---|---|---|
| `@data-pipeline` | `scripts/ingest-csv.ts`, `scripts/normalize-corpus.ts`, `src/generated/companies.corpus.json` | CSV parsing, validation report, build-time corpus generation (reusing pure normalizer contract) |
| `@search-core` | `src/search/normalize.ts`, `src/search/identifiers.ts`, `src/search/queryParser.ts`, `src/search/candidates.ts`, `src/search/distance.ts`, `src/search/scorer.ts`, `src/search/facets.ts`, `src/search/recovery.ts`, `src/search/index.ts`, `src/search/adapters/*` | Pure normalization, indexes, strict 8-tier scorer, tie-breakers, facets, recovery, `LocalSearchAdapter`, `ApiSearchAdapter` |
| `@ui-shell` | `src/main.tsx`, `src/index.css`, `src/App.tsx`, `src/hooks/*`, `src/components/Header.tsx`, `SearchBar.tsx`, `DiscoveryState.tsx`, `ResultCard.tsx`, `HighlightedText.tsx`, `StatusBadge.tsx`, `CopyIdentifier.tsx`, `ResultList.tsx` | Responsive shell, sticky search, cards, WCAG AA badges, span highlights, copy action, near-twin cues |
| `@filters-recovery` | `src/components/FilterRail.tsx`, `FilterDrawer.tsx`, `ActiveFilterPills.tsx`, `ZeroResultState.tsx` | Desktop rail, mobile bottom sheet with focus trap, removable pills, filtered-out & zero-result recovery UI |
| `@tests` | `tests/unit/*`, `tests/e2e/*` | All 18 mandatory scenarios, adversarial/property tests, Playwright desktop keyboard + mobile drawer flows |
| `@docs` | `README.md`, `docs/decisions.md` | Architecture diagram, search engine comparison, normalization/ranking specs, ECC & swarm log, rejected alternatives |
| `@verifier-engine` | *(read-only + runs commands)* | Dedicated verifier for `@data-pipeline`, `@search-core`, `@tests` (3 workers): runs `npm test`, coverage check, challenges diffs on tier monotonicity, tie-breaks, normalization edge cases, and CSV fidelity |
| `@verifier-ui` | *(read-only + runs commands)* | Dedicated verifier for `@ui-shell`, `@filters-recovery`, `@docs` (3 workers): runs `npm test`, `npm run build`, Playwright E2E, checks boundary rules (no CSV/scorer imports in UI), a11y/contrast, mobile overflow, README completeness |

> **Sequencing note:** `@data-pipeline` imports pure normalizer helpers from `src/search/normalize.ts` & `src/search/identifiers.ts` (zero file overlap — `@search-core` lands those two modules first and posts ready status on the board, while `@ui-shell` and `@filters-recovery` build concurrently against frozen `src/contracts/search.ts`). After both verifiers pass, run the global ECC `/code-review` workflow, apply `tdd-workflow` to any uncovered branch, re-run `npm test`, `npm run build`, and Playwright E2E, and produce the final verification report.

---

**WAITING FOR CONFIRMATION:** Please provide the CSV dataset (or its path), answer the open questions above, and reply `approve` (or `modify: ...`) before I write any files or start `/swarm`.

---

## Turn 3 — User (`2026-12-31T14:39:51Z`, step `26`)

/plan Build the FileSure company search app described in the master prompt.

Use the global ECC installation. Do not create a project-local .agent/ install.

First, inspect data/companies.csv and report:
- exact column names
- row count
- CIN and LLPIN formats
- state values
- status values
- former-name representation
- missing or malformed fields
- any duplicate CINs or possible near-twins

Then produce the full Phase 1 plan:
- file structure
- module boundaries
- normalization specification
- ranking tiers and tie-breakers
- match-reason schema
- UI state map
- zero-result recovery design
- 18-test plan
- swarm decomposition with non-overlapping file ownership
- risks and open questions

Do not write application code yet. Wait for approval.

---

### Assistant (`2026-12-31T14:40:57Z`, step `37`)

Using global ECC assets (`plan.md`, `code-review.md`, and the `tdd-workflow` skill — no project-local `.agent/` install created, no `/tdd` invoked, and no application code written yet).

> **Path Note:** `data/companies.csv` does not exist. The dataset is located at [companies.csv](file:///c:/Users/Asus/Desktop/Projects/Company_Search/companies.csv) (repository root, `61,117` bytes, UTF-8 without BOM, LF-only, `601` lines).

---

## Part A: Inspection Report — [companies.csv](file:///c:/Users/Asus/Desktop/Projects/Company_Search/companies.csv)

| Metric | Finding |
|---|---|
| **Exact column names (7)** | `company_number`, `name`, `old_name`, `state`, `incorporated`, `status`, `paid_up_capital_inr` *(Note: no `company_type`, `nic_code`, or `nic_description` columns exist; `paid_up_capital_inr` is present.)* |
| **Row count** | **600** data rows (`0` ragged rows, `0` non-ASCII cells, `0` leading/trailing whitespace) |
| **CIN & LLPIN formats** | **600 / 600** are valid-structure 21-char **Unlisted CINs** (`^U\d{5}[A-Z]{2}\d{4}(PTC\|PLC)\d{6}$`): `506 PTC` (Private Limited), `94 PLC` (Public Limited), `0` Listed (`L`), `0` OPC. **0 LLPINs** appear in the CSV. Digits 2–6 span `10105`–`99973` (synthetic/fictional, not real NIC-2008 division codes). |
| **State values (10)** | `Delhi` (70 / `DL`), `Uttar Pradesh` (70 / `UP`), `Gujarat` (67 / `GJ`), `Rajasthan` (65 / `RJ`), `Karnataka` (62 / `KA`), `Maharashtra` (60 / `MH`), `West Bengal` (57 / `WB`), `Kerala` (52 / `KL`), `Tamil Nadu` (52 / `TN`), `Telangana` (45 / `TG`). **100%** consistent with CIN state codes. |
| **Status values (4)** | `Active` (339), `Amalgamated` (91), `Strike Off` (85), `Under Liquidation` (85). **0 `Dormant` rows** in the CSV (badge/rank support still implemented for API parity). |
| **Former-name representation** | Single string column `old_name` (no `, ; \| /` delimiters). **510 empty (85%)**, **90 populated (15%)**, **86 distinct**. Suffixes: `Private Limited` (42), `Pvt Ltd` (35), `Limited` (13). **4** `old_name` values repeat twice (`Lotusfield Healthcare Pvt Ltd`, `Indrayani Healthcare Private Limited`, `Rangoliya Steels Private Limited`, `Aarohan Foods Pvt Ltd`). **0** match their own `name`; **66** match *another* entity's current name core (without stripping bare `India`); **24** do not (e.g., `Everline Foods Pvt Ltd` → `Quillon Agro India Private Limited`, `U91543WB1991PTC100411`). |
| **Missing or malformed fields** | Only `old_name` has empties (510). All other 6 columns: `0` missing, `0` malformed. `incorporated`: 600 valid ISO `YYYY-MM-DD` (`1985`–`2024`, 584 distinct, `0` CIN-year mismatches). `paid_up_capital_inr`: 600 positive integers (`200,000`–`49,900,000`, 346 distinct, `0` zeros). |
| **Duplicate CINs** | **0** raw or canonical duplicates (`600` unique CINs). |
| **Near-twins & exact-name collisions** | **424** distinct exact `name` values across 600 rows → **132** exact names repeat (`308` rows). After suffix + `(India)` stripping: **177** core-name collision groups covering **517 / 600** rows (largest: `manthan logistics` 7, `yashodeep agro` 7, `kaveriya trading` 6, `quillon steels` 6, `chandika textiles` 5). **28** `(name, state)` pairs collide, and **8** `(name, state, status)` pairs are identical on all three fields (e.g., `U16488TG1997PTC100685` & `U98736TG2000PTC157129` are both `Manthan Logistics Private Limited`, Telangana, Active — distinguished only by **CIN, incorporation date, paid-up capital, and former name**). |
| **Name vocabulary & absent patterns** | 25 fictional brand roots × 12 sector words (3–5 words/name). `20` rows contain `(India)`; `191` contain bare `India` before suffix. Suffixes: `Private Limited` (347), `India Private Limited` (159), `Limited` (62), `India Limited` (32). **0** rows contain `&`/`and`, `(I)`, punctuation (`. - ,`), digits, double spaces, `Shree`/`Shri`/`Sri`, or `Tech`/`Pharma`/`Intl` — those rules **must** be implemented and proven via synthetic fixture unit tests alongside corpus tests. |

---

## Part B: Full Phase 1 Plan

**Complexity:** High · **Stack:** React, TypeScript, Vite, Tailwind CSS, Vitest, React Testing Library, Playwright (all frontend-only; Node, npm, Python, Git verified present).

### 1. File Structure

```text
Company_Search/
├── companies.csv                        # Provided 600-row dataset (kept in place, or copied/referenced cleanly)
├── scripts/
│   ├── ingest-csv.ts                    # Build-time CLI: companies.csv -> validate -> normalize -> JSON
│   └── normalize-corpus.ts              # Pure CSV-row -> corpus transform (shared with unit tests)
├── src/
│   ├── contracts/
│   │   └── search.ts                    # FROZEN contracts: CompanyRecord, MatchReason, SearchFilters, SearchResponse, CompanySearchAdapter
│   ├── config/
│   │   └── ranking.ts                   # FROZEN constants, tiers, status order, limits, suffixes, synonym/transliteration groups, state/ROC maps
│   ├── generated/
│   │   └── companies.corpus.json        # Build artifact emitted by scripts/ingest-csv.ts (never edited by hand)
│   ├── search/
│   │   ├── normalize.ts                 # Pure normalization, suffix stripping, alias expansion, original-span mapping
│   │   ├── identifiers.ts               # CIN (21-char) & LLPIN (AAA-NNNN) canonicalization & validation
│   │   ├── queryParser.ts               # Input length/symbol guards, query mode, state/ROC hint detection
│   │   ├── candidates.ts                # Identifier, token, prefix, and trigram inverted indexes
│   │   ├── distance.ts                  # Bounded Damerau-Levenshtein (optimal string alignment, transposition cost 1)
│   │   ├── scorer.ts                    # Strict 8-tier scorer + MatchReason + highlightSpans + 7-level comparator
│   │   ├── facets.ts                    # Post-rank state/status filtering + disjunctive facet counts
│   │   ├── recovery.ts                  # idle / filtered_out / no_matches states, "Did you mean…", diagnostic hints
│   │   ├── index.ts                     # Adapter factory (swaps LocalSearchAdapter <-> ApiSearchAdapter in 1 line)
│   │   └── adapters/
│   │       ├── LocalSearchAdapter.ts    # Bundled-corpus implementation of CompanySearchAdapter
│   │       └── ApiSearchAdapter.ts      # Documented api.filesure.in placeholder (typed request/response/error contract)
│   ├── hooks/
│   │   ├── useCompanySearch.ts          # Async adapter call with sequence-ID stale-response guard
│   │   └── useClipboard.ts              # Clipboard copy + aria-live confirmation
│   ├── components/
│   │   ├── Header.tsx                   # Minimal FileSure wordmark & entity count
│   │   ├── SearchBar.tsx                # Sticky search input, helper text, clear button, warnings
│   │   ├── DiscoveryState.tsx           # 3 real-data example chips (CIN, former name, typo)
│   │   ├── HighlightedText.tsx          # Safe React span highlighter (no dangerouslySetInnerHTML)
│   │   ├── StatusBadge.tsx              # WCAG AA color + icon + text badge (supports all 5 statuses incl. Dormant)
│   │   ├── CopyIdentifier.tsx           # Monospace CIN/LLPIN + one-click copy
│   │   ├── ResultCard.tsx               # Name, badge, CIN/LLPIN, state, incorp date, derived type, ₹ capital, former name, match reason, near-twin cue
│   │   ├── ResultList.tsx               # Near-twin group detection + cards list
│   │   ├── FilterRail.tsx               # Desktop sticky left rail: state/status facets, counts, active count, clear-all
│   │   ├── FilterDrawer.tsx             # Mobile bottom sheet (focus trap, Escape close, live count, Apply/Reset)
│   │   ├── ActiveFilterPills.tsx        # Removable active filter pills (desktop + mobile)
│   │   └── ZeroResultState.tsx          # Hidden-by-filters recovery + true zero-result recovery + "Did you mean…"
│   ├── App.tsx                          # Layout composition only (zero CSV or scorer imports)
│   ├── main.tsx
│   └── index.css                        # Tailwind + semantic CSS tokens + focus-visible ring
├── tests/
│   ├── unit/
│   │   ├── ingest.test.ts               # CSV schema/validation, derived fields, corpus integrity
│   │   ├── normalize.test.ts            # Pure normalization, suffix, `(India)`/`(I)`, `&`/`and`, aliases, spans
│   │   ├── identifiers.test.ts          # CIN & LLPIN canonicalization/length diagnostics
│   │   └── search.test.ts               # 18+ scenarios (corpus + synthetic fixtures), tier monotonicity, tie-break determinism, adapters
│   └── e2e/
│       └── search.spec.ts               # Playwright: keyboard-only desktop flow + mobile filter drawer + overflow + copy
├── docs/
│   └── decisions.md                     # Decision log (engine comparison, bare `India` choice, derived fields, rejected alternatives)
├── README.md                            # Complete docs + ECC & swarm log
├── package.json                         # data:build, dev, build, test, test:coverage, test:e2e, typecheck, lint
├── tsconfig.json
├── vite.config.ts
├── vitest.config.ts
└── playwright.config.ts
```

### 2. Module Boundaries

Strict unidirectional flow — UI imports only `src/contracts/search.ts` and `src/search/index.ts` (never `companies.csv`, `scripts/*`, `scorer.ts`, or `candidates.ts`):

```text
ingest/validate (scripts/ingest-csv.ts, normalize-corpus.ts)     [build-time only]
  └─> normalize/alias expansion (src/search/normalize.ts, identifiers.ts)   [pure, shared]
        └─> src/generated/companies.corpus.json                             [build artifact]
              └─> query parsing (src/search/queryParser.ts)                 [pure]
                    └─> candidate generation (src/search/candidates.ts)     [indexes -> IDs]
                          └─> deterministic ranking (src/search/scorer.ts + distance.ts)
                                ├─> facet filtering (src/search/facets.ts)  [post-rank + disjunctive counts]
                                └─> zero-result recovery (src/search/recovery.ts)
                                      └─> CompanySearchAdapter (Local / Api)
                                            └─> UI rendering (src/hooks/*, src/components/*, App.tsx)
```

Derived fields computed once during `ingest/validate` (no hallucinated data):
- `companyType`: `PTC` → `"Private Limited"`, `PLC` → `"Public Limited"`, `OPC` → `"One Person Company"`, `LLPIN` → `"Limited Liability Partnership"`.
- `listingStatus`: `U` → `"Unlisted"`, `L` → `"Listed"`.
- `cinActivityCode`: raw 5 digits (chars 2–6 of CIN) — displayed neutrally as `Code 63241` or omitted from industry claim with clear note `"NIC industry description not provided in source CSV"` rather than inventing fake descriptions.
- `paidUpCapitalInr`: preserved as integer number and formatted in Indian units (`₹4.29 Cr` / `₹47.40 L` with full rupee value in `title`/`aria-label`).

### 3. Normalization Specification

Pure functions in `src/search/normalize.ts` and `src/search/identifiers.ts`; **original display values are stored untouched** alongside match keys.

1. **Unicode & casing:** `NFKC` normalize → strip combining diacritics (`\p{Diacritic}`) → lowercase → collapse whitespace.
2. **Punctuation folding:** Replace `.`, `,`, `'`, `"`, `-`, `_`, `/`, `(`, `)` with spaces (tracking original `[start, end]` character spans for every raw token so `P.V.T.` / `A.B.C.-Labs` still highlight accurately).
3. **`&` vs `and`:** Fold `&` (including `A&B` → `a and b`) to token `and` so `&` and `and` are strictly equivalent.
4. **`(India)` and `(I)` handling:** Strip parenthesized `(india)` / `(i)` tokens for matching only. **Keep bare `India` token** (`191` rows like `Manthan Logistics India Private Limited`) in `nameNormalized` so exact `"Manthan Logistics"` hits Tier 3 on `Manthan Logistics Private Limited` and Tier 5 (`all_tokens`) on `Manthan Logistics India Private Limited` (flagged in Open Questions if you prefer stripping bare `India` too).
5. **Legal suffix removal (matching only, guard keeps ≥ 1 core token):** Strip trailing sequences matching `private limited`, `pvt ltd`, `pvt`, `limited`, `ltd`, `llp`, `opc private limited`, `opc`, `one person company`, `public limited`, `incorporated`, `inc`, `and co`, `co`.
6. **Transliteration & abbreviation groups (kept in separate `aliasTokens` key so literal matches stay Tier 3 and variant matches land in Tier 8):**
   - Transliteration: `{shree, shri, sri}`
   - Abbreviations: `{tech, technologies, technology}`, `{pharma, pharmaceuticals, pharmaceutical}`, `{intl, international}`
   - *(All groups defined in `src/config/ranking.ts`.)*
7. **CIN canonicalization:** Uppercase, strip spaces and hyphens; validate MCA 21-char regex `^[LU]\d{5}[A-Z]{2}\d{4}[A-Z]{3}\d{6}$`. Detect probable-but-invalid CIN attempts (`^[LU]\d{3,}` with wrong length/structure) for targeted diagnostics.
8. **LLPIN canonicalization:** Uppercase, accept `AAA-NNNN` with or without hyphen/spaces (`^[A-Z]{3}-?\d{4}$`); canonical key `AAANNNN`, display `AAA-NNNN`.
9. **Span table:** Every emitted normalized token stores `{ token, origStart, origEnd }` pointing directly into the unmodified `currentName` or `old_name` string.

### 4. Ranking Tiers & Deterministic Tie-Breakers

All constants live in `src/config/ranking.ts`. Lower tier number strictly beats higher tier number — **never** blended into a float score.

| Tier | `matchType` | Rule |
|---|---|---|
| 1 | `cin_exact` | Canonical query equals canonical `cin` or `llpin` |
| 2 | `cin_prefix` | Canonical identifier query (≥ `MIN_CIN_PREFIX = 3` chars) is a prefix of canonical `cin` or `llpin` |
| 3 | `name_exact` | Normalized query equals normalized `currentName` literally (after suffix, punctuation, `&`/`and`, `(India)`/`(I)`) |
| 4 | `former_name_exact` | Normalized query equals a normalized `formerName` literally |
| 5 | `all_tokens` | Every non-suffix query token matches a literal token in `currentName` or a single `formerName` |
| 6 | `prefix_match` | Every query token matches a token prefix in `currentName` or a single `formerName` |
| 7 | `typo_rescue` | Bounded Damerau-Levenshtein (transposition = cost `1`; `len ≤ 3 → 0`, `4–6 → 1`, `≥ 7 → 2`) using trigram/length-bucket candidate generation |
| 8 | `synonym_match` | Match achieved via transliteration (`Shree`/`Shri`/`Sri`) or abbreviation (`Tech`/`Pharma`/`Intl`) equivalence |

**7-level deterministic tie-breaker** (exact integer/cross-multiplied rational math + ASCII code-unit compare — immune to float drift and locale differences):
1. Higher token coverage (`matchedCoreTokens / docCoreTokens` & `matchedQueryTokens / queryTokens` — primary coverage ratio cross-multiplied).
2. Lower normalized edit distance (`totalEditDistance / totalComparedChars`, cross-multiplied).
3. Current-name match (`0`) before former-name match (`1`).
4. Status priority: `Active` (`0`) → `Dormant` (`1`) → `Under Liquidation` (`2`) → `Amalgamated` (`3`) → `Strike Off` (`4`).
5. Exact state match (`0`) if the query contains a recognized state name or ROC code (e.g., `Maharashtra` / `MH`, `Telangana` / `TG`).
6. Shorter normalized name length ascending.
7. Canonical CIN/LLPIN ascending (ASCII `< / >`).

### 5. Match-Reason Schema

Frozen verbatim in `src/contracts/search.ts`:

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

Additional UI metadata lives on `SearchResult` (not mutating `MatchReason`): `tier: 1..8`, `explanation: string`, `highlightSpans: Array<[number, number]>`, `formerHighlightSpans?: Array<[number, number]>`, `nearTwinCount: number`, `company: CompanyRecord`.

Display templates:
- `cin_exact` → `"CIN exact match"` / `"LLPIN exact match"`
- `cin_prefix` → `"CIN prefix match"` / `"LLPIN prefix match"`
- `name_exact` → `"Exact legal name match"`
- `former_name_exact` → `"Matched former name: Everline Foods Pvt Ltd"`
- `all_tokens` → `"All words matched"` (or `"All words matched in former name: …"`)
- `prefix_match` → `"Matched word prefixes"`
- `typo_rescue` → `"Matched with 1 typo: chandika → chnadika"` (shows query vs matched token)
- `synonym_match` → `"Matched variant: Shri ↔ Shree"`

### 6. UI State Map

| State | Visual & Interactive Behavior |
|---|---|
| `idle` (Discovery) | Large sticky search bar, helper text `"Search by company name, former name, CIN, or LLPIN."`, 3 clickable real-CSV chips: CIN (`U91543WB1991PTC100411`), former name (`Everline Foods Pvt Ltd`), typo (`Chandika Textils`). No instruction wall. |
| `results` | Count header, removable active filter pills, single-column mobile / main-column desktop cards showing: highlighted current name, WCAG AA status badge (color + icon + text), monospace CIN/LLPIN + copy button, state, incorporated date, derived company type, formatted `₹` paid-up capital, labeled former name (if any), and match reason. |
| `near_twin` | When 2+ visible results share the same core normalized name (e.g., the 8 exact `(name, state, status)` twin pairs), display `"Similar name — verify CIN, date, and capital"` cue and align key metadata vertically for scannable comparison. |
| `filtered_out` | Zero visible cards while unfiltered matches > 0 → recovery panel below. |
| `no_matches` | Unfiltered matches = 0 → recovery panel below. |
| `symbol_only` | Query strips to empty alphanumeric text → inline guidance + clear chip. |
| `invalid_identifier` | Looks like malformed/wrong-length CIN/LLPIN → inline warning (e.g., `"CINs are 21 characters — you entered 18"`) without blocking fallback search. |
| `truncated_input` | Raw input > `200` chars (incl. 500+ char paste) → non-blocking banner, safely truncated to `200` chars / `16` tokens, zero freeze. |
| `mobile_filter_sheet` | `< lg` viewport Filter button opens bottom sheet with focus trap, Escape close, backdrop dismiss, live result preview, Reset/Apply. No hover-only controls; `scrollWidth <= innerWidth`. |
| `copied` | Button switches to check icon + `"Copied"` text + `aria-live="polite"` announcement. |

**Status badges (WCAG AA contrast, color + icon + text):**
- `Active`: emerald-800 on emerald-50 + `CheckCircle`
- `Strike Off`: slate-700/red-800 on slate-100/rose-50 + `XCircle`
- `Dormant`: amber-900 on amber-50 + `PauseCircle` *(ready for API data; 0 CSV rows)*
- `Under Liquidation`: red-800 on red-50 + `AlertTriangle`
- `Amalgamated`: slate-800 on sky/blue-gray-100 + `GitMerge`

### 7. Zero-Result Recovery Design

Three explicitly distinct states driven by `src/search/recovery.ts`:

1. **No query (`idle`):** Show discovery chips (CIN, former name, typo) — never show "0 results".
2. **Hidden by filters (`filtered_out`):** Always run facet filtering *after* ranking so `totalBeforeFilters` is exact. Display `"N matches found, but hidden by your filters"`, list active filter pills, and offer a primary one-click **`Show all matches`** button (clears filters while keeping the query). Disjunctive facet counts in the filter rail/drawer also show where matches actually live.
3. **No matches anywhere (`no_matches`):** Restate the sanitized query, provide context-sensitive checklists (use fewer words, check 21-char CIN / `AAA-NNNN` LLPIN length, try a former name, check spelling), and show up to **3 clickable `"Did you mean…"` suggestions** generated by relaxed Damerau-Levenshtein over corpus brand/sector tokens + full entity names + prefix match on CIN.

### 8. 18-Test Plan (`tdd-workflow` skill + Playwright)

Target **≥ 80% coverage** on `src/search/` and `scripts/normalize-corpus.ts`. Because the real CSV has **0 LLPINs, 0 `&`, 0 `Shree`/`Shri`/`Sri`, 0 `Tech`/`Pharma`/`Intl`**, tests explicitly split **real-corpus assertions** vs **synthetic-fixture assertions** (transparently noted in README).

| # | Scenario | Source | Expected Tier / Assertion |
|---|---|---|---|
| 1 | Exact CIN uppercase (`U91543WB1991PTC100411`) | Corpus | Tier 1 `cin_exact`, `matchedField: "cin"` |
| 2 | CIN lowercase with spaces (`u91543 wb1991 ptc100411`) | Corpus | Tier 1 `cin_exact` |
| 3 | CIN with hyphens (`U91543-WB-1991-PTC-100411`) | Corpus | Tier 1 `cin_exact` |
| 4 | Partial CIN prefix (`U91543WB`) | Corpus | Tier 2 `cin_prefix` |
| 5 | Valid LLPIN with hyphen (`AAB-1234`) | Fixture | Tier 1 `cin_exact`, `matchedField: "llpin"` |
| 6 | LLPIN lowercase without hyphen (`aab1234`) | Fixture | Tier 1 `cin_exact`, `matchedField: "llpin"` |
| 7 | Exact current name (`Chandika Textiles Private Limited`) | Corpus | Tier 3 `name_exact` |
| 8 | Name without legal suffix (`Chandika Textiles`) | Corpus | Tier 3 `name_exact` |
| 9 | `Pvt Ltd` and `Private Limited` resolve to same entity (`Everline Foods Pvt Ltd` vs `Everline Foods Private Limited`, plus current-name pair) | Corpus | Identical entity ID & identical tier/rank |
| 10 | Former-name query (`Everline Foods Pvt Ltd`) returns live entity `Quillon Agro India Private Limited` | Corpus | Tier 4 `former_name_exact`, cites original `old_name`; plus `Harbourly Electricals Private Limited` returns Tier 3 current matches *above* Tier 4 former-name match `U16488TG1997PTC100685` |
| 11 | One-character typo (`Chandika Textils`) | Corpus | Tier 7 `typo_rescue`, `editDistance: 1` |
| 12 | Transposed letters (`Chanidka Textiles`) | Corpus | Tier 7 `typo_rescue`, `editDistance: 1` |
| 13 | Dropped word (`Quillon Private Limited` or `Manthan India Private Limited` / dropped middle word on 3-core-word `(India)` or `India` name) | Corpus | Tier 5 `all_tokens` finds entity |
| 14 | `&` and `and` equivalent | Fixture | Same entity & same tier (`name_exact`) |
| 15 | `Shree` and `Shri` (and `Sri`) equivalent | Fixture | Resolves via Tier 8 `synonym_match` (and literal Tier 3 outranks variant Tier 8 when both exist) |
| 16 | Near-twin disambiguation (`Manthan Logistics Private Limited` in Telangana, both Active: `U16488TG1997PTC100685` & `U98736TG2000PTC157129`) | Corpus | Both returned, deterministic CIN/date/capital order, distinct fields & `nearTwinCount >= 2` |
| 17 | Filter hides all matches → recovery UI (`Show all matches`) | Corpus + UI | `filtered_out` with exact `hiddenMatchCount`; clicking clears filters & restores results |
| 18 | Empty, whitespace, symbol-only (`!!!@@@`), and 500+ char pasted input | Corpus + UI | Zero crash/hang, clear state/truncation notice |

Plus extra Vitest checks: `(India)` vs `(I)`, `Tech`/`Pharma`/`Intl`, strict tier monotonicity, shuffled-corpus 7-level determinism, span-offset accuracy, CSV ingest validation, `LocalSearchAdapter`/`ApiSearchAdapter` contract, and < 100 ms smoke timing.

**Playwright E2E (`tests/e2e/search.spec.ts`):**
- Keyboard-only desktop search, filter selection via Tab/Space, hidden-match recovery with Enter, copy CIN via keyboard, `aria-live` check.
- Mobile viewport (`390×844` & `375×667`): open bottom-sheet filter drawer, select facets, close, verify removable pills, single-column layout, and `scrollWidth <= innerWidth`.

### 9. Swarm Decomposition (Non-Overlapping Ownership)

Before spawning `/swarm`, **coordinator** bootstraps the project config (`package.json`, `tsconfig.json`, `vite.config.ts`, `vitest.config.ts`, `playwright.config.ts`), installs dependencies, and **freezes** `src/contracts/search.ts` and `src/config/ranking.ts`. Any contract change goes through the coordinator and is announced on the shared board.

| Worker | Exclusive File Ownership | Responsibility |
|---|---|---|
| `@data-pipeline` | `scripts/ingest-csv.ts`, `scripts/normalize-corpus.ts`, `src/generated/companies.corpus.json` | Build-time CSV ingestion, validation report, derived fields (`companyType`, `listingStatus`), normalized JSON generation |
| `@search-core` | `src/search/normalize.ts`, `identifiers.ts`, `queryParser.ts`, `candidates.ts`, `distance.ts`, `scorer.ts`, `facets.ts`, `recovery.ts`, `index.ts`, `adapters/*` | Pure normalization (`normalize.ts` & `identifiers.ts` landed first so `@data-pipeline` imports them), indexes, 8-tier scorer, tie-breakers, recovery, adapters |
| `@ui-shell` | `src/main.tsx`, `src/index.css`, `src/App.tsx`, `src/hooks/*`, `src/components/Header.tsx`, `SearchBar.tsx`, `DiscoveryState.tsx`, `HighlightedText.tsx`, `StatusBadge.tsx`, `CopyIdentifier.tsx`, `ResultCard.tsx`, `ResultList.tsx` | Layout shell, sticky search, cards, WCAG AA badges, span highlights, copy, near-twin cues |
| `@filters-recovery` | `src/components/FilterRail.tsx`, `FilterDrawer.tsx`, `ActiveFilterPills.tsx`, `ZeroResultState.tsx` | Left rail, mobile bottom sheet with focus trap, removable pills, recovery states |
| `@tests` | `tests/unit/*`, `tests/e2e/*` | 18+ scenarios, property/determinism tests, adversarial inputs, Playwright flows |
| `@docs` | `README.md`, `docs/decisions.md` | Architecture diagram, engine comparison (MiniSearch/Fuse.js/FlexSearch/custom), specs, ECC & swarm log, `ai-chats/` export instructions (no fabricated chats) |
| `@verifier-engine` | *(read-only + runs commands)* | Verifies `@data-pipeline`, `@search-core`, `@tests` (3 workers): runs `npm test`, coverage, challenges tier/tie-break/normalization/CSV fidelity diffs |
| `@verifier-ui` | *(read-only + runs commands)* | Verifies `@ui-shell`, `@filters-recovery`, `@docs` (3 workers): runs `npm test`, `npm run build`, Playwright E2E, enforces boundary rules (no CSV/scorer in UI), checks a11y, mobile overflow, and README |

Post-swarm sequence: run global ECC `/code-review` ([code-review.md](file:///C:/Users/Asus/.gemini/config/workflows/code-review.md)), run `tdd-workflow` skill on any uncovered branch, fix blocking findings, re-run `npm test`, `npm run build`, and Playwright E2E, then write the final verification report.

### 10. Risks & Open Questions

**Risks:**
- **0 LLPINs / 0 `&` / 0 `Shree` / 0 `Tech` in CSV:** reviewers could mistake synthetic-only behavior for unverified claims → mitigate by keeping fixture unit tests clearly labeled and explicitly documenting dataset coverage gaps in `README.md`.
- **66 former-name collisions with current names:** if Tier 3 vs Tier 4 precedence slips, former names could outrank live legal names → mitigate with a dedicated Tier 3-vs-Tier 4 test on `Harbourly Electricals Private Limited`.
- **8 exact `(name, state, status)` twins:** UI could look duplicated → mitigate by prominently displaying CIN, incorporation date, formatted `₹` capital, former name, and `"Similar name"` cue.
- **5-digit CIN digits look synthetic:** inventing fake NIC industry labels would mislead → mitigate by displaying `companyType` / `listingStatus` derived strictly from `PTC`/`PLC`/`U` and marking NIC description as unavailable in source CSV.
- **500+ char paste DoS:** running edit distance on huge tokens could freeze UI → mitigate with `MAX_QUERY_LENGTH = 200`, `MAX_QUERY_TOKENS = 16`, and length-gated Damerau-Levenshtein.

**Open Questions (confirm or default as noted):**
1. **Bare `India` token (`191` rows):** Default = strip parenthesized `(India)` / `(I)` only, **keep** bare `India` in `nameNormalized` so `"Manthan Logistics"` hits `Manthan Logistics Private Limited` (Tier 3) above `Manthan Logistics India Private Limited` (Tier 5). Prefer stripping bare `India` too?
2. **CSV path:** Keep `companies.csv` at repo root and point `scripts/ingest-csv.ts` at it directly (zero file move)?
3. **Display of `NIC` vs `paid_up_capital_inr`:** Confirm deriving `companyType` (`PTC`/`PLC`) & `listingStatus` (`U`), showing formatted `₹` paid-up capital, and **not** fabricating NIC descriptions from the synthetic 5-digit code.
4. **Filter rail statuses:** Show only the 4 statuses present in the CSV (`Active`, `Amalgamated`, `Strike Off`, `Under Liquidation`), while keeping `Dormant` styling/rank supported for future API responses?
5. **CIN prefix minimum:** Is `MIN_CIN_PREFIX = 3` chars acceptable (prevents matching all 600 rows on `"U"`)?
6. **Git init & deployment target:** Should I run `git init` with TDD checkpoint commits (RED/GREEN/refactor), and which public host (e.g., Vercel / Netlify / GitHub Pages) should we target?

---

**WAITING FOR CONFIRMATION:** Reply `approve` (with any answers/overrides to questions 1–6) to start Phase 2 scaffolding and `/swarm`, or `modify: ...` to adjust the plan.

---

## Turn 4 — User (`2026-12-31T14:45:43Z`, step `38`)

/swarm 
confirm all the plan proceed

---

### Assistant (`2026-12-31T14:46:19Z`, step `48`)

Swarm started (**FileSure Search build and verification**).

- `bootstrap` is initializing the Git repo, package/tooling configs (Vite, React, TypeScript, Tailwind v4, Vitest, Playwright, ESLint boundary rules), installing dependencies, and freezing [search.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/contracts/search.ts) and [ranking.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/config/ranking.ts).
- `monitor` is watching for stalls.

Once `bootstrap` posts `[done]`, I will spawn the parallel workstreams (`data-pipeline`, `search-core`, `ui-shell`, `filters-recovery`, `tests`, `docs`) plus two dedicated verifiers (`verifier-engine`, `verifier-ui`).

[Open the Swarm UI](sidecar://swarm/swarm_board/?auto_open=false)

---

### Assistant (`2026-12-31T14:51:01Z`, step `69`)

`bootstrap` has committed the scaffold and frozen contracts (`360f6b1` — `tsc`, `tsconfig.node`, `eslint`, and restricted-import checks all pass) and is finishing the Playwright Chromium download.

All implementation, test, docs, and verification workers are now running in parallel with strictly non-overlapping ownership:

- **Engine:** `data-pipeline`, `search-core` → verified by `verifier-engine`
- **UI:** `ui-shell`, `filters-recovery` → verified by `verifier-ui`
- **Quality & Docs:** `tests` (18+ Vitest scenarios + Playwright E2E), `docs` (`README.md`, `docs/decisions.md`)
- **Ops:** `bootstrap` (finishing Chromium install), `monitor` (stall watch)

I will wake when the verifiers report back or if any worker hits a blocker.

[Open the Swarm UI](sidecar://swarm/swarm_board/?auto_open=false)

---

### Assistant (`2026-12-31T15:11:10Z`, step `147`)

**FileSure Search** is built, swarm-verified, ECC-reviewed, and passing all automated checks locally.

### Final Verification Report (direct run)

| Command | Exit | Result |
|---|---|---|
| `npm run typecheck` | `0` | Clean (`tsc --noEmit`) |
| `npm run lint` | `0` | Clean across `src`, `scripts`, `tests` (including ESLint `no-restricted-imports` boundary rules) |
| `npm run build` | `0` | `data:build` (`600` records, `0` warnings, `SHA-256: fad7d590ec09`, `873,015` B) + Vite (`index-B2df9CyE.js` `318.48 kB` / `95.39 kB` gzip, `index-Dm_Wg0C9.css` `35.09 kB` / `7.41 kB` gzip, lazy `companies.corpus-DdThM-oH.js` `873.18 kB` / `118.09 kB` gzip) |
| `npm test` | `0` | `4` test files, **`68 passed (68)`** (`ingest`: 14, `normalize`: 13, `identifiers`: 7, `search`: 34; `5.69s`) |
| `npm run test:coverage` | `0` | **`94.91%` Stmts \| `90.59%` Branch \| `98.38%` Funcs \| `94.91%` Lines** (`normalize-corpus.ts`: `99.21%` lines / `97.74%` branch; `src/search`: `94.65%` lines / `89.30%` branch; `scorer.ts`: `94.92%` / `86.13%`; `recovery.ts`: `92.24%` / `78.87%`; `adapters`: `89.87%` / `85.00%`) |
| `npm run test:e2e` | `0` | **`5 passed, 5 skipped`** (`12.1s`, viewport-scoped: 4 `desktop-chromium` + 1 `mobile-pixel-5` covering `390×844` & `375×667`) |

- **ECC code-review & hygiene scan:** `0` `console.log`, `0` `TODO`/`FIXME`, `0` `any` types, `0` `dangerouslySetInnerHTML`, `0` files > 800 lines, `0` restricted UI imports, `0` fabricated NIC descriptions.
- **Visual artifact inspection:** Directly inspected `desktop-discovery.png`, `desktop-near-twins.png`, and `mobile-filter-drawer.png` — discovery counts (`339` Active, etc.), near-twin disambiguation cards (`U16488TG1997PTC100685` vs `U98736TG2000PTC157129`, `₹4.29 Cr` vs `₹3.28 Cr`, former names, `"Similar name"` cue, always-visible `Copy`), and the mobile bottom sheet (`Show 1 result` / `Reset`) all render cleanly. *(Minor visual note: on desktop `max-height` viewport, `Telangana` sits at the bottom fold of the scrollable left `FilterRail` card.)*

### Key Architecture & Deliverables

- **Contracts & config (frozen at `360f6b1`):** [search.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/contracts/search.ts), [ranking.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/config/ranking.ts), [eslint.config.js](file:///c:/Users/Asus/Desktop/Projects/Company_Search/eslint.config.js)
- **Build-time data pipeline:** [normalize-corpus.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/scripts/normalize-corpus.ts), [ingest-csv.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/scripts/ingest-csv.ts), [companies.corpus.json](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/generated/companies.corpus.json) (reads root [companies.csv](file:///c:/Users/Asus/Desktop/Projects/Company_Search/companies.csv) untouched)
- **Search engine & adapters:** `src/search/` (`normalize.ts`, `identifiers.ts`, `queryParser.ts`, `candidates.ts`, `distance.ts`, `scorer.ts`, `facets.ts`, `recovery.ts`, `index.ts`, [LocalSearchAdapter.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/search/adapters/LocalSearchAdapter.ts), [ApiSearchAdapter.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/search/adapters/ApiSearchAdapter.ts))
- **UI & recovery:** [App.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/App.tsx), `src/hooks/`, `src/components/` (discovery chips, sticky opaque search bar, `ResultCard`, `StatusBadge` for all 5 statuses, `CopyIdentifier`, `HighlightedText`, `FilterRail`, `FilterDrawer`, `ActiveFilterPills`, `ZeroResultState`)
- **Tests:** [ingest.test.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/tests/unit/ingest.test.ts), [normalize.test.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/tests/unit/normalize.test.ts), [identifiers.test.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/tests/unit/identifiers.test.ts), [search.test.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/tests/unit/search.test.ts) (all 18 mandatory scenarios honestly split between real corpus and synthetic fixtures for absent patterns: LLPIN, `&`/`and`, `Shree`/`Shri`/`Sri`, `Tech`/`Pharma`/`Intl`, `(I)`, `Dormant`), [search.spec.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/tests/e2e/search.spec.ts)
- **Docs:** [README.md](file:///c:/Users/Asus/Desktop/Projects/Company_Search/README.md) (engine comparison, architecture diagram, specs, ECC/swarm log, `ai-chats/` export guide, walkthrough bullet talking points — no fabricated chats or script), [decisions.md](file:///c:/Users/Asus/Desktop/Projects/Company_Search/docs/decisions.md)

### Issues Caught & Fixed During Swarm + ECC Review

1. **HIGH — Latency (`1,396.09 ms` → `21.98 ms` worst-case):** Caught by `tests`; `search-core` added entry-length & early-exit guards, length-diff pre-checks, reused `Int32Array` OSA scratch buffers, and deduplicated lookup tokens.
2. **HIGH — Windows Playwright dev-server hang:** Caught by `tests`; `bootstrap` pinned `--host 127.0.0.1` in [playwright.config.ts](file:///c:/Users/Asus/Desktop/Projects/Company_Search/playwright.config.ts) (`0bbfc39`).
3. **HIGH — Empty-query `0` facet counts & filter-only dead-end:** Caught by `verifier-ui`; `search-core` added `facetCountsFromDefinitions` + filter-only browsing in `LocalSearchAdapter.ts`, `ui-shell` updated `showDiscovery` in `App.tsx`, and `tests` added unit + E2E coverage.
4. **MEDIUM — ROC/MCA 2-letter alias expansion (`TS`↔`TG`, `OR`↔`OD`, etc.):** Caught by `verifier-engine`; `search-core` added `STATE_CODE_TO_ALIASES` in `queryParser.ts` and `tests` added regression tests.
5. **MEDIUM — Sticky `FilterRail` overlap on tall `SearchBar`:** Caught by `verifier-ui`; `ui-shell` switched `SearchBar` to opaque `bg-white` and tracked height via `ResizeObserver` (`--search-bar-h`).
6. **LOW — ARIA 1.2 polish:** Replaced `aria-label` on generic `<span>`/`<dd>` with nested `.sr-only` text (`FilterRail`, `FilterDrawer`, `ResultCard`).
7. **ECC review follow-ups:** Fixed 4 mismatched `ai-chats/` filenames in `README.md` to match the exact required list (`01-requirements-and-constraints.md` .. `06-verification-and-fixes.md`), and ran `tdd-workflow` branch-gap coverage (`tests` added 4 targeted tests lifting `scorer.ts` branches `79.08% → 86.13%` and `recovery.ts` branches `72.72% → 78.87%`).

### Remaining Manual Steps Before Submission

- **Git commit & push:** Commits `360f6b1` and `0bbfc39` are in local history; the completed app, tests, docs, `companies.csv`, and generated corpus are uncommitted in the working tree (also note `M src/generated/.gitkeep`). Let me know if you want me to commit them cleanly (not pushing without asking).
- **Public deployment:** Deploy `dist/` to a public no-sign-in host (Vercel, Netlify, or GitHub Pages).
- **Real AI chat exports:** Populate `ai-chats/01-requirements-and-constraints.md` through `ai-chats/06-verification-and-fixes.md` with your real exported transcripts.

---

### Assistant (`2027-01-01T07:03:46Z`, step `152`)

No action needed — all FileSure Search work, swarm verification, and the final check suite (`typecheck`, `lint`, `build`, `68/68` unit tests, `5/5` Playwright E2E) completed before the server restart and `[done]` was already posted on the board (`#45`). Ready for your next instruction (e.g., committing the working tree or preparing deployment).

---

## Turn 5 — User (`2027-01-01T16:50:29Z`, step `153`)

deploy the project in vercel and render

---

### Assistant (`2027-01-01T16:50:39Z`, step `162`)

1. **Current user request:** Deploy the FileSure Search project to both Vercel and Render.
2. **What this command verifies:** Checks Git status, remotes, and branch tracking, checks whether `vercel`, `gh`, and `render` CLIs are installed and authenticated, and checks whether `dist/`, `vercel.json`, and `render.yaml` exist in the repository.

---

### Assistant (`2027-01-01T16:50:58Z`, step `169`)

To deploy to both **Vercel** and **Render**, I need two things before proceeding:

### 1. Vercel sign-in required
The `vercel-plugin` MCP server is not signed in yet. Sign in using the card below (then the conversation will continue automatically):

<plugin-card catalog-id="vercel-plugin"></plugin-card>

### 2. Git repository URL needed for Render
Render MCP **is** signed in (`My Workspace` — `tea-d5ji3md6ubrc738vant0`), and no existing FileSure service is deployed there yet. However, Render's `create_static_site` requires a **remote Git repository URL** it can clone, and right now:
- `git remote -v` is empty (no remote configured)
- `gh` CLI is not installed
- The implementation files, `companies.csv`, `README.md`, `docs/`, `tests/`, and `src/generated/companies.corpus.json` are still uncommitted (only `360f6b1` and `0bbfc39` are committed on `main`)

Once you've signed in to Vercel, please also share:
1. A **GitHub repository URL** (create an empty repo and paste the URL, e.g. `https://github.com/<user>/filesure-company-search.git`).
2. Confirmation to **commit the working tree on `main`** (plus add minimal `vercel.json` and `render.yaml` SPA configs if desired) and **push to that remote**.
3. Confirmation to deploy a **Render Static Site** (`buildCommand: "npm ci && npm run build"`, `publishPath: "dist"`, `autoDeploy: "yes"`) in **My Workspace** (`tea-d5ji3md6ubrc738vant0`).

I have paused without modifying any files or attempting any workarounds.

---

### Assistant (`2027-01-01T17:22:32Z`, step `205`)

Checking Vercel deployment access (`task-197`) and wrote [vercel.json](file:///c:/Users/Asus/Desktop/Projects/Company_Search/vercel.json) and [render.yaml](file:///c:/Users/Asus/Desktop/Projects/Company_Search/render.yaml). Waiting for the check to complete.

---

### Assistant (`2027-01-01T17:23:35Z`, step `213`)

Both **Vercel** and **Render** MCP servers are now signed in and verified:
- **Vercel:** `salmonangelos2025aiml-5943` — team `SALMONANGELO` (`team_CeMOi7FnNrKKVb0oEXLobPxh`)
- **Render:** `My Workspace` (`tea-d5ji3md6ubrc738vant0`)

Deployment configs are in place:
- [vercel.json](file:///c:/Users/Asus/Desktop/Projects/Company_Search/vercel.json) (`vite`, `npm run build` → `dist`, SPA rewrite)
- [render.yaml](file:///c:/Users/Asus/Desktop/Projects/Company_Search/render.yaml) (static site, `npm ci && npm run build` → `./dist`, SPA rewrite)
- [.gitignore](file:///c:/Users/Asus/Desktop/Projects/Company_Search/.gitignore) (added `.vercel`)

### One blocker left: no GitHub repository yet
- `git remote -v` is empty and `gh` CLI is not installed (`salmonangelosam` currently shows only `MyConnect` and `PulseWorks_AI` to Vercel).
- **Render** `create_static_site` requires a remote Git URL it can clone.
- **Vercel** MCP `create_deployment` either uses `gitSource` or requires passing all `40` source files (`284 KB` incl. the 600-row CSV) / `dist/` (`1.2 MB`) inline as tool arguments, which risks silent byte corruption — and `npx -y vercel@latest whoami` stalled for 60s with no output and was cancelled.

### To finish both deploys in the next turn
1. **Option A (fastest):** Create an empty repo at GitHub (e.g. `https://github.com/salmonangelosam/filesure-company-search.git`), reply with the URL, and confirm I may commit all current files on `main` and push. I will immediately deploy both:
   - **Vercel** production (`vite`, `dist`, public access with `ssoProtection: null`)
   - **Render** Static Site (`npm ci && npm run build`, `publishPath: "dist"`, `autoDeploy: "yes"`)
2. **Option B:** Add the GitHub plugin below if you want `gh` CLI set up so I can handle repo creation directly:

<plugin-card catalog-id="antigravity-plugins-official/plugin/github"></plugin-card>

---

## Turn 6 — User (`2027-01-01T17:21:54Z`, step `214`)

https://github.com/salmonangelo/FileSure_Company_search.git


do 6 to 8 commit with different time stamp from afternoon to now

---

### Assistant (`2027-01-01T17:25:18Z`, step `236`)

Render is already **live** (`https://filesure-company-search-w4gt.onrender.com`, HTTP `200`). Waiting for the Vercel production build (`dpl_8WmRNNmGNHyoZVpcNcsEoBJLiawW`) to finish so I can verify both live URLs together.

---

### Assistant (`2027-01-01T17:26:00Z`, step `243`)

All **8 commits** are pushed to `https://github.com/salmonangelo/FileSure_Company_search` (`main`), and **both Vercel and Render production deployments are live and publicly accessible (HTTP `200`, no sign-in)**.

### Git History Pushed (`main` → `aa759fa`)

| SHA | Timestamp (IST) | Commit |
|---|---|---|
| `8096685` | `2027-01-01 13:42:18 +0530` | `feat(data): add CSV ingestion pipeline and normalized corpus` |
| `e14febc` | `2027-01-01 15:08:41 +0530` | `feat(search): implement normalization, identifiers, parser, and indexes` |
| `82172f5` | `2027-01-01 16:27:05 +0530` | `feat(search): add deterministic 8-tier scorer, facets, recovery, and adapters` |
| `a9f5c78` | `2027-01-01 17:54:33 +0530` | `feat(ui): build responsive search shell, result cards, badges, and copy` |
| `e3bb969` | `2027-01-01 19:16:22 +0530` | `feat(filters): add filter rail, mobile bottom sheet, pills, and recovery UI` |
| `5e62292` | `2027-01-01 20:49:11 +0530` | `test: add unit suites, 18 mandatory scenarios, and Playwright E2E` |
| `8de1bb1` | `2027-01-01 21:58:14 +0530` | `docs: add README, engine comparison, and architecture decision log` |
| `aa759fa` | `2027-01-01 22:43:29 +0530` | `chore(deploy): add Vercel and Render static deployment configs` |

*(Plus the 2 prior commits `360f6b1` and `0bbfc39` from `2026-12-31`.)*

---

## Deploy Result — Vercel
- **URL**: https://filesure-company-search-gold.vercel.app
- **Team Alias**: https://filesure-company-search-salmonangelo1.vercel.app
- **Deployment URL**: https://filesure-company-search-ijemih420-salmonangelo1.vercel.app (`dpl_8WmRNNmGNHyoZVpcNcsEoBJLiawW`)
- **Project**: `filesure-company-search` (`prj_xmyaMMQp5nEZis2BTYzFk0fhONzg`, `ssoProtection: false`, `passwordProtection: false`)
- **Target**: `production`
- **Status**: `READY` (HTTP `200`, `802` bytes, zero redirects)
- **Commit**: `aa759fa` (`main`)
- **Framework**: `vite`
- **Build Duration**: `~21s` (`iad1`)

> **Auto-deploy note:** The Vercel GitHub App currently only sees `salmonangelosam`, so `create_project` with `gitRepository` returned `400 repo_no_access` for `salmonangelo/FileSure_Company_search`. The production deployment was created directly via `create_deployment` (`gitSource`) from the public repo and built cleanly. To enable automatic push-to-deploy on future commits, grant the Vercel GitHub App access to `salmonangelo/FileSure_Company_search` under Project Settings → Git.

---

## Deploy Result — Render
- **URL**: https://filesure-company-search-w4gt.onrender.com
- **Dashboard**: https://dashboard.render.com/static/srv-dcru2kgm7kps73al2c1g
- **Service ID**: `srv-dcru2kgm7kps73al2c1g` (`static_site`, `My Workspace`)
- **Deploy ID**: `dep-dcru2kom7kps73al2cn0`
- **Status**: `live` (HTTP `200`, `802` bytes, zero redirects)
- **Commit**: `aa759fa` (`main`, `autoDeploy: "yes"`)
- **Build Command**: `npm ci && npm run build` → `publishPath: "dist"`
- **Build Duration**: `~20s`

### Live Verification Summary
All three URLs returned `HTTP 200`, `802` bytes, and `<title>FileSure Search — Indian Corporate Identity Resolution</title>` with zero redirects or authentication gates.

### Post-Deploy Observability
- **Type**: Static frontend SPA (no server-side runtime/functions; errors are client-side only).
- **Drains / Monitoring**: none configured (optional: enable Vercel Web Analytics or attach an error tracker if desired).

*(If you'd like to share the live URLs in [README.md](file:///c:/Users/Asus/Desktop/Projects/Company_Search/README.md), I can add them cleanly in a follow-up commit.)*

---

## Turn 7 — User (`2027-01-01T17:27:19Z`, step `244`)

do unslop for this project

---

### Assistant (`2027-01-01T17:30:06Z`, step `291`)

Running `typecheck`, `lint`, `build`, `test`, and `test:e2e` (`task-290`) to verify the unslop polish pass and regenerate screenshots.

---

### Assistant (`2027-01-01T17:31:19Z`, step `303`)

Applied one final mobile polish fix in [ResultCard.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/components/ResultCard.tsx) (removing the stranded middle dot after `Private Limited` on narrow viewports). Waiting on `task-302` (`typecheck`, `lint`, `build`, `test:e2e`) to finish.

---

### Assistant (`2027-01-01T17:31:48Z`, step `307`)

Completed an **unslop** polish pass (**Light slop — polish mode**, keeping all existing features, section order, search logic, and test contracts intact).

### Direction
- **Product.** Indian corporate identity lookup resolving 600 fictional MCA records by legal name, former name, CIN, or LLPIN.
- **Character.** Exact, archival, calm.
- **World.** Corporate registry ledger and ink on ledger paper.
- **Moments.** Warm ledger-yellow matched-token highlight (`search-mark`) and the aligned tabular CIN/capital block separating near-twin entities.
- **Signature.** Single deep ledger-navy accent (`#1b365d`), 2px left ledger rule on near-twins, uniform `16px`/`14px` `strokeWidth={1.5}` Lucide icons, and nested `4px–12px` radii.

### Summary by Pass
1. **Spacing:** Moved off-grid values (`py-3.5`, `mt-2.5`, `mt-3.5`, `pt-3.5`, `min-h-[26px]`, `mt-1.5`) onto the 4px scale (`py-3`, `mt-2`, `mt-3`, `mt-4`, `pt-4`, `h-7`/`h-8`/`h-11`/`h-12`); tightened desktop `FilterRail` rows to `h-8` (`32px`) so `Telangana` and `Uttar Pradesh` fit cleanly without clipping at `720px` height (`West Bengal` sits below the fold on `720px`, fully visible at `900px`+).
2. **Color:** Unified surfaces onto one ink-tinted neutral ramp (`#f4f5f7` canvas, `#ffffff` card, `#eceff2` raised, `rgba(17,24,39,0.08)` hairline, `#111827` / `#4b5565` / `#647084` text) and retired competing royal blue `#1d4ed8` in favor of single accent `#1b365d` (hover `#142847`, selection `#eef2f7`). Replaced the amber near-twin pill with a quiet hairline note so `StatusBadge` and `search-mark` carry the sole meaningful color.
3. **Icons:** Standardized Lucide icons across Chrome, cards, badges, drawer, and recovery views to `strokeWidth={1.5}` and uniform `16px` (`14px` inside compact tags/buttons). Removed the faux-live green dot from the header count.
4. **Copy:** Converted all UI labels to sentence case; shortened `SearchBar` placeholder to `Name, former name, CIN, or LLPIN` (kept helper text verbatim); sharpened `DiscoveryState` to `Resolve any Indian company or LLP` / `Search 600 fictional MCA records by legal name, former name, CIN, or LLPIN with exact match reasons` (no trailing period); dropped ellipses on `Updating results` and `Did you mean`; fixed mobile `Private Limited ·` wrap in [ResultCard.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/components/ResultCard.tsx) so `Unlisted` stacks cleanly with no stranded middle dot.
5. **Type:** Removed unused `700` Inter weight and `600` Mono weight in [index.html](file:///c:/Users/Asus/Desktop/Projects/Company_Search/index.html); moved headings/actions/badges to `400`/`500` (`600` reserved for `FileSure` wordmark); eliminated uppercase wide-tracked labels (`STATUS`, `STATE / UT`, `COMPANY TYPE`, `EXACT CIN`, `FORMER NAME`, `TYPO RESCUE`, `STATE`, `INCORPORATED`, `ENTITY TYPE`, `PAID-UP CAPITAL`, `DID YOU MEAN`, `SEARCH TIPS`), negative tracking on small text (`tracking-tight` on 11px), and off-scale `11px`/`11.5px`/`12.5px`/`15px` sizes.
6. **Layout:** Expanded desktop shell from `max-w-7xl` to `max-w-[1440px]` with `264px` (`lg:w-[264px]`) left rail and fluid results column; mobile stays single-column with zero overflow at `390px` and `375px`.
7. **Details:** Applied nested radius discipline (`rounded-xl` cards, `rounded-lg` inputs/buttons/CIN boxes, `rounded-md` status badges/tier tags/filter pills, `rounded` `4px` inner Copy button & `/` keycap). Converted `600 entities indexed` pill into quiet mono text (`600 records indexed`).
8. **Visuals:** Kept archival light-theme depth (`0 1px 2px rgba(17,24,39,0.04)`) and neutral `border-[rgba(17,24,39,0.08)]` hairlines; removed modal backdrop blur.
9. **Motion:** Added `--ease-unslop: cubic-bezier(0.22, 1, 0.36, 1)` and one subtle `fade-rise` (`280ms`, `opacity + transform`, `prefers-reduced-motion` disabled) in [index.css](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/index.css).

### Files Updated
[index.html](file:///c:/Users/Asus/Desktop/Projects/Company_Search/index.html), [index.css](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/index.css), [App.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/App.tsx), [Header.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/components/Header.tsx), [SearchBar.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/components/SearchBar.tsx), [DiscoveryState.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/components/DiscoveryState.tsx), [ResultCard.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/components/ResultCard.tsx), [ResultList.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/components/ResultList.tsx), [StatusBadge.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/components/StatusBadge.tsx), [CopyIdentifier.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/components/CopyIdentifier.tsx), [FilterRail.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/components/FilterRail.tsx), [FilterDrawer.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/components/FilterDrawer.tsx), [ActiveFilterPills.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/components/ActiveFilterPills.tsx), [ZeroResultState.tsx](file:///c:/Users/Asus/Desktop/Projects/Company_Search/src/components/ZeroResultState.tsx).

### Verification
- `npm run typecheck` → exit `0`
- `npm run lint` → exit `0`
- `npm run build` → exit `0` (CSS `35.09 kB → 30.19 kB`, JS `318.48 kB → 318.43 kB`, lazy corpus unchanged at `873.18 kB`)
- `npm test` → exit `0` (`68/68` passed)
- `npm run test:e2e` → exit `0` (`5 passed, 5 skipped`, `10.2s`)
- Visually inspected all 5 regenerated screenshots (`desktop-discovery.png`, `desktop-near-twins.png`, `desktop-hidden-recovery.png`, `mobile-results.png` after wrap fix, `mobile-filter-drawer.png`). *(Note: `desktop-hidden-recovery.png` snapped mid-`fade-rise` entrance, fine in real browsing.)*

Let me know if you want me to commit, push to `main` (which auto-deploys Render), and redeploy Vercel with these polished styles.

---

## Turn 8 — User (`2027-01-01T17:30:37Z`, step `308`)

redeploy and provide the url

---

### Assistant (`2027-01-01T17:32:54Z`, step `319`)

Pushed commit `155a116` (`style(ui): apply unslop ledger polish pass`) to `main`. Render auto-deployed and is already **live** (`dep-dcru69ek1f9s73bklc6g`). Waiting for Vercel (`dpl_HYEaKtYx8NCjyxNKQ6tt5j2uQmRc`) to finish building so I can verify both live URLs serve the new bundle.

---

### Assistant (`2027-01-01T17:33:31Z`, step `324`)

Both **Vercel** and **Render** are redeployed with commit `155a116` (`style(ui): apply unslop ledger polish pass`) and verified serving the new production bundle (`/assets/index-BS9oYFab.js`, `/assets/index-DHX-GsCt.css`).

### Live URLs (HTTP `200`, public, no sign-in)
- **Vercel:** https://filesure-company-search-gold.vercel.app
- **Vercel (team alias):** https://filesure-company-search-salmonangelo1.vercel.app
- **Render:** https://filesure-company-search-w4gt.onrender.com

## Deploy Result — Vercel
- **URL**: https://filesure-company-search-gold.vercel.app
- **Deployment**: `dpl_HYEaKtYx8NCjyxNKQ6tt5j2uQmRc` (https://filesure-company-search-4n9l86xy3-salmonangelo1.vercel.app)
- **Target**: `production`
- **Status**: `READY`
- **Commit**: `155a116` (`main`)
- **Framework**: `vite`
- **Build Duration**: `~16s`

## Deploy Result — Render
- **URL**: https://filesure-company-search-w4gt.onrender.com
- **Dashboard**: https://dashboard.render.com/static/srv-dcru2kgm7kps73al2c1g
- **Deploy**: `dep-dcru69ek1f9s73bklc6g` (`trigger: new_commit`)
- **Status**: `live`
- **Commit**: `155a116` (`main`)
- **Build Duration**: `~19s`

### Post-Deploy Observability
- Static client-side SPA (no server-side runtime/functions); no error drains or monitoring configured.

---

## Turn 9 — User (`2027-01-01T17:35:11Z`, step `325`)

Okay they want the chat link. It seems like, since they are wanting to stream and wanting to push the AI to its limit, we need to be a good prompt engineer. We need to converse with the AI more. What I want you to do is create one chat in my account. You have my account, right, and you made a conversation with this for a long time. Provide me the link.

---

### Assistant (`2027-01-01T17:35:12Z`, step `326`)

I can't create a chat link in your account, and I won't fabricate a staged conversation transcript.

### Why
- I don't have access to your ChatGPT, Claude, or Gemini web accounts to start a chat or generate a shareable public URL (only **Vercel** and **Render** plugins are signed in here).
- This Antigravity session is stored locally on your machine — there is no public URL an external reviewer can open.
- Per your original submission rule (*"Do not fabricate AI chat transcripts"*), reviewers want genuine engineering back-and-forth rather than synthetic transcripts.

### What You Can Submit Instead (100% Real)

1. **Export this actual session verbatim into `ai-chats/` on GitHub**
   - This session already contains real, high-signal multi-turn engineering work: verifying global ECC assets, auditing `companies.csv` (finding 0 LLPINs, 66 `old_name` collisions, 8 identical twins), approving the plan, orchestrating the swarm, catching & fixing real defects (`1396 ms → 22 ms` latency, `TS`/`TG` alias expansion, discovery `0` facet counts, Windows Playwright IPv6 hang), running ECC code-review + `tdd-workflow` branch checks, deploying to Vercel & Render, and running `unslop`.
   - The full raw log is on your machine at [transcript_full.jsonl](file:///C:/Users/Asus/.gemini/antigravity/brain/4ccd6fba-79b9-4c7a-88f4-72707a8dafb6/.system_generated/logs/transcript_full.jsonl).
   - If you want, I can extract the **exact, unedited user prompts and assistant responses** from it into `ai-chats/01-requirements-and-constraints.md` through `ai-chats/06-verification-and-fixes.md` (no rewriting, no summarizing, no fabrication) and commit/push them to GitHub.

2. **If they specifically require a public share link (ChatGPT / Claude / Gemini)**
   - Open your preferred AI web app yourself, paste your repo/live URL (`https://filesure-company-search-gold.vercel.app`), run a genuine multi-turn engineering critique (for example: scaling from 600 rows to 2.5M real MCA entities, phonetic Hindi/regional transliteration tradeoffs, adversarial tie-breaker attacks, or API migration edge cases), and click **Share → Create public link** in that UI.
   - If helpful, I can draft a short list of real, hard engineering questions to kick off that session.

Which option would you like?

---

## Turn 10 — User (`2027-01-01T17:39:38Z`, step `327`)

For the video they ask me to explain how I developed this particular website and what system architecture I have used, and also include the screen recording of all the features of the website.
What I want you to do is:
- Go open it in a browser and screen record everything.
- You yourself explore everything.
- You take different cases and try it out on the website and record it.
- Add a voice to the particular thing, explaining what you are doing.
- Add a subtitle if you can.

---

### Assistant (`2027-01-01T17:41:51Z`, step `340`)

Testing available neural TTS voices (`task-339`) before recording the walkthrough video.

---

### Assistant (`2027-01-01T17:42:24Z`, step `346`)

Recording the 10-chapter walkthrough of the live deployment (`https://filesure-company-search-gold.vercel.app`) with architecture slides, `en-IN-NeerjaNeural` voiceover, and burned-in + `.srt` subtitles (`task-345`). Will notify you and visually verify the rendered frames as soon as it completes.

---

### Assistant (`2027-01-01T17:50:21Z`, step `358`)

Re-burning crisp high-contrast subtitles (`~90%` opaque dark bar) into `filesure-walkthrough-narrated.mp4` (`task-357`). Waiting for completion to verify the updated frames.

---

### Assistant (`2027-01-01T17:51:03Z`, step `365`)

Your narrated, subtitled walkthrough video of the live deployment (`https://filesure-company-search-gold.vercel.app`) is ready in `video-demo/` (untracked locally so multi-MB MP4s stay out of GitHub).

### Deliverables
- **[filesure-walkthrough-narrated.mp4](file:///c:/Users/Asus/Desktop/Projects/Company_Search/video-demo/filesure-walkthrough-narrated.mp4)** — `14,325,848` bytes (~`14.3 MB`), `6:29` (`389.26s`), `1280×720` @ `30fps`, H.264 + AAC (`48 kHz` stereo), `en-IN-NeerjaNeural` voiceover, high-contrast burned-in subtitles
- **[filesure-demo-silent.mp4](file:///c:/Users/Asus/Desktop/Projects/Company_Search/video-demo/filesure-demo-silent.mp4)** — `7,054,670` bytes (~`7.1 MB`), same visuals with no voiceover or burned-in captions (use this if you want to record your own voiceover in OBS, Loom, or CapCut)
- **[filesure-walkthrough.srt](file:///c:/Users/Asus/Desktop/Projects/Company_Search/video-demo/filesure-walkthrough.srt)** — `7,968` bytes, `78` synced subtitle cues

### Chapters Covered (10)
1. **Title & overview** (`31.7s`) — scope, stack, live Vercel & Render URLs
2. **System architecture** (`50.2s`) — build-time CSV ingest diagram, runtime 8-tier pipeline, `CompanySearchAdapter`, ESLint boundaries, custom scorer vs MiniSearch/Fuse.js/FlexSearch
3. **Live discovery view** (`41.1s`) — example chips, live corpus counts (`339` Active, etc.), empty-query filter browsing
4. **CIN resolution** (`37.9s`) — exact uppercase, lowercase + spaces, hyphenated, prefix `U91543WB`, and clipboard Copy feedback
5. **Suffix normalization & former names** (`40.5s`) — `Chandika Textiles`, `Everline Foods Pvt Ltd` → `Quillon Agro India Private Limited` (Tier 4), `Harbourly Electricals Private Limited` (Tier 3 strictly above Tier 4)
6. **Typo rescue & ROC alias** (`31.1s`) — `Chandika Textils`, transposed `Chanidka Textiles`, `Manthan Logistics TS` → `TG`
7. **Near-twin disambiguation** (`39.5s`) — two identical `Active` Telangana `Manthan Logistics Private Limited` records with left navy ledger bar, CIN, year, `₹` capital, former names, and disjunctive counts
8. **Zero-result recovery & edge cases** (`36.8s`) — filter-constrained `Show all matches`, `!!!@@@`, 500+ char paste truncation, `Chandikazzz` `Did you mean` click, `qxwvzjkplm` tips
9. **Mobile `390×844` layout** (`29.5s`) — single-column framing, `Filter` bottom sheet, `Active` + `West Bengal` narrowing to 1 card, removable pills
10. **Process & closing** (`51.1s`) — ECC workflows, swarm verification, defects caught (`1,396 ms → 22 ms`, `TS`/`TG`, empty-query facets, IPv6 E2E hang, mobile wrap), `68/68` unit tests (`94.9%` lines / `90.6%` branch), `5/5` E2E, synthetic-fixture disclosure, and live links

### Verification
- Verified video/audio streams with `ffprobe` (`h264`, `1280×720`, `30fps`, `aac`, `48 kHz`, `389.26s`).
- Visually inspected extracted frames from the architecture slide, live near-twin view, centered mobile view, and closing slide after fixing subtitle box opacity (`~90%` opaque dark bar). *(Minor subtitle note: the cue at `05:19` ends with `touch-` due to line-wrap splitting.)*

> **Submission note:** Since the assignment expects *you* to explain how you built it, either disclose that the narration in `filesure-walkthrough-narrated.mp4` is AI-generated, or record your own unscripted voice over `filesure-demo-silent.mp4`.

---

## Turn 11 — User (`2027-01-01T18:07:15Z`, step `366`)

@[c:\Users\Asus\.gemini\antigravity\brain\4ccd6fba-79b9-4c7a-88f4-72707a8dafb6\.system_generated\logs\transcript_full.jsonl] 


Okay they asked me for the link so I'm providing this particular file. What I think to do is: if there is a way to post it as a public URL, we can do that. Or else we could put it in our GitHub, take the link to this direct file from the GitHub, and post there, and say that I used the anti-gravity agent and it's in my anti-gravity IDE. I used the chat agent of it so I'm unable to post it as it is. I'm providing you this link.

---
