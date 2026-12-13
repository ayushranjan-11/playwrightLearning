// @ts-check
import { defineConfig, devices } from "@playwright/test";
import "dotenv/config"; //This import is helping in reading the .env file on other test files directly

/**
 * Read environment variables from file.
 * https://github.com/motdotla/dotenv
 */
// import dotenv from 'dotenv';
// import path from 'path';
// dotenv.config({ path: path.resolve(__dirname, '.env') });

/**
 * @see https://playwright.dev/docs/test-configuration
 */
export default defineConfig({
  testDir: "./tests",
  /* Run tests in files in parallel */
  fullyParallel: false,
  /* Fail the build on CI if you accidentally left test.only in the source code. */
  forbidOnly: !!process.env.CI,
  /* Retry on CI only */
  retries: process.env.CI ? 2 : 0,
  /* Opt out of parallel tests on CI. */
  workers: process.env.CI ? 1 : undefined,
  /* Reporter to use. See https://playwright.dev/docs/test-reporters */
  reporter: "html",
  /* Shared settings for all the projects below. See https://playwright.dev/docs/api/class-testoptions. */
  timeout: 60 * 1000,
  expect: {
    timeout: 5000,
  },
  use: {
    launchOptions: {
      // 1
      args: ["--start-maximized"], //doesn't work if we are using browser other than chromium
    },
    /* Base URL to use in actions like `await page.goto('/')`. */
    baseURL: process.env.LOGIN_URL, //This is unable to be accessed so check how to access this in test cases

    /* Collect trace when retrying the failed test. See https://playwright.dev/docs/trace-viewer */
    browserName: "chromium",
    headless: false,
    viewport: null,
  },

  /* Configure projects for major browsers */

  /* Run your local dev server before starting the tests */
  // webServer: {
  //   command: 'npm run start',
  //   url: 'http://localhost:3000',
  //   reuseExistingServer: !process.env.CI,
  // },
});
