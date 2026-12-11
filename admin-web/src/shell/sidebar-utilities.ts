import { renderSidebarUserCenter } from "../auth/user-center";
import { getUiLocale, t, type UiLocale } from "../i18n";
import { setInterfaceLocale } from "./ui-locale-control";

const languageIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 5h12M9 3v2m4 0a14 14 0 0 1-10 11m2-7a12 12 0 0 0 6 6m2 6 4.5-10L22 21m-7.5-3h6"/></svg>';
const moonIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M20 15a8 8 0 0 1-11-11 8 8 0 1 0 11 11Z"/></svg>';
const sunIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>';

const moreIcon = '<svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>';

export function renderSidebarUtilities(serviceCenterHref?: string, moreContent = ""): string {
  const locale = getUiLocale();
  const languageLabel = t("locale.label");
  const moreLabel = t("shell.sidebarMore");
  const themeLabel = document.documentElement.classList.contains("dark")
    ? t("header.themeLightToggle") : t("header.themeToggle");
  return `<div class="sidebar-utilities" data-sidebar-utilities role="group" aria-label="${t("shell.sidebarUtilities")}">
    ${renderSidebarUserCenter(serviceCenterHref)}
    <div data-sidebar-locale data-sidebar-utility-popup>
      <button type="button" class="sidebar-utility-button" data-sidebar-locale-toggle data-sidebar-popup-toggle data-tooltip="${languageLabel}" aria-label="${languageLabel}" aria-controls="sidebar-locale-options" aria-expanded="false">${languageIcon}</button>
      <div id="sidebar-locale-options" data-sidebar-popup-menu class="sidebar-utility-menu sidebar-locale-menu hidden" role="group" aria-label="${languageLabel}">
        <button type="button" data-sidebar-locale-option="zh" aria-pressed="${locale === 'zh'}"><span>${t("locale.optionZh")}</span><span aria-hidden="true">✓</span></button>
        <button type="button" data-sidebar-locale-option="en" aria-pressed="${locale === 'en'}"><span>${t("locale.optionEn")}</span><span aria-hidden="true">✓</span></button>
      </div>
    </div>
    <button type="button" id="theme-toggle" data-theme-toggle class="sidebar-utility-button" data-tooltip="${themeLabel}" aria-label="${themeLabel}"><span class="dark:hidden">${moonIcon}</span><span class="hidden dark:block">${sunIcon}</span></button>
    ${moreContent ? `<div data-sidebar-more data-sidebar-utility-popup>
      <button type="button" class="sidebar-utility-button" data-sidebar-tools-more-toggle data-sidebar-popup-toggle data-tooltip="${moreLabel}"
        aria-label="${moreLabel}" aria-controls="sidebar-more-options" aria-expanded="false">${moreIcon}</button>
      <div id="sidebar-more-options" data-sidebar-popup-menu class="sidebar-utility-menu sidebar-more-menu hidden" role="group" aria-label="${moreLabel}">
        ${moreContent}
      </div>
    </div>` : ""}
  </div>`;
}

export function bindSidebarUtilities(onLocaleChange: () => void): void {
  const footer = document.querySelector<HTMLElement>("[data-sidebar-utilities]");
  if (!footer || footer.dataset.bound) return;
  footer.dataset.bound = "1";

  const theme = footer.querySelector<HTMLButtonElement>("[data-theme-toggle]");
  theme?.addEventListener("click", () => {
    const dark = document.documentElement.classList.toggle("dark");
    const label = dark ? t("header.themeLightToggle") : t("header.themeToggle");
    theme.setAttribute("aria-label", label);
    theme.dataset.tooltip = label;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0f172a" : "#f8fafc");
  });

  footer.querySelectorAll<HTMLElement>("[data-sidebar-utility-popup]").forEach(bindSidebarPopup);
  footer.querySelectorAll<HTMLButtonElement>("[data-sidebar-locale-option]").forEach((option) => {
    option.addEventListener("click", () => {
      const locale: UiLocale = option.dataset.sidebarLocaleOption === "en" ? "en" : "zh";
      if (locale === getUiLocale()) return;
      setInterfaceLocale(locale);
      onLocaleChange();
      document.querySelector<HTMLElement>("[data-sidebar-locale-toggle]")?.focus();
    });
  });
}

function setSidebarPopupOpen(root: HTMLElement, open: boolean): void {
  root.querySelector("[data-sidebar-popup-toggle]")?.setAttribute("aria-expanded", String(open));
  const menu = root.querySelector<HTMLElement>("[data-sidebar-popup-menu]");
  if (!menu) return;
  menu.inert = !open;
  menu.classList.toggle("hidden", !open);
}

export function bindSidebarPopup(root: HTMLElement): void {
  const toggle = root.querySelector<HTMLButtonElement>("[data-sidebar-popup-toggle]");
  const menu = root.querySelector<HTMLElement>("[data-sidebar-popup-menu]");
  if (!toggle || !menu) return;

  toggle.addEventListener("click", (event) => {
    const open = toggle.getAttribute("aria-expanded") !== "true";
    setSidebarPopupOpen(root, open);
    const more = root.hasAttribute("data-sidebar-more");
    if (!open || (event.detail !== 0 && !root.hasAttribute("data-sidebar-locale"))) return;
    const option = more ? null : menu.querySelector<HTMLElement>('[aria-pressed="true"]');
    (option ?? menu.querySelector<HTMLElement>("button"))?.focus();
  });
  menu.addEventListener("click", (event) => {
    if (!(event.target instanceof Element) || !event.target.closest("button")) return;
    const restoreFocus = root.contains(document.activeElement);
    setSidebarPopupOpen(root, false);
    if (restoreFocus && toggle.isConnected && !event.target.closest("[data-ai-assistant-open]")) toggle.focus();
  });
  root.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || toggle.getAttribute("aria-expanded") !== "true") return;
    event.stopPropagation();
    setSidebarPopupOpen(root, false);
    toggle.focus();
  });
  root.addEventListener("focusout", (event) => {
    if (event.relatedTarget instanceof Node && !root.contains(event.relatedTarget)) {
      setSidebarPopupOpen(root, false);
    }
  });

  if (!document.documentElement.dataset.sidebarPopupDismissBound) {
    document.documentElement.dataset.sidebarPopupDismissBound = "1";
    document.addEventListener("click", (event) => {
      if (!(event.target instanceof Node)) return;
      const target = event.target;
      document.querySelectorAll<HTMLElement>("[data-sidebar-utility-popup]").forEach((popup) => {
        if (!popup.contains(target)) setSidebarPopupOpen(popup, false);
      });
    }, true);
  }
}
