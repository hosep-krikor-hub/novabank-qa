# NovaBank QA
A small fictional application and a test suite. One business rule is the point:
moving money must debit and credit the right accounts once, without changing their combined balance.

## Quick start
Requires Node.js 24 and npm. From the project directory, run:
```sh
npm ci
npx playwright install chromium
npm run check
npm test
npm run report
```
For a manual demo, run `npm start` and open http://127.0.0.1:4173. The manual
demo keeps its synthetic state in `demo.sqlite`; stop the server before deleting it to reset.

On Linux with a compatible system Chromium, set `CHROMIUM_PATH` to its executable to use it instead of the Playwright-managed browser.

## What to look at
- **Browser → REST → SQL:** submit €35.00 and reconcile both balances and the two
  signed postings. The test reads SQLite independently of the server's query functions.
- **REST → SQL:** an overdraw must leave the ledger untouched. Reusing the same
  request ID must not rebook the transfer. Reusing it for a different amount is a conflict.
- **Isolation:** each test gets a new DB file and OS-assigned port; there is no reset
  route or shared seed state. Browser assertions wait for observable behavior, not sleeps.
- **Evidence:** the GitHub Actions workflow runs type checking and browser tests and
  uploads the HTML report and failure evidence. There are no automatic retries.
- **BDD:** [one illustrative Gherkin scenario](docs/transfer.feature) is documentation;
  its behavior is executed by Playwright, not by a duplicate Cucumber harness.

## Limits
Local synthetic demo only. No authentication, real accounts, production security model,
load tests or deployment. The model transfers in one direction between two demo accounts.
AI assisted with the first draft. Review the design and run the checks yourself before
presenting it as a portfolio piece.
