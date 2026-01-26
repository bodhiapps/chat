import type { Page } from '@playwright/test';

interface LoginPageConfig {
  authUrl: string;
  authRealm: string;
  username: string;
  password: string;
}

export class LoginPage {
  readonly page: Page;
  readonly config: LoginPageConfig;

  selectors = {
    loginButton: '[data-testid="btn-auth-login"]',
    keycloakUsername: '#username',
    keycloakPassword: '#password',
    keycloakSubmit: '#kc-login',
    authSection: '[data-testid="section-auth"]',
  };

  constructor(page: Page, config: LoginPageConfig) {
    this.page = page;
    this.config = config;
  }

  async waitForUnauthenticated(): Promise<void> {
    await this.page
      .locator(`${this.selectors.authSection}[data-teststate="unauthenticated"]`)
      .waitFor();
  }

  async waitForAuthenticated(): Promise<void> {
    await this.page
      .locator(`${this.selectors.authSection}[data-teststate="authenticated"]`)
      .waitFor();
  }

  async clickLoginButton(): Promise<void> {
    await this.page.locator(this.selectors.loginButton).click();
  }

  async fillKeycloakCredentials(): Promise<void> {
    await this.page.waitForSelector(this.selectors.keycloakUsername);
    await this.page.fill(this.selectors.keycloakUsername, this.config.username);
    await this.page.fill(this.selectors.keycloakPassword, this.config.password);
  }

  async submitKeycloakForm(): Promise<void> {
    await this.page.click(this.selectors.keycloakSubmit);
  }

  async waitForRedirectBack(expectedPathPattern: RegExp = /.*\/chat\//): Promise<void> {
    await this.page.waitForURL(expectedPathPattern);
  }

  async performOAuthLogin(expectedRedirectPattern?: RegExp): Promise<void> {
    // await this.waitForUnauthenticated();
    await this.clickLoginButton();
    await this.page.waitForURL(/.*keycloak.*/);
    await this.fillKeycloakCredentials();
    await this.submitKeycloakForm();
    await this.waitForRedirectBack(expectedRedirectPattern);
    await this.waitForAuthenticated();
  }

  async isAuthenticated(): Promise<boolean> {
    const authSection = this.page.locator(this.selectors.authSection);
    const state = await authSection.getAttribute('data-teststate');
    return state === 'authenticated';
  }
}
