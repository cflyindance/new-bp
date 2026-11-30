import type { ModuleSettingCatalogGroup, ModuleSettingCatalogItem } from "./module-settings-catalog";
import "./store-information-ui.css";

/** Keep the original rows and their preset/RBAC filtering; only change presentation. */
export function renderStoreInformationPage(
  path: string,
  groups: ModuleSettingCatalogGroup[],
  renderRows: (items: ModuleSettingCatalogItem[]) => string,
): string {
  const page = path.startsWith("/stores/profile") ? "profile" : path.startsWith("/stores/hours") ? "hours" : "settings";
  const items = groups.flatMap(group => group.items);
  const renderItem = (seq: number) => renderRows(items.filter(item => item.seq === seq));
  const profile = `<div class="store-profile-layout">
    <nav class="store-profile-index" aria-label="门店档案分区">
      ${[["基本资料", "basic"], ["联系与展示", "contact"], ["内部编码", "codes"], ["服务与授权信息", "service"]].map(([title, key]) =>
        items.some(item=>item.seq===417) ? `<button type="button" data-store-section="${key}" ${key === "basic" ? 'aria-current="location"' : ""}>${title}</button>` : "").join("")}
      ${items.some(item=>item.seq===433) ? '<button type="button" data-store-section="logo">门店 LOGO</button>' : ""}
    </nav>
    <div class="store-profile-content"><ul class="store-information-rows">${renderItem(417)}</ul>
      ${items.some(item=>item.seq===433) ? `<section class="store-profile-section" data-store-section-target="logo"><h2>门店 LOGO</h2><ul class="store-information-rows store-logo-row">${renderItem(433)}</ul></section>` : ""}
    </div></div>`;
  return `<div class="store-information-page" data-store-information-page="${page}">
    ${page === "profile" ? profile : `<section class="store-information-surface"><ul class="store-information-rows">${renderRows(items)}</ul></section>`}
  </div>`;
}

export function bindStoreInformationSections(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-store-section]").forEach(button => {
    button.addEventListener("click", () => {
      const key = button.dataset.storeSection;
      const root = button.closest("[data-store-information-page]");
      root?.querySelector<HTMLElement>(`[data-store-section-target="${key}"]`)?.scrollIntoView({block:"start", behavior:"smooth"});
      root?.querySelectorAll("[data-store-section]").forEach(item => item.removeAttribute("aria-current"));
      button.setAttribute("aria-current", "location");
    });
  });
}
