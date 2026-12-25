# NovaBank | QA Automation Framework

[![NovaBank QA](https://github.com/hosep-krikor-hub/novabank-qa/actions/workflows/qa.yml/badge.svg)](https://github.com/hosep-krikor-hub/novabank-qa/actions/workflows/qa.yml)

A self-contained financial-domain QA portfolio project. It verifies transfers through the **browser → REST API → SQLite ledger**, with executable business scenarios, contract validation and data reconciliation.

> NovaBank is a fictional local application with synthetic data. This is a demonstration of test engineering, not a production banking or security platform.

## Test strategy

| Layer | Tooling | Examples |
|---|---|---|
| BDD acceptance | Gherkin + playwright-bdd | Success, insufficient funds, idempotency, browser feedback |
| REST / contract | Playwright APIRequestContext + AJV | HTTP status, JSON schema, malformed JSON, boundary values |
| UI / E2E | Playwright + Page Objects | Transfer receipt, balances, recovery after response loss |
| Database / integration | Read-only SQLite SQL | Debit/credit reconciliation, referential integrity, competing requests |

All suites run in one Playwright Test runner. Gherkin is executable, not documentation-only; the test generator fails when steps are missing. Detailed [test plan](docs/test-plan.md) and [architecture](docs/architecture.md) describe scope, coverage, and trade-offs.

## Run locally

Node.js 24 (see `.nvmrc`), npm.

```bash
npm ci
npx playwright install --with-deps chromium
npm run check
npm test
```

| Command | Purpose |
|---|---|
| `npm run test:api` | HTTP and schema coverage |
| `npm run test:db` | SQL reconciliation and transactional integrity |
| `npm run test:ui` | Browser and cross-layer tests |
| `npm run test:bdd` | Generate and execute Gherkin scenarios |
| `npm run test:smoke` | Tagged high-priority smoke coverage |
| `npm run test:headed` | Browser tests with visible window |
| `npm run report` | Open the most recent HTML test report |
| `npm start` | Open the demo at http://127.0.0.1:4173 |

For a compatible, independently installed Chromium, set `CHROMIUM_PATH` before execution. CI uses the normal Playwright-managed browser.

## Structure

```text
app/                        Fictional system under test
docs/
  features/                 Executable Gherkin requirements, tagged by risk
  architecture.md           Framework design and engineering trade-offs
  test-plan.md              Test strategy and traceability
tests/
  api/
    clients/                Transport abstraction
    contracts/              Independent JSON schemas
    transfers.api.spec.ts   Focused HTTP behavior
  bdd/steps.ts              Reusable steps and scenario-scoped state
  db/                       Read-only SQL and concurrent request tests
  pages/                    UI Page Objects
  support/                  Fixtures, data and ledger queries
  ui/                       Browser and cross-layer regression
.github/workflows/qa.yml    CI, typecheck, reports
```

### Example: an executable scenario

```gherkin
@smoke
Scenario: A valid transfer creates one debit and one credit
  When I transfer 3500 cents with request ID "transfer-001"
  Then the API responds with HTTP 201
  And the Everyday balance is 6500 cents
  And the Savings balance is 6000 cents
  And exactly one transfer is stored
  And the ledger has one debit of -3500 cents and one credit of 3500 cents
  And the posting deltas sum to zero
```

The feature's Background asserts the initial balances. Each test receives a new database and ephemeral local HTTP server; test independence enables parallel runs without a shared reset endpoint, fixed sleeps or production credentials.

## CI / quality gates

GitHub Actions runs on a pinned Ubuntu 24.04 runner and Node 24, installs the locked dependencies and browser, validates TypeScript, generates BDD tests, and executes the suite. HTML and JUnit reports plus failure traces are archived for inspection. No retry hides flaky cases.

## References

- [Playwright best practices](https://playwright.dev/docs/best-practices)
- [Playwright fixtures](https://playwright.dev/docs/test-fixtures)
- [Playwright API testing](https://playwright.dev/docs/api-testing)
- [Playwright-BDD](https://vitalets.github.io/playwright-bdd/)
- [AJV JSON Schema validation](https://ajv.js.org/guide/getting-started.html)

## Limits

No real payments, authentication, authorization, production database, security certification or performance benchmark. Concurrent HTTP requests verify outcomes under competing submissions in the single-process demo; they are not a distributed-load claim.
