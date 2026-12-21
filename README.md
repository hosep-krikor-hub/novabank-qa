# NovaBank QA Automation Framework

A portfolio-grade QA framework for a fictional digital bank. It demonstrates how to verify a money transfer across browser UI, REST API, and a persisted double-entry ledger.

> **Demo only.** NovaBank is fictional. It uses synthetic local data and is not intended for real financial activity.

## Stack

- Playwright Test with TypeScript
- Node.js 24 and SQLite
- REST API tests through Playwright's APIRequestContext
- Browser end-to-end tests with a small Page Object
- Gherkin feature specifications and a traceability map
- GitHub Actions CI with HTML report and failure artifacts

## Quick start

Requirements: Node.js 24 and npm.

```bash
npm ci
npx playwright install --with-deps chromium
npm run check
npm test
```

Useful commands:

```bash
npm run test:api       # API and persistence suite
npm run test:ui        # Browser end-to-end suite
npm run test:headed    # Run browser tests visibly
npm run report         # Open the most recent HTML report
npm start              # Run the demo at http://127.0.0.1:4173
```

If a compatible system Chromium is installed, set `CHROMIUM_PATH` to its executable to use it instead of Playwright's browser.

## Project structure

```text
app/                    Small demo application and REST API
docs/test-plan.md       Scope, risks, strategy, data, and exit criteria
docs/features/          Gherkin acceptance specifications
tests/api/              REST contract, validation, and ledger tests
tests/ui/               Browser end-to-end tests
tests/pages/            Page Object Model
tests/support/          Isolated app fixture and database assertions
.github/workflows/      CI pipeline
```

## What the tests prove

The core invariant is that a successful transfer debits the source and credits the destination by the same amount, creating exactly two balanced ledger postings. The suites also cover insufficient funds, idempotent retries, conflicting idempotency keys, malformed requests, and user-visible outcomes.

Each test starts its own app instance with a temporary SQLite database and an OS-assigned port. Tests do not share mutable state. Assertions use observable responses and UI state rather than fixed sleeps.

The feature files are the human-readable acceptance specifications. The traceability table in the [test plan](docs/test-plan.md) maps each scenario to its executable Playwright test.

## Limits

This sample intentionally has no authentication, authorization, real accounts, production security model, deployment, or load-test infrastructure. The demo supports a single transfer direction between two seeded accounts.
