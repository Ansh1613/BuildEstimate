# BuildEstimate V6 — LLM Implemented

BuildEstimate is a construction estimation and BOQ management MVP.

## Architecture

```text
src/
├── components/
│   ├── auth/                 # Login and registration UI
│   ├── layout/               # Sidebar and header
│   ├── project/              # Project, BOQ, estimate and quotation UI
│   └── common.tsx            # Reusable form/table/status components
├── hooks/
│   └── useWorkspace.ts       # Workspace state, loading and API mutations
├── lib/
│   ├── calculations.ts       # Construction estimation formulas
│   ├── constants.ts          # BOQ categories, units and project options
│   └── format.ts             # Currency and ID helpers
├── pages/                    # Top-level application pages
├── services/
│   ├── api.ts                # HTTP/auth helper
│   └── exports.ts            # Excel and PDF generation
├── App.tsx                   # Application composition and navigation
└── types.ts                  # Shared TypeScript models

server/
└── index.ts                  # Express API and Prisma database access

prisma/
└── schema.prisma             # Database models and relationships
```

## Recommended learning order

1. `src/App.tsx` — understand how the application is assembled.
2. `src/hooks/useWorkspace.ts` — follow frontend state to API calls.
3. `src/components/project/BOQTable.tsx` — understand the core civil-engineering workflow.
4. `src/lib/calculations.ts` — understand estimation formulas.
5. `src/services/api.ts` — understand HTTP requests and JWT authentication.
6. `server/index.ts` — understand Express routes and Prisma queries.
7. `prisma/schema.prisma` — understand database entities and relationships.

## Run

```bash
npm install
npm run dev
```

Frontend: http://localhost:5173
Backend: http://localhost:4000

Demo account:

- Email: `demo@buildestimate.local`
- Password: `demo1234`


## V6 — LLM implementation

V6 adds a server-side Gemini integration under `server/routes/ai.ts` and an **AI Lab** inside each project. It includes:

- AI Project Brief: turns a natural-language project description into structured assumptions and missing inputs.
- BOQ Review: flags unusual quantities, missing items, unit inconsistencies and values worth checking.
- Estimate Explanation: explains cost drivers using the application's calculated totals.
- Scenario Explorer: answers what-if questions using the current project data.

### AI architecture

The LLM does **not** replace the engineering calculation engine. `src/lib/calculations.ts` remains deterministic. The AI receives project/BOQ/estimate data and returns interpretation or explanation.

### Gemini setup

1. Create a Gemini API key.
2. Copy `.env.example` to `.env` if needed.
3. Add `GEMINI_API_KEY=your_key`.
4. Optional: set `GEMINI_MODEL=gemini-3.8-flash`.
5. Restart the server with `npm run dev`.

The API key is server-side only and is never placed in React code.

### Safety boundary

AI output is advisory. It should not be treated as structural design approval, code compliance certification, or a replacement for a qualified engineer.


## V7 — Estimation intelligence

Everything below works **without** an API key except the two Gemini-only buttons (noted). The design rule stays the same: the AI interprets and explains; deterministic code computes.

| Feature | Where | Notes |
|---|---|---|
| **Brief → draft BOQ** | AI Lab | Gemini (or a built-in regex parser if no key) *only extracts parameters* (floors, area, wall system, finish, bathrooms). `server/lib/boqGenerator.ts` turns them into quantities with visible rules of thumb, and fills rates from your saved Rates (otherwise a flagged indicative default). Review, edit, then add or replace. |
| **Quantity calculators** | BOQ → Calculators | Slab, beam, column, footing, masonry, flooring, painting, concrete-mix materials. Pure functions in `src/lib/takeoff.ts`. |
| **BOQ checks** | Flags on BOQ rows, AI Lab | `src/lib/boqChecks.ts`: zero qty/rate, unit mismatch, duplicates, rate vs. saved rate, missing categories, steel/concrete ratio, concrete per m². One-click "use saved rate" fixes. *Ask AI to review* (Gemini) adds structured findings on top. |
| **Cost/sq ft benchmark** | Estimate tab, project header | Compares with your other projects of the same type (`src/lib/benchmark.ts`). |
| **Scenario sliders + tornado** | What-if tab | Instant recalculation per category and for quantity/area; tornado chart ranks cost drivers. *Explain with AI* (Gemini) is optional. |
| **Monte Carlo risk** | What-if tab | 2,000 runs, triangular rate uncertainty per category, P50/P90, suggested contingency, "is my budget enough?" probability (`src/lib/risk.ts`). Uncertainty ranges are indicative. |
| **Estimate versions** | Versions tab | Save, compare (added/removed/changed rows with ₹ delta) and restore. New `EstimateSnapshot` table. |
| **Saved percentages** | Estimate tab | Overhead/profit/discount/tax are now stored per project (new projects start from Company settings). |

### Upgrading an existing database
`npm run dev` runs `prisma db push`, which adds the four new `Project` columns (with defaults) and the `EstimateSnapshot` table. Existing data is kept.

### New API routes
`POST /api/ai/generate-boq`, `POST /api/ai/review`, `GET|POST /api/projects/:id/snapshots`, `DELETE /api/projects/:id/snapshots/:snapshotId`.

### Other changes
- Dependencies pinned to the versions in the lockfile instead of `latest`.
- BOQ row ids are now long and kept stable across autosaves, so flags don't disappear after saving.
- AI answers are rendered as formatted text (safe subset, no raw HTML).

### Engineering note
Rules of thumb in `RULES` (boqGenerator) and the steel factors in `takeoff.ts` are indicative values for early-stage estimates. They are not design values, code-compliance checks or a substitute for a qualified engineer.
