import { test, expect } from "@playwright/test";
import loginPageLocator from "../pages-locator/login_page_locator.js";
import eventPageLocator from "../pages-locator/events_page_locator.js";
import { LoginHelper } from "../helper-functions/login_Helper.js";
//import 'dotenv/config'

test("Login page redirect and search", async ({ page }) => {
  //await page.goto(process.env.loginURL);
  //const loginPageLocate = new loginPageLocator(page);
  const eventsSearch = new eventPageLocator(page);
  const loginHelp = new LoginHelper(page);

  await loginHelp.login(); //This is an example of using the class and function of the class

  await eventNavigation(
    eventsSearch.eventTextButtonSelector,
    eventsSearch.eventSearchBar,
    eventsSearch.bookNowButton,
  );

  await page.waitForTimeout(3000); //This is added to view the action visually
});

async function eventNavigation(
  eventTextButtonSelector,
  eventSearchBar,
  bookNowButton,
) {
  // Moving to event section and search for particular event and click on the book button
  await expect(eventTextButtonSelector).toBeEnabled();
  await eventTextButtonSelector.click();

  await expect(eventSearchBar).toBeEditable();
  await eventSearchBar.fill("Diwali");

  await expect(bookNowButton).toBeEnabled();
  await bookNowButton.click();
}
