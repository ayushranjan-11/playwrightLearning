# Playwright Project Audit
**Role:** Senior/Lead QA Engineer Perspective  
**Date:** October 23, 2026  
**Verdict:** Not hireable at a mid/senior level in current state. Needs structured remediation.

---

## Why This Audit Reads Differently

A pleasant audit is useless. If you walked into a team interview and screen-shared this repo, a senior engineer would find the problems listed below within the first 10 minutes. This document names them exactly as they are, explains *why* they matter in a real team, and tells you precisely what to do about each one — no softening.

---

## Section 1 — Architecture: Broken Before It Started

### 1.1 The Helper Layer Does Not Exist
You built a folder called `helper-functions/` with a file called `login_Helper.js`. That file is empty. Zero bytes. The code it was supposed to hold is sitting at the bottom of `eventhub_Login.spec.js` as loose functions.

This is not "a learning repo is a work in progress." This is an architecture that was planned, created, and then abandoned halfway. The folder structure advertises a separation of concerns that does not exist in reality.

```
tests/eventhub/helper-functions/login_Helper.js  ← EMPTY
tests/eventhub/Automation-Steps/eventhub_EventBook.spec.js  ← EMPTY
```

Two files. Both empty. Both making the structure look more complete than it is. Delete them or fill them. An empty file in a test repo is worse than no file — it signals that the developer declared intent and stopped.

---

### 1.2 The Page Object Model Is Not a POM
What exists in `pages-locator/` is a **Locator Storage Object** — a class with a constructor that stores element references. That is not the Page Object Model.

A POM encapsulates **page behaviour** — what a user can *do* on that page. The locators are internal implementation details.

**What you have:**
```js
class loginPageLocator {
  constructor(page) {
    this.usernameSelector = page.locator("//*[@id='email']");
    this.passwordSelector = page.locator("//*[@id='password']");
    this.loginButtonSelector = page.locator("//*[@id='login-btn']");
    this.homeButtonSelector  = page.locator("//*[@id='nav-home']");
  }
}
```
The test then has to call `loginPageLocate.usernameSelector.fill(...)`, `loginPageLocate.loginButtonSelector.click()` — the *test* is still performing the page actions. The locator object just moved the selector strings from one file to another.

**What a POM actually is:**
```js
class LoginPage {
  #usernameInput;
  #passwordInput;
  #loginButton;
  #homeButton;

  constructor(page) {
    this.page = page;
    this.#usernameInput  = page.locator('#email');
    this.#passwordInput  = page.locator('#password');
    this.#loginButton    = page.locator('#login-btn');
    this.#homeButton     = page.locator('#nav-home');
  }

  async login(username, password) {
    await this.#usernameInput.fill(username);
    await this.#passwordInput.fill(password);
    await this.#loginButton.click();
    await expect(this.#homeButton).toBeVisible();
  }
}
```
The test becomes: `await loginPage.login(user, pass)`. The test describes *what happened*, not *how to make it happen*. That distinction is the entire point of POM.

---

### 1.3 No Fixtures — The Core Playwright Concept Is Completely Absent
Playwright Test's fixture system is not a nice-to-have. It is the architectural backbone of how production Playwright frameworks are built. It replaces `beforeEach` soup, helper function chains, and repeated setup code with a composable dependency injection model.

This repo has:
- No custom fixtures defined anywhere
- No `test.extend()` usage
- `beforeEach`/helper functions used as the only setup mechanism

Every time you write `await page.goto(process.env.LOGIN_URL)` at the start of a test, and then call login helpers, you are manually doing what a `loggedInPage` fixture would give you automatically — with proper teardown, isolation, and reuse.

Without fixtures, this framework cannot scale. Adding a third test feature means copying login setup a third time. That is the exact problem fixtures solve.

---

### 1.4 No `baseURL` Configured
`playwright.config.js` has `baseURL` commented out. Every `page.goto()` in the project hardcodes the full URL via `process.env.LOGIN_URL`.

In a real project with multiple environments (dev, staging, prod), you set `baseURL` in config and call `page.goto('/login')` in tests. No test file should contain a full URL — that is configuration, not test logic. When the domain changes, you change one line in config, not every test.

