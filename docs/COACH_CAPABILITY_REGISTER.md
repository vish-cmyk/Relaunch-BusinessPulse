# BizPulse Coach capability register

Development baseline: `b78ee54c91ffd87582c3d2491d7f75561b808621` (6 December 2026); implementation commits are recorded on `feature/coach-diagnostic-tool-orchestration`.

This register distinguishes code presence from verified runtime behaviour. "Implemented in code" does not mean the feature has passed end-to-end testing in the deployed application.

## First objective

Make the AI Coach the single problem-solving entry point. The Coach should understand the owner's situation, inspect known business context, select and run relevant existing analysis, ask only for essential missing information, and return a reasoned recommendation with assumptions, risks and trackable actions.

## Capability register

| Capability | Evidence in reviewed code | Current assessment | Next action |
|---|---|---|---|
| Context-aware Coach conversation | `server.ts` builds a business context and `/api/coach/query` sends it with recent conversation history to Gemini; `AICoachConsole.tsx` calls the endpoint. | Implemented in code; runtime not verified. | Preserve context and response contract; add a controlled diagnostic/tool-selection layer. |
| Evidence and assumption discipline | Coach system instruction distinguishes verified evidence, owner-reported facts, assumptions and unknowns; prohibits inventing financial figures. | Implemented in prompt; runtime not verified. | Retain and enforce in all specialist outputs. |
| Specialist tool selection/execution from chat | `/api/coach/query` now injects deterministic findings from a server-side allow-listed ROI specialist helper using the existing ROI engine. | Partially integrated; source present, runtime not verified. | Add further validated tools and intent selection only after each tool is independently tested. |
| Cash-flow workbench | `CashFlowWorkbench.tsx` contains a substantial dedicated cash-flow workbench (1,220 lines). | UI/calculation code present; end-to-end accuracy and persistence not verified. | Catalogue its calculation functions and make reusable calculations callable by Coach. |
| ROI and scenario evaluation | `OptionsEvaluationMatrix.tsx` uses the shared ROI engine. Coach now calculates complete, valid supplied scenarios through `server/coachSpecialistTools.ts`; incomplete/out-of-range scenarios are excluded. | Implemented in code — runtime not verified; regression test added but not run. | Verify calculations and API behaviour in CI/runtime; then connect the next specialist tool. |
| Business recommendation diagnostic | `RecommendationView.tsx` calls `/api/coach/generate-recommendation`; backend prompt covers sustainability and 16 profit-leakage areas and returns structured recommendations/actions. | Implemented in code; runtime not verified. | Reuse as a specialist diagnostic; validate output and error handling. |
| Recommendation challenge | `RecommendationView.tsx` calls `/api/coach/challenge-recommendation`. | Implemented in code; runtime not verified. | Connect relevant challenge capability to Coach when recommendation context exists. |
| Challenge Me | `ChallengeMeView.tsx` calls `/api/coach/challenge-me` for multi-round challenge sessions. | Implemented in code; runtime not verified. | Test start, round response and conclusion; expose as a Coach-selected mode when appropriate. |
| Action tracking | Recommendation output includes action items; UI updates completion state. Coach console can save suggested actions to CRM or Action Plan. | Partial integration in code; persistence/runtime not verified. | Standardise action schema and verify save, reload and completion persistence. |
| Document analysis and report generation | Mentioned in the reviewed Coach context/payload and existing product surface; this pass did not yet trace the complete upload-to-analysis-to-export path. | Not yet verified in this review. | Trace backend routes, extraction, storage, report generation and export before connecting to Coach. |
| CRM and customer development | CRM summary is included in Coach context; Coach console can save suggested actions to CRM. | Partial integration in code; full CRM tool coverage not verified. | Catalogue customer/prospect functions and safe Coach actions. |

## Coach orchestration behaviour to implement

1. **Understand** the owner's request and identify the decision or outcome sought.
2. **Classify** the business problem (one primary domain; allow multiple linked domains).
3. **Inspect** existing profile, financials, documents, health assessment, CRM, ROI scenarios and previous actions before asking questions.
4. **Select** only registered specialist tools relevant to the problem.
5. **Execute** deterministic calculations and existing diagnostics using validated inputs; never fabricate missing values.
6. **Clarify** only information that materially changes the analysis. If the owner cannot supply it, proceed with clearly labelled assumptions or state the limitation.
7. **Synthesize** evidence, findings, options, recommendation, risks, assumptions and next actions in plain language.
8. **Track** agreed actions and use progress/results in subsequent coaching.

## Safety and quality rules

- Tool selection must use an allow-listed registry; the model must not call arbitrary functions or endpoints.
- Validate inputs and ownership on the server for every specialist operation.
- Keep deterministic financial calculations in application code, not free-form model arithmetic.
- Label every material number as sourced, calculated, owner-estimated or assumed.
- Do not present projections as actual results or recommendations as guarantees.
- Do not silently overwrite owner data; require an explicit owner action for consequential changes.
- Preserve existing API contracts until regression tests cover callers.
- Keep quota enforcement, authentication and case-ownership checks on every AI/specialist endpoint.
- A tool failure must be visible and must not be replaced with an invented answer.

## Verification required before calling capabilities pilot-ready

- Unit tests for each deterministic calculator and boundary/zero/missing-value cases.
- API tests for authentication, ownership, quota limits, invalid inputs and tool failures.
- End-to-end tests for Coach question → tool selection → calculation/diagnostic → grounded response → saved action → reload.
- Test representative owner problems: overdue debtors, margin erosion, underquoting, customer concentration, cash shortage, hiring, capacity constraint and expansion feasibility.
- Confirm report/document generation works from upload through downloadable output.
- Verify deployed pilot environment separately; source-code inspection alone is not proof of live operation.

## Delivery sequence

- **Step 1 — Foundation:** create a typed specialist-tool registry and a diagnostic plan/response contract; do not duplicate existing calculators.
- **Step 2 — First tools:** connect the most reliable existing cash-flow and ROI calculations, then the existing sustainability/profit-leakage diagnostic.
- **Step 3 — Action loop:** connect recommendations to persistent actions and follow-up coaching.
- **Step 4 — Broaden coverage:** add document, CRM, operations, people, sales, marketing, risk, technology and strategy tools as each is verified.
- **Step 5 — Pilot hardening:** automated regression tests, failure handling, quota/security checks and live pilot verification.

## Status discipline

Update this register only when source code or tests provide evidence. Use these statuses: **Implemented and tested**, **Implemented in code — runtime not verified**, **Partially integrated**, **Not implemented**, and **Blocked**.
