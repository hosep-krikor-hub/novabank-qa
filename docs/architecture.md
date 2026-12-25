# Framework architecture

## Responsibilities

- **Feature files:** business-readable acceptance examples, with tags to select suites.
- **Specs:** compact, technical tests for request validation, boundary conditions, UI recovery and transactional integrity. BDD covers key business workflows; technical specs cover edge conditions and concrete failure diagnostics.
- **Fixtures:** start the SUT with a temporary SQLite DB and ephemeral HTTP port per test. Fixtures own cleanup on failures and are shared by native Playwright specs and generated scenarios. Browser/page fixtures are lazy, so API/DB tests do not launch browsers.
- **API client:** translates domain operations into requests and preserves raw response access. Assertions live in specs or steps, not hidden in the transport.
- **Contracts:** JSON schemas authored independently from the application model. Business constraints still require explicit assertions.
- **Page object:** centralizes locators and actions; tests express behavior, and use auto-retrying assertions on observable state.
- **DB evidence:** separate read-only connections inspect persisted rows. SQL reconciliation aggregates account deltas and verifies booking cardinality, referential integrity and conservation of funds.
- **Runner:** Playwright projects select API, DB, UI, and generated BDD suites. Fixtures keep them isolated; reports record failures without silent retries.

```mermaid
flowchart TD
  F[Gherkin features] --> S[Generated Playwright scenarios]
  S --> STEP[BDD step definitions]
  P[Technical Playwright specs] --> FIX[Typed fixtures]
  STEP --> FIX
  FIX --> UI[TransferPage]
  FIX --> API[NovaBankClient]
  FIX --> DB[Read-only SQL]
  UI --> HTTP[Local REST API]
  API --> HTTP
  HTTP --> SQLITE[(SQLite ledger)]
  DB --> SQLITE
```

## Trade-offs

The project uses the existing TypeScript Playwright runner rather than a second Cucumber runtime. Playwright-BDD generates native tests, keeping parallelism, fixtures and reporting unified. The database is embedded to enable portable, deterministic tests. A real team could swap the server fixture for a provisioned test environment, the database helper for a read-only PostgreSQL client and expand the security and load suites. No such production environment is claimed here.

The demo exercises concurrent HTTP submissions, not multi-instance database locking. Test accounts are synthetic; artifacts must never include real customer data.

## Diagnostics

HTML report for exploration, JUnit XML for CI systems and trace/screenshot on browser failures. Each failure includes the scenario or technical test name. Generated tests are disposable; feature files and steps are the authored source of truth.
