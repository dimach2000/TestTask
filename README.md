# Exclusive Resorts QA Automation

Playwright UI/API coverage and a Postman/Newman collection for the Exclusive Resorts inquiry form.

## Setup

Use the Node version from `.nvmrc`, then install dependencies and browsers:

```bash
nvm use
npm ci
npx playwright install chromium webkit
```

Install Newman if you want to run the Postman collection from CLI:

```bash
npm install -g newman
```

## Run Tests

Smoke UI checks:

```bash
npm run test:smoke
```

Full UI regression:

```bash
npm test
```

Targeted UI subsets:

```bash
npm run test:regression
npm run test:negative
```

Live browser-context API checks for `/submit-form/`:

```bash
npm run test:api:live
```

API p95 check only:

```bash
npm run test:api:live:perf
```

Postman/Newman:

```bash
newman run collection.json -e environment.json
```

The collection uses Postman `x-www-form-urlencoded` bodies with `values` and `form` fields, matching the captured submit endpoint content type. Switch target environment by overriding `base_url`:

```bash
newman run collection.json -e environment.json --env-var "base_url=https://staging.exclusiveresorts.example"
newman run collection.json -e environment.json --env-var "base_url=https://exclusiveresorts.com"
```

## CI

GitHub Actions is configured in `.github/workflows/playwright.yml`.

It runs on pushes and pull requests to `main`, plus manual dispatch. CI installs Node dependencies, installs Chromium/WebKit with Playwright system dependencies, runs `npm test`, and uploads the Playwright HTML report as a 7-day artifact.

`npm test` intentionally runs UI tests only. Live API tests are kept as explicit local/manual commands because they hit the real backend and can create leads.

## Coverage

UI coverage:

- `TC-01 @smoke` inquiry form loads with required fields visible.
- `TC-02 @smoke @regression` valid submission captures a stubbed CRM/Pardot POST and verifies the confirmation flow.
- `TC-03 @negative` empty required fields are blocked.
- `TC-04/TC-06 @negative @regression` invalid email and alphabetic phone values are rejected.
- `TC-07 @regression` international phone and postal formats are accepted.
- `TC-08 @negative @regression` name boundaries are enforced.
- `TC-09 @negative @regression` postal-code boundaries are enforced.
- `TC-12 @negative @regression` email consent is required.
- `TC-13 @regression` SMS opt-in is optional.
- `TC-16 @regression` duplicate submit does not create duplicate POSTs.

API coverage:

- API-01 valid POST.
- API-02 missing required field.
- API-03 malformed email.
- API-04 missing consent flag.
- API-05 SQL-injection-style name payload.
- API-06 GET on submit endpoint.
- API-07 p95 response time over 10 calls.
- API-08 success response contract.

## Structure

- `playwright/tests/ui/` contains UI specs.
- `playwright/tests/api/` contains live API specs.
- `playwright/pages/` contains UI page objects.
- `playwright/fixtures/` contains reusable UI test data.
- `playwright/api/` contains lightweight API request/assertion helpers.
- `collection.json` and `environment.json` contain the Postman/Newman API collection.
- `playwright.config.ts` contains browser projects, retries, reporting, and API timing/debug settings.

## Known Limitations

- UI tests run against the live site, so selectors and timing can be affected by production content or third-party script changes.
- UI submit tests stub POST traffic to avoid creating production leads.
- Direct terminal/Postman calls to production may be blocked by CloudFront/WAF; browser-context Playwright requests were more successful because they run from the loaded site.
- Live API tests can create backend records, so they are not part of the default CI run.
- Current API response-shape expectations are based on the captured frontend flow and observed responses, not backend contract documentation.

## With Another Day

- Add a dedicated staging URL and run API regression safely in CI.
- Ask the backend team for the formal success/error JSON schema and tighten API assertions.
- Add schema validation for Postman/Newman and Playwright API responses.
- Add CI jobs for smoke vs full regression with separate artifacts.
- Add a test-data cleanup strategy or backend test flag for live API submissions.