```js
// playwright.config.js — this line should NOT be commented out
baseURL: process.env.BASE_URL,
```

---

### 1.5 No Multi-Browser, No Projects Block
The `projects:` array in `playwright.config.js` is completely removed (not just commented — absent). The config runs one browser, hardcoded as `browserName: 'chromium'` in the `use:` block.

This is not how Playwright configs are structured in any real team. The `projects` array is what enables:
- Cross-browser testing (Chromium, Firefox, WebKit)
- Mobile viewport simulation (Pixel 5, iPhone 14)
- Different authentication states per project
- Tagging smoke vs regression runs

A config with no `projects` block means you cannot run any of those — you have to manually change the config file every time. That is not a framework; that is a single-run script.

---

## Section 2 — Code Quality: Specific Violations

### 2.1 XPath Is the Default Locator Strategy
Both POM files use XPath as the primary locator method:
```js
// login_page_locator.js
page.locator("//*[@id='email']")      // XPath for an ID — use #email
page.locator("//*[@id='password']")   // XPath for an ID — use #password
page.locator("//*[@id='login-btn']")  // XPath for an ID — use #login-btn

// events_page_locator.js
page.locator("(//a[@id='book-now-btn'])[last()]")  // XPath with positional predicate
```

XPath for attributes that are directly reachable as CSS is a Selenium carry-over with no benefit in Playwright. It is more verbose, harder to read, and slower to execute. The priority order in Playwright is:

1. `getByRole()` — accessibility-aligned, resilient to DOM restructuring
2. `getByLabel()` / `getByPlaceholder()` / `getByText()` — user-facing attributes
3. `getByTestId()` — when `data-testid` is added by the team
4. `locator('#id')` or `locator('.css-class')` — CSS when the above don't apply
5. XPath — last resort, when no other option exists

Using XPath for `#email` shows the locator strategy was not thought through at all.

---

### 2.2 `waitForTimeout` in Production Test Code
```js
// eventhub_Login.spec.js — Line 22
await page.waitForTimeout(3000);
```

This is explicitly flagged in Playwright documentation as an anti-pattern. A 3-second hard sleep means:
- Every run of this test wastes 3 seconds even when the UI responds in 200ms
- It will still fail on a slow CI machine if 3 seconds isn't enough
- It hides the real problem instead of solving it

Playwright auto-waits on every action and every `expect()`. If you need to wait for something, assert it: `await expect(someElement).toBeVisible()`. The auto-retry handles the timing. If the element never becomes visible, the test fails with a meaningful message. A timeout gives you nothing.

---

### 2.3 `test.only` Committed to the Repository
```js
// ownWritten.spec.js — Line 31
test.only('Remove .only past test or else only this test case will run for this file', ...
```

The developer knows this is wrong — they wrote it in the test name. It is still committed. `forbidOnly: !!process.env.CI` prevents this from breaking CI, but anyone running `npx playwright test` locally silently runs only one test from this file without knowing why. This is a code discipline issue.

---

### 2.4 Helper Functions Defined Inside a Spec File
```js
// eventhub_Login.spec.js — Lines 25–56
async function loginIntoPortal(usernameSelector, ...) { ... }
async function eventNavigation(eventTextButtonSelector, ...) { ... }
```

Functions defined at module level inside a spec file are not reusable by any other spec. When you need the same login logic in `eventhub_EventBook.spec.js`, you will either copy-paste it (duplication) or refactor it — which is work you are creating for yourself by not putting it in `login_Helper.js` from the start.

---

### 2.5 Hardcoded Test Data Inside Test Logic
```js
// eventhub_Login.spec.js — Line 52
await eventSearchBar.fill("Diwali");
```

`"Diwali"` is a hardcoded string inside test logic. When this event is no longer available or the name changes, this test fails with no explanation. Test data belongs in a test data file, a fixture, or at minimum a named constant at the top of the spec — not inline in a method call.

---

