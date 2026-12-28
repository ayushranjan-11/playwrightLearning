//This page should ideally handle the login into the application
// I am thinking of adding the login method as independent as possible so that, it can take username, password on fly and try to login with that in application
// p.font-medium
//import { expect } from "@playwright/test";
import loginPageLocator from "../pages-locator/login_page_locator.js";

export class LoginHelper {
  constructor(page) {
    this.page = page;
  }

  async login() {
    const loginPageLocate = new loginPageLocator(this.page);
    await this.page.goto(process.env.LOGIN_URL);

    //await expect(usernameSelector).toBeEditable(); //playwright does this automatically
    await loginPageLocate.usernameSelector.fill(process.env.LOGIN_USERNAME);

    //await expect(passwordSelector).toBeEditable(); //playwright does this automatically
    await loginPageLocate.passwordSelector.fill(process.env.LOGIN_PASSWORD);

    //await expect(loginButtonSelector).toBeEnabled(); //playwright does this automatically
    await loginPageLocate.loginButtonSelector.click();
  }
}
