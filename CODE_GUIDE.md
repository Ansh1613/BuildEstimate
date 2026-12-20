# BuildEstimate V5 — Code Guide

This version is a **refactor of V5**, not a feature release. The goal is to make the code easier to read and learn.

## Frontend map

### `src/App.tsx`
The application composition layer. It decides which page is visible and wires data/actions into components. It should contain very little business logic.

### `src/hooks/useWorkspace.ts`
The frontend data/state layer. It loads projects, rates, clients and company settings and contains the mutations that call the API.

### `src/services/api.ts`
The HTTP layer. It adds the JWT token to requests and provides `apiJson()` for typed API calls.

### `src/lib/calculations.ts`
The civil-engineering/business logic layer. This is where the BOQ becomes an estimate.

Key formula:

`item amount = quantity × rate`

Then overhead, profit, discount and tax are applied.

### `src/components/project/BOQTable.tsx`
The main BOQ editor. This is the best file to study first from the civil-engineering side.

### `src/components/project/ProjectView.tsx`
Combines the four project tabs: Overview, BOQ, Estimate and Quotation.

### `src/services/exports.ts`
Excel and PDF generation. It intentionally uses the same calculation function as the UI so exported totals use the same formulas.

## Backend map

### `server/index.ts`
Creates the Express application, registers middleware and mounts API routes.

### `server/middleware/auth.ts`
Reads the JWT from the request and identifies the logged-in user.

### `server/routes/auth.ts`
Registration, login and `/me` endpoints.

### `server/routes/projects.ts`
Project CRUD and BOQ persistence.

### `server/routes/rates.ts`
Rate database CRUD.

### `server/routes/clients.ts`
Client CRUD.

### `server/routes/company.ts`
Company settings.

### `server/lib/prisma.ts`
Single Prisma client instance.

### `server/lib/serializers.ts`
Converts database project records into the simpler frontend project shape.

### `server/lib/demo.ts`
Creates the demo user and connects legacy/demo records to that user.

## Database

`prisma/schema.prisma` is the database blueprint.

Main relationships:

`User → Projects`

`User → Rates`

`User → Clients`

`User → Company`

`Project → BOQ Items`

`Client → Projects`

## Recommended learning exercise

Trace this one operation:

`Change TMT quantity → React state → Project update → PUT /api/projects/:id → Express route → Prisma transaction → SQLite`

Once you understand that path, most of the rest of the application becomes much easier to understand.


## V6 AI path
1. `src/components/project/AILab.tsx` — UI for the four AI workflows.
2. `src/services/api.ts` — sends authenticated HTTP requests (same helper as V5).
3. `server/routes/ai.ts` — builds prompts and calls Gemini from the server.
4. `src/lib/calculations.ts` — remains the source of truth for estimate arithmetic.