### 2.6 JavaScript Code Has Unlearned Errors Still Present
These are in `javascriptLearning/` which is fine for exploration — but the patterns have not been corrected after discovery, which means wrong habits may carry over into test code.

**`conditionalCheck.js` — nested `if` inside `else` instead of `else if`:**
```js
// Current — deeply nested, hard to read
if (marks > 80) {
    grade = 'A'
} else {
    if (marks <= 80 && marks > 70) {  // ← redundant condition: if marks <= 80 is already guaranteed by outer else
        grade = 'B'
    } else {
        if (marks <= 70 && marks > 50) { // ← same problem, also wrong boundary
```
The `marks <= 80` check inside the first `else` is redundant — you already know it's not `> 80`. This should be `else if`. The nested structure adds 2 extra indentation levels for no reason.

**`conditionalCheck.js` — using `==` instead of `===`:**
```js
if (a == 10) {  // ← loose equality, always use === in JS
```
This is in the same file that teaches conditionals. It sets the wrong default.

**`conditionalCheck.js` — type coercion passed into math functions without guards:**
```js
let returnedNumber = addTwoNumberAndReturn(3, "a");
// Result: "3a" — JavaScript silently concatenates instead of adding
```
There is no comment noting this is intentional. If this is exploration, it needs a note. If it's production-bound code, it needs input validation.

---

## Section 3 — Configuration: Will Fail in Real Use

### 3.1 `headless: false` Globally — CI Will Break
```js
// playwright.config.js
use: {
  headless: false,  // ← THIS BREAKS GITHUB ACTIONS
}
```

GitHub Actions runs on Ubuntu with no display server. `headless: false` on a headless server requires Xvfb. The current workflow does not set that up. The current CI pipeline will fail the moment any test is added that actually needs to run on push — or it will silently pass only because the test suite currently tests external sites that may be skipped.

The correct approach: default `headless: true` in config, override for local debugging with a CLI flag or environment variable:
```js
headless: process.env.HEADED === 'true' ? false : true,
```

---

### 3.2 No Trace, No Screenshot on Failure
```js
use: {
  // No trace configuration
  // No screenshot configuration
  // No video configuration
}
```

When a test fails in CI, you have: the error message. That is it. You cannot see what the page looked like, what network calls were made, or what the DOM state was.

These three lines should be in every framework:
```js
use: {
  trace: 'on-first-retry',
  screenshot: 'only-on-failure',
  video: 'on-first-retry',
}
```

Without them, debugging a CI failure means re-running locally and hoping you can reproduce it.

---

### 3.3 `viewport: null` — No Consistent Test Viewport
```js
use: {
  viewport: null,  // Uses the OS window size
}
```

`viewport: null` means tests run at whatever the OS window size is on the machine running them. On a developer laptop with a 4K monitor it is one size. In CI on an Ubuntu container it is another. Tests that pass locally can fail in CI because a button is off-screen or a responsive breakpoint changes layout. Set an explicit viewport.

---

### 3.4 `package.json` Has No Scripts
```json
"scripts": {}
```

Every developer on a team must know how to run the test suite. With an empty `scripts` block:
- Onboarding requires reading the README to find the command
- Running a subset of tests requires knowing the full `npx playwright test` syntax
- CI and local commands may diverge

This is a one-time fix that saves everyone time every day:
```json
"scripts": {
  "test":           "npx playwright test",
  "test:ui":        "npx playwright test --ui",
  "test:debug":     "npx playwright test --debug",
  "test:eventhub":  "npx playwright test tests/eventhub",
  "test:report":    "npx playwright show-report"
}
```

---

### 3.5 `e2e/` Folder Is Invisible to the Test Runner
`playwright.config.js` sets `testDir: "./tests"`. The file at `e2e/example.spec.js` is never executed by `npx playwright test`. It is dead code that produces no test results. It does not even appear in the HTML report.

---

## Section 4 — What Is Completely Missing by Current Standards

These are not stretch goals. These are expected in any serious Playwright framework as of 2026.

### 4.1 No TypeScript
The entire ecosystem — Playwright, the official docs, every production framework you will encounter — uses TypeScript. The `@types/node` package is in `devDependencies`, showing an awareness of types, but the project uses plain `.js` files with no type checking.

