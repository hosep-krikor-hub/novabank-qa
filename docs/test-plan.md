# NovaBank QA Test Plan

**Document version:** 2.0
**Application:** NovaBank local transfer demo
**Test framework:** Playwright Test + TypeScript + Playwright-BDD
**Status:** Portfolio sample

## 1. Purpose

This plan describes the quality risks, scope, test data, execution approach, and completion criteria for the NovaBank demonstration application. The system models one local transfer from an Everyday account to a Savings account. It is fictional and has no production users or financial data.

## 2. Quality objectives

1. A successful transfer debits the source and credits the destination by the same amount.
2. Transfer processing is atomic. A rejected transfer leaves balances and ledger records unchanged.
3. Repeated submission with the same request ID does not duplicate a transfer.
4. Reusing an idempotency key with a different amount returns a conflict.
5. API errors use a stable HTTP status and JSON error code.
6. The browser presents accurate balances, clear confirmation, and safe failure messages.
7. Test execution is isolated, repeatable, and suitable for CI.

## 3. System under test

- **Browser UI:** one-page transfer form and account balances.
- **REST API:** `GET /api/accounts` and `POST /api/transfers`.
- **Persistence:** SQLite accounts, transfers, and postings tables.
- **Runtime:** Node.js 24.

The demo starts with Everyday = 10,000 cents and Savings = 2,500 cents. Successful transfer requests create one transfer and exactly two postings.

## 4. In scope

### Functional

- Initial account balances and display formatting.
- Valid positive amount conversion and transfer.
- Boundary transfer equal to the source balance.
- Insufficient-funds rejection.
- Idempotent replay and idempotency-key conflict.
- Input shape, request ID, amount, and JSON validation.
- Unsupported media type, malformed JSON, and oversized payload handling.
- Unknown API route response.
- User-visible success and error states.

### Data integrity

- Account balances reconcile with transfer postings.
- Each successful transfer has one debit and one credit.
- Posting deltas sum to zero.
- Rejected or replayed requests do not create extra rows.

### Non-functional checks represented

- Per-test database and port isolation.
- Deterministic local execution.
- CI execution and diagnostic artifacts.
- Browser behavior verified through accessible labels and observable UI state.

## 5. Out of scope

Authentication, authorization, account ownership, real payment rails, fraud detection, multi-currency conversion, distributed concurrency and load benchmarks, accessibility certification, penetration testing, deployment, and production backup/recovery. These require additional product capabilities and environments.

## 6. Risk assessment

| Risk | Impact | Test response |
|---|---|---|
| Debit succeeds while credit or ledger insert fails | Incorrect money state | Verify atomic transaction and persisted balanced postings |
| Client retries after a timeout | Duplicate transfer | Replay same request ID and verify one transfer |
| Same idempotency key is reused for different content | Incorrect payment association | Expect HTTP 409 and no extra mutation |
| Invalid amount parsing or rounding | Wrong amount | Validate decimal formats and cents conversion |
| Insufficient funds are not handled safely | Negative balance or partial mutation | Check HTTP 422 and compare full state before/after |
| API response changes unexpectedly | Client breakage | Assert status, content type, response shape, and error codes |
| Browser reports success before persistence | Misleading confirmation | Reconcile displayed balances, API result, and SQLite postings |
| Shared test state creates order-dependent failures | Flaky CI | Temporary DB and independent server per test |

## 7. Test levels and approach

### API and contract tests

Use Playwright `APIRequestContext` against a real local HTTP server. Cover successful requests, negative paths, status codes, response JSON, and server-side persistence. Tests independently inspect SQLite using a read-only connection.

### Database and integration tests

Use read-only parameterized SQL and reconciliation queries against each isolated SQLite ledger. Verify cardinality, equal-and-opposite postings, referential integrity, competing debits and concurrent retries. These are local functional tests, not load or throughput benchmarks.

### UI end-to-end tests

Use Chromium to exercise the page as a user would. Assert accessible controls, balance rendering, status messages, receipts, and post-transfer results. Use route interception to reproduce network failures, including a committed request whose response is lost, followed by a real retry.

### Gherkin specifications

Feature files under `docs/features/` are executable Given/When/Then acceptance specifications. `bddgen` generates native Playwright tests from reusable step definitions; missing steps fail generation. Technical tests complement the acceptance scenarios with lower-level contracts, additional negative paths and diagnostics.

## 8. Test data

| Data | Value | Purpose |
|---|---:|---|
| Everyday initial balance | 10,000 cents | Standard source balance |
| Savings initial balance | 2,500 cents | Standard destination balance |
| Typical transfer | 3,500 cents | Success and replay |
| Exact-balance transfer | 10,000 cents | Boundary success |
| Overdraft amount | 10,001 cents | Insufficient-funds rejection |
| Request ID | Alphanumeric, dash, underscore | Valid idempotency key |
| Invalid request IDs | Empty or contains spaces | Input validation |
| Euro examples | 12.34, 1.234, negative, zero | Decimal parsing |

Every test creates its own SQLite database. No cleanup endpoint or shared seed fixture is used.

## 9. Scenario traceability

| Feature / scenario | Automated test |
|---|---|
| `transfer.feature` — successful balanced transfer | `tests/api/transfers.api.spec.ts` — “moves money atomically…” |
| `transfer.feature` — insufficient funds | API “rejects insufficient funds…” and UI “shows an insufficient-funds message…” |
| `idempotency.feature` — idempotent retry | API “replay with the same request ID…” |
| `idempotency.feature` — conflicting key | API “rejects reuse of a request ID…” |
| `api-validation.feature` — request validation | API validation, media type, JSON, and payload-size tests |
| `accounts.feature` — account response | API “returns seeded balances…” |
| `user-interface.feature` — successful journey | UI “shows seeded balances and completes a transfer…” |
| `user-interface.feature` — failure feedback | UI insufficient funds, invalid amount, and network failure tests |
| Ledger reconciliation and competing requests | `tests/db/ledger.db.spec.ts` |
| Lost response after committed transfer | `tests/ui/transfers.ui.spec.ts` — “recovers after the server commits…” |

## 10. Execution

```bash
npm ci
npx playwright install --with-deps chromium
npm run check
npm run test:api
npm run test:ui
npm run test:db
npm run test:bdd
npm test
```

For local systems with a compatible Chromium binary, set `CHROMIUM_PATH`. CI installs the Playwright-managed Chromium build.

## 11. Entry and exit criteria

### Entry

- Node.js 24 and dependencies are installed.
- The repository is checked out at the intended commit.
- Chromium is available for UI project execution.

### Exit

- TypeScript check passes.
- API, UI, DB, and BDD projects pass without unexpected retries.
- No critical balance, idempotency, or data-integrity failures remain.
- HTML and JUnit reports and failure artifacts are retained by CI for review.

## 12. Defect severity guidance

- **Critical:** balances or ledger entries become incorrect, duplicated, or lost.
- **High:** a valid transfer cannot complete or a rejected transfer mutates data.
- **Medium:** incorrect validation or misleading user feedback with state remaining safe.
- **Low:** cosmetic or minor wording issue with no functional impact.
