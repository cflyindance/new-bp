import type { ModuleSettingCatalogGroup, ModuleSettingCatalogItem } from "./module-settings-catalog";
import "./store-information-ui.css";
import { renderSettingsCategoryLayout, bindSettingsCategoryLayouts } from "./settings-category-layout";
import "./order-settings-cards.css";
import { renderPageStorePickerBar } from "../shell/page-store-picker";

/** Keep the original rows and their preset/RBAC filtering; only change presentation. */
export function renderStoreInformationPage(
  path: string,
  groups: ModuleSettingCatalogGroup[],
  renderRows: (items: ModuleSettingCatalogItem[]) => string,
  actions = "",
): string {
  const page = path.startsWith("/stores/profile") ? "profile" : path.startsWith("/stores/hours") ? "hours" : "settings";
  const items = groups.flatMap(group => group.items);
  const renderItem = (seq: number) => renderRows(items.filter(item => item.seq === seq));
  if (page === "settings") {
    const categories = groups.map(group => ({key: group.groupKey, title: group.groupTitle, targetId: `store-settings-${group.groupKey}`}));
    const body = groups.map(group => `<section id="store-settings-${group.groupKey}" class="order-settings-cards" data-store-settings-category="${group.groupKey}"><header class="order-settings-heading"><h3>${group.groupTitle}</h3></header><ul class="store-information-rows store-settings-rows">${renderRows(group.items)}</ul></section>`).join("");
    return `<div class="store-information-page order-settings-scroll order-settings-with-nav store-settings-workspace" data-store-information-page="settings"><header class="order-settings-page-heading"><h2>设置</h2><div class="order-settings-header-actions">${renderPageStorePickerBar(true)}${actions}</div></header>${renderSettingsCategoryLayout("/stores/settings", categories, body, {mode: "anchors"})}</div>`;
  }
  const profile = `<div class="store-profile-layout">
    <div class="store-profile-content"><ul class="store-information-rows">${renderItem(417)}</ul>
      ${items.some(item=>item.seq===433) ? `<section class="store-profile-section" data-store-section-target="logo"><h2>门店 LOGO</h2><ul class="store-information-rows store-logo-row">${renderItem(433)}</ul></section>` : ""}
    </div></div>`;
  const title = page === "profile" ? "门店档案" : "营业时间";
  return `<div class="store-information-page order-settings-scroll order-settings-with-nav store-information-workspace-page" data-store-information-page="${page}">
    <header class="order-settings-page-heading"><h2>${title}</h2><div class="order-settings-header-actions">${renderPageStorePickerBar(true)}${actions}</div></header>
    <div class="store-information-body">${page === "profile" ? profile : `<section class="store-information-surface"><ul class="store-information-rows">${renderRows(items)}</ul></section>`}</div>
  </div>`;
}

export function bindStoreInformationSections(): void {
  document.querySelectorAll<HTMLElement>(".store-settings-workspace").forEach(root => {
    bindSettingsCategoryLayouts(root);
    const scroll = root.querySelector<HTMLElement>("[data-settings-category-scroll]");
    scroll?.addEventListener("scroll", () => {
      const active = root.querySelector<HTMLAnchorElement>('[data-settings-category-link][aria-current="true"]');
      if (active && location.hash !== active.hash) history.replaceState(null, "", active.hash);
    }, {passive: true});
  });
}