Without TypeScript:
- No autocompletion for Playwright API in your editor
- No type errors caught at write-time — only at run-time
- Page Object methods have no return type signatures
- POM constructors have no typed `page: Page` parameter

`@ts-check` at the top of `playwright.config.js` is a comment-level workaround. A production framework uses `.ts` files.

---

### 4.2 No `test.describe` Grouping Anywhere in Hand-Written Tests
Not a single `test.describe()` block exists in `ownWritten.spec.js`, `revision.spec.js`, or `eventhub_Login.spec.js`. Tests sit as loose `test()` calls with no logical grouping.

`test.describe` enables:
- `beforeEach`/`afterEach` scoped to a group, not the whole file
- Running a subset of tests by describe name: `--grep "Login"`
- Meaningful hierarchy in the HTML report
- `test.describe.serial()` for tests that must run in order

---

### 4.3 No API Testing Layer
Real applications require API-level test support. Playwright's `request` context enables:
- Creating test data via API before a UI test runs (faster, more reliable than UI setup)
- Validating API contracts independently of UI
- Mocking slow or error-returning endpoints with `page.route()`

Not a single API call exists in this project outside of UI interactions.

---

### 4.4 No Global Setup or Teardown
Authentication done through the UI on every test is wasteful and fragile. Playwright's `globalSetup` + `storageState` pattern lets you:
1. Log in once before any test runs
2. Save the browser storage state (cookies, localStorage) to a file
3. Restore that state at the start of each test — no UI login needed per test

This reduces login test time from 3–5 seconds per test to near-zero, and removes login failures as a cause of unrelated test failures.

---

### 4.5 No Test Data Strategy
Test data is currently:
- Hardcoded strings inside test method calls (`"Diwali"`)
- Credentials in a `.env` file (correct for secrets)
- No data factory, no fixtures, no external test data files

A minimal data strategy separates test data from test logic. At a minimum, test-specific strings belong in constants, not inline in actions.

---

### 4.6 No Negative Test Cases
Every test in this repo tests the happy path. There is no test for:
- Login with invalid credentials
- Login with empty fields
- Searching for an event that does not exist
- Booking when no seats are available

A test suite that only tests what works is not a test suite. It is a demonstration script.

---

### 4.7 No Soft Assertions
For multi-step validations, `expect.soft()` allows a test to collect all assertion failures instead of stopping at the first. Not knowing this exists means writing tests that give incomplete failure information:

```js
// Current approach — test stops at first failure
await expect(element1).toBeVisible();   // if this fails, you never know about element2
await expect(element2).toHaveText('x');

// Better — collect all failures, report all at once
await expect.soft(element1).toBeVisible();
await expect.soft(element2).toHaveText('x');
expect(test.info().errors).toHaveLength(0);
```

---

### 4.8 No Retry Strategy for Local Runs
```js
retries: process.env.CI ? 2 : 0,
```

Zero retries locally is fine — you want tests to be stable and not rely on retries. But this means a flaky test on a slow machine always fails locally. A value of `1` retry locally is a reasonable starting point.

---

## Section 5 — The Reference Code You Are Not Using

`tests-examples/demo-todo-app.spec.js` contains 449 lines of professional Playwright test code. It demonstrates:

- `test.describe()` grouping with `beforeEach` and `afterEach`
- `getByRole()`, `getByLabel()`, `getByPlaceholder()`, `getByTestId()` — all the preferred locator types
- `toHaveText()` with arrays for bulk assertion
- `nth()`, `first()`, `.filter()` for list handling
- `page.evaluate()` for direct JavaScript execution in the browser
- Helper functions properly defined outside test blocks and imported where needed

This file is sitting in the project and has not influenced how a single hand-written test was structured. Read it. Model your work on it. The gap between `demo-todo-app.spec.js` and `eventhub_Login.spec.js` is the gap between what exists and what is expected.

---

## Section 6 — Remediation Plan (Ordered by Impact)

### Phase A — Stop the Bleeding (Do Before Writing Any New Test)

