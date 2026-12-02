import { getStaffLoginAccountByEmail as getEnterpriseAccountByEmail } from '../permissions/enterprise-staff-account-store';
import { validateBrandLogin,recordBrandSuccessfulLogin } from './brand-access-runtime';
/** 演示登录：员工维护账号优先，兼容 Menusifu 企业邮箱 + 演示密码 */

import { recordSystemLoginLog } from "./login-log-store";
import { isMenusifuEmail } from "./email-utils";
import { getStaffLoginAccountByEmail } from "../permissions/staff-account-store";
import loginRestaurantUrl from "./login-restaurant.jpg";
import "../styles/merchant-login.css";

export const LOGIN_PATH = "/login";

const AUTH_STORAGE_KEY = "menusifu-admin-auth:v1";
const AUTH_EMAIL_KEY = "menusifu-admin-auth-email";

/** 演示环境固定密码 */
export const DEMO_LOGIN_PASSWORD = "Menusifu666";
export const DEMO_LOGIN_ACCOUNT = "demo.menusifu.cn";

export function getAuthenticatedEmail(): string | null {
  try {
    const email = sessionStorage.getItem(AUTH_EMAIL_KEY)?.trim();
    return email || null;
  } catch {
    return null;
  }
}

export function isAuthenticated(): boolean {
  try {
    if (getAuthenticatedEmail()) return true;
    return sessionStorage.getItem(AUTH_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function setAuthenticated(email: string): void {
  const normalized = email.trim().toLowerCase();
  try {
    sessionStorage.setItem(AUTH_STORAGE_KEY, "1");
    sessionStorage.setItem(AUTH_EMAIL_KEY, normalized);
  } catch {
    /* ignore */
  }
}

export function clearAuthenticated(): void {
  try {
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    sessionStorage.removeItem(AUTH_EMAIL_KEY);
  } catch {
    /* ignore */
  }
}

export { isMenusifuEmail } from "./email-utils";

export function validateLoginCredentials(email: string, password: string): string | null {
  const trimmedEmail = email.trim();
  if (!trimmedEmail) return "请输入登录账号";
  if (trimmedEmail.toLowerCase() !== DEMO_LOGIN_ACCOUNT && !isMenusifuEmail(trimmedEmail)) {
    return "请输入演示账号 demo.menusifu.cn 或 Menusifu 企业邮箱";
  }

  const enterprise = getEnterpriseAccountByEmail(trimmedEmail);
  if (enterprise) {
    if (!enterprise.enabled) return "该账号已停用，请联系管理员";
    if (enterprise.password !== password) return "密码不正确";
    return null;
  }
  const brandLogin = validateBrandLogin(trimmedEmail, password);
  if (brandLogin !== undefined) return brandLogin;
  const maintained = getStaffLoginAccountByEmail(trimmedEmail);
  if (maintained) {
    if (!maintained.enabled) return "该账号已停用，请联系管理员";
    if (maintained.password !== password) return "密码不正确";
    return null;
  }

  if (password !== DEMO_LOGIN_PASSWORD) return "密码不正确";
  return null;
}

export function renderLoginPage(): string {
  return `
    <main class="merchant-login">
      <div class="merchant-login-card">
        <div class="merchant-login-brand">
          <img src="${loginRestaurantUrl}" alt="" width="960" height="1200">
          <div class="merchant-login-brand-copy">
            <span class="merchant-login-brand-icon"><svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h2v7"/></svg></span>
            <p>MenuSifu<span>智慧餐饮系统</span></p>
          </div>
        </div>
        <form class="merchant-login-form" data-login-form novalidate>
          <h1>登录</h1>
          <div class="merchant-login-field">
            <label for="login-email">登录账号</label>
            <input
              id="login-email"
              name="email"
              type="text"
              inputmode="email"
              autocomplete="username"
              value="${DEMO_LOGIN_ACCOUNT}"
              aria-describedby="login-email-hint"
              required
              data-login-email
            />
            <p id="login-email-hint">也支持 MenuSifu 企业邮箱（@menusifu.cn / @menusifu.com）</p>
          </div>
          <div class="merchant-login-field">
            <label for="login-password">密码</label>
            <input
              id="login-password"
              name="password"
              type="password"
              autocomplete="current-password"
              value="${DEMO_LOGIN_PASSWORD}"
              aria-describedby="login-password-hint"
              required
              data-login-password
            />
            <p id="login-password-hint">演示密码已预填。员工账号请使用管理员分配的密码。</p>
          </div>
          <p class="merchant-login-error hidden" role="alert" data-login-error></p>
          <button class="merchant-login-submit" type="submit">登录</button>
        </form>
      </div>
    </main>`;
}

export function bindLoginPage(onSuccess: () => void): void {
  const form = document.querySelector<HTMLFormElement>("[data-login-form]");
  if (!form || form.dataset.loginBound === "1") return;
  form.dataset.loginBound = "1";

  const emailInput = form.querySelector<HTMLInputElement>("[data-login-email]");
  const passwordInput = form.querySelector<HTMLInputElement>("[data-login-password]");
  const errorEl = form.querySelector<HTMLElement>("[data-login-error]");

  const showError = (message: string): void => {
    if (!errorEl) return;
    errorEl.textContent = message;
    errorEl.classList.toggle("hidden", !message);
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const email = emailInput?.value ?? "";
    const password = passwordInput?.value ?? "";
    const err = validateLoginCredentials(email, password);
    if (err) {
      showError(err);
      passwordInput?.focus();
      return;
    }
    showError("");
    const account = email.trim();
    setAuthenticated(account);
    recordBrandSuccessfulLogin(account);
    recordSystemLoginLog(account);
    onSuccess();
  });
}