| Action | File | Why |
|---|---|---|
| Remove `test.only` | `ownWritten.spec.js:31` | Silent test skipping is a hidden defect |
| Delete or fill the two empty files | `eventhub_EventBook.spec.js`, `login_Helper.js` | Dead structure is misleading |
| Delete `e2e/example.spec.js` | `e2e/` folder | It never runs — it is waste |
| Change `headless: false` to `headless: true` | `playwright.config.js` | CI will break with current setting |
| Add `trace`, `screenshot`, `video` on failure | `playwright.config.js` | Without these, CI failures are undebuggable |
| Uncomment and configure `baseURL` | `playwright.config.js` | No test should hardcode a full URL |
| Remove `waitForTimeout(3000)` | `eventhub_Login.spec.js:22` | Explicit sleeps are always wrong |
| Add npm scripts | `package.json` | Basic usability |

---

### Phase B — Build What Was Claimed to Be Built

| Action | What It Means |
|---|---|
| Move helper functions out of spec into `login_Helper.js` | Make the architecture match the folder structure |
| Upgrade POM classes to include action methods | `login()`, `navigateToEvents()`, `searchForEvent()`, `bookEvent()` |
| Replace XPath locators with CSS or `getBy*` equivalents | Every `//` prefix in a locator is a smell |
| Wrap all tests in `test.describe()` blocks | Logical grouping, meaningful reports |
| Fill `eventhub_EventBook.spec.js` | The booking flow exists as code — move it there |

---

### Phase C — Reach the Minimum Bar for a Real Framework

| Action | Playwright Feature to Learn |
|---|---|
| Extract login into a custom fixture | `test.extend()`, `use()` pattern |
| Implement `globalSetup` + `storageState` | Authentication that does not repeat UI login per test |
| Add the `projects` block to config | Multi-browser, mobile, named environments |
| Write one negative test per feature | Invalid credentials, empty search, missing field |
| Write one API test | `request` fixture, `page.route()` |
| Add TypeScript | Migrate config to `playwright.config.ts`, add `tsconfig.json` |

---

### Phase D — What Separates a Mid from a Lead

These are not current gaps — they are the next target after Phase C is solid:

| Topic | Why It Matters |
|---|---|
| `page.route()` for network mocking | Test error states without needing the backend to produce them |
| `storageState` for authenticated fixtures | Eliminates repeated UI login across an entire suite |
| Sharding for CI parallelism | `--shard=1/4` splits a large suite across CI jobs |
| Custom reporter | Teams with specific reporting requirements (Allure, CTRF, custom dashboards) |
| Component testing (`@playwright/experimental-ct`) | Playwright's reach into unit/component test territory |
| Visual regression with `toHaveScreenshot()` | Catch unintended visual changes automatically |
| Accessibility assertions with `axe-playwright` | Accessibility is a compliance requirement in most enterprise environments |

---

## Summary Verdict

| Area | Current State | What Is Expected |
|---|---|---|
| Test architecture | Locator storage + inline helpers | POM with actions + custom fixtures |
| Locator strategy | XPath-first | `getBy*`-first, XPath as last resort |
| Config | Incomplete, will break CI | Full `projects` block, `baseURL`, trace, screenshot |
| Test coverage | Happy path only | Happy path + negative cases + edge cases |
| JS quality | Learning-level, some wrong patterns | Consistent, `===`, `else if`, no implicit coercion |
| TypeScript | Not present | Expected in any 2026 Playwright framework |
| API testing | Not present | Required for any mid-level role |
| CI | Exists, will fail | Needs headless fix, matrix, artifact retention |
| Test data | Hardcoded inline | Constants at minimum, data files for scale |

The JavaScript fundamentals work in `javascriptLearning/` shows genuine curiosity and the right learning approach — reading docs, testing edge cases, writing down *why*. That habit is the most valuable thing in this repo. Apply it to fixing the specific issues above, one at a time, and the framework will become hirable-quality. But the current state of the test framework itself does not reflect that same rigour.

---

*Audit written for practical remediation, not encouragement. Each finding above has a direct fix. Work through Phase A completely before writing any new test.*

