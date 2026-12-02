import { bindBrandMenuStructurePicker, emptyBrandMenuStructureByLine, readBrandMenuStructureByLineFromPicker,
  renderBrandMenuStructurePickerHtml, selectedBrandMenuDishesByLine } from "../config/brand-menu-structure-picker-ui";
import { brandStoresForPath } from "../auth/brand-access-runtime";
import { getScopedFilterOptions } from "../auth/session-scope";
import { resolveEffectiveScope, toDemoScenarioScope } from "../auth/effective-scope-api";
import { getEnterpriseMerchantSnapshotForAuthorization } from "../config/enterprise-merchant-store";
import { listDemoCampaignPerformance } from "../demo-scenario/adapters/marketing-demo-adapter";
import { ensureDemoScenario } from "../demo-scenario/demo-scenario-browser";
import { renderStandalonePageHeader } from "../ui/standalone-page-header";
import { cloudStatus, cloudTypes, emptyTier, isPriced, newCampaign, maxTimeSlots, pricingSource, statuses, typeKeys,
  type Campaign, type CloudStore, type CloudType, type ProductRule, type ProductScope } from "./domain";
import { btn, esc, option, pricedProducts, pricingStatus, renderStep, steps } from "./form";
import { normalizeLegacyCampaign, sampleCampaigns, sharedCampaign } from "./demo";
import { renderCloudDetail, renderCloudSubmission } from "./detail";
import "./page.css";

export const CLOUD_PROMOTIONS_PATH = "/promotions/cloud";
export const renderCloudPromotions = () => '<section class="cloud-promotions" data-cloud-promotions></section>';

const collectionKeys = ["stores", "weekdays", "monthdays", "channels", "orders", "benefits"] as const;
const filterDefaults = { type: "", start: "", end: "", status: "", store: "" };
type CollectionKey = typeof collectionKeys[number];
type Filter = typeof filterDefaults;
type View = "list" | "choose" | "edit" | "details";
type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
const typeGroups: [string, CloudType[]][] = [
  ["折扣", ["discount", "quantity"]],
  ["赠送", ["amountGift", "gift"]],
  ["商品定价", ["special", "member"]],
];

function productRule(campaign: Campaign, key: string): ProductRule {
  if (key === "products") return campaign.products;
  const [, i, role] = key.split(".");
  return campaign.tiers[Number(i)][role === "buy" ? "buy" : "reward"];
}

export function bindCloudPromotions(mount: ParentNode, scope: string, editable: boolean, provideSamples: boolean): void {
  const root = mount.querySelector<HTMLElement>("[data-cloud-promotions]");
  if (!root) return;
  const page = root;
  const effectiveScope = resolveEffectiveScope();
  const availableIds = effectiveScope.perspective === "store" ? effectiveScope.storeIds
    : brandStoresForPath(getScopedFilterOptions().stores.map(store => store.value), CLOUD_PROMOTIONS_PATH);
  const metadata = new Map(getEnterpriseMerchantSnapshotForAuthorization().stores.map(store => [store.storeId, store]));
  const stores = [...new Set(availableIds)].flatMap((id): CloudStore[] => {
    const store = metadata.get(id);
    return store ? [{ id, name: store.name, address: store.address ?? "" }] : [];
  });
  const storeIds = new Set(stores.map(store => store.id));
  const samples = provideSamples ? sampleCampaigns(stores) : [];
  if (provideSamples && stores.length) {
    const scenarioScope = { ...toDemoScenarioScope(effectiveScope), storeIds: [...storeIds] };
    try {
      samples.unshift(...listDemoCampaignPerformance(ensureDemoScenario(), scenarioScope).map(campaign => sharedCampaign(campaign, stores)));
    } catch {
      // The page examples remain available if the shared scenario cannot be read.
    }
  }
  const sampleById = new Map(samples.map(sample => [sample.id, sample]));
  const storageKey = "merchant-cloud-promotions:prototype:v1:" + scope;
  let stored: string | null = null;
  let records: Campaign[] = [];
  let readError = false;
  try {
    stored = localStorage.getItem(storageKey);
    records = stored === null ? [] : JSON.parse(stored);
    if (!Array.isArray(records)) throw new Error("Invalid promotion records");
    records = records.map(record => normalizeLegacyCampaign(record, stores));
    const existing = new Set(records.map(record => record.id));
    records.push(...samples.filter(record => !existing.has(record.id)));
  } catch {
    readError = true;
    records = [];
  }

  let view: View = "list";
  let editor: Campaign | null = null;
  let initial = "";
  let editorOrigin: "list" | "choose" = "list";
  const openFields = new Map<string, boolean>();
  const storeSearch = { pricing: "", participation: "" };
  let visiblePricingSource: "center" | "local" = "local";
  let selectedStoresBySource: Partial<Record<"center" | "local", string[]>> = {};
  let step = 0;
  let filter = { ...filterDefaults };
  let filterInput = { ...filterDefaults };
  let pageIndex = 1;
  let pageSize = 10;
  let sort: "start" | "end" | "" = "";
  let direction = 1;
  let notice = "";

  function persist(next: Campaign[]): boolean {
    try {
      if (localStorage.getItem(storageKey) !== stored) {
        notice = "活动已在其他页面更新，请刷新后重试。";
        return false;
      }
      const value = JSON.stringify(next.filter(record => JSON.stringify(record) !== JSON.stringify(sampleById.get(record.id))));
      localStorage.setItem(storageKey, value);
      stored = value;
      records = next;
      notice = "";
      return true;
    } catch {
      notice = "保存失败，请重试。";
      return false;
    }
  }

  function backButton(label = "返回云促销列表") {
    return btn("返回", "back", `aria-label="${label}"`);
  }
  function dialog(title: string, content: string, confirm: string, action: () => boolean | void) {
    const node = document.createElement("dialog");
    node.className = "cloud-dialog";
    node.setAttribute("aria-label", title);
    node.innerHTML = renderStandalonePageHeader({ titleHtml: title, level: 2,
      backHtml: '<button type="button" data-cloud-close aria-label="关闭">关闭</button>',
      actionsHtml: `<button type="button" class="cloud-primary" data-cloud-confirm>${confirm}</button>` }) + content +
      '<p role="alert" class="cloud-error" data-cloud-dialog-error></p>';
    page.append(node);
    node.addEventListener("close", () => node.remove());
    node.querySelector("[data-cloud-close]")?.addEventListener("click", () => node.close());
    node.querySelector("[data-cloud-confirm]")?.addEventListener("click", () => {
      if (action() === false) {
        node.querySelector("[data-cloud-dialog-error]")!.textContent = notice;
      } else if (node.open) node.close();
    });
    node.showModal();
    return node;
  }

  function list() {
    const rows = records.filter(row => (!filter.type || row.type === filter.type) &&
      (!filter.status || cloudStatus(row) === filter.status) && (!filter.store || row.stores.includes(filter.store)) &&
      (!filter.start || (!!row.values.endDate && row.values.endDate >= filter.start)) &&
      (!filter.end || (!!row.values.startDate && row.values.startDate <= filter.end)));
    if (sort) {
      const key = sort === "start" ? "startDate" : "endDate";
      rows.sort((a, b) => direction * (a.values[key] || "").localeCompare(b.values[key] || ""));
    }
    const pages = Math.max(1, Math.ceil(rows.length / pageSize));
    pageIndex = Math.min(pageIndex, pages);
    const controls = (name: string, label: string, choices: [string, string][]) =>
      `<label>${label}<select name="${name}">${[option("", "全部", filterInput[name as keyof Filter]), ...choices.map(([value, nameLabel]) => option(value, nameLabel, filterInput[name as keyof Filter]))].join("")}</select></label>`;
    const dateHeading = (field: "start" | "end", label: string) => `<th aria-sort="${sort === field ? direction === 1 ? "ascending" : "descending" : "none"}">${btn(label + (sort === field ? direction === 1 ? " ↑" : " ↓" : ""), "sort", `class="cloud-link" data-target="${field}"`)}</th>`;
    const permitted = editable && !readError && stores.length > 0;
    return `<div class="cloud-list"><form class="cloud-toolbar" data-cloud-filter><div class="cloud-filter-fields">
      ${controls("type", "活动类型", typeKeys.map(type => [type, cloudTypes[type][0]]))}
      <label>开始日期<input type="date" name="start" value="${esc(filterInput.start)}"></label>
      <label>结束日期<input type="date" name="end" value="${esc(filterInput.end)}"></label>
      ${controls("status", "活动状态", statuses.map(status => [status, status]))}
      ${controls("store", "参与门店", stores.map(store => [store.id, store.name]))}
      </div><div class="cloud-actions cloud-filter-actions"><button type="submit">确认筛选</button>${btn("清空条件", "clear", 'class="cloud-link"')}</div>
      ${permitted ? btn("创建促销", "create", 'class="cloud-primary cloud-create"') : ""}</form>
      <div class="cloud-table"><table><thead><tr><th>名称</th><th>类型</th>${dateHeading("start", "开始日期")}${dateHeading("end", "结束日期")}<th>状态</th><th>操作</th></tr></thead><tbody>
        ${rows.slice((pageIndex - 1) * pageSize, pageIndex * pageSize).map(row => {
          const status = cloudStatus(row);
          const attrs = `data-id="${esc(row.id)}" class="cloud-link"`;
          return `<tr><td>${btn(esc(row.values.name || "未命名活动"), "details", attrs)}</td><td>${cloudTypes[row.type][0]}</td><td>${esc(row.values.startDate || "—")}</td><td>${esc(row.values.endDate || "—")}</td>
            <td><span class="cloud-status" data-status="${status}">${status}</span></td><td><div class="cloud-actions">
            ${permitted ? (status === "草稿" ? btn("编辑", "edit", attrs) : "") + btn("复制", "copy", attrs) +
              (status === "进行中" || status === "已排期" ? btn("取消活动", "cancel", attrs) : "") : ""}</div></td></tr>`;
        }).join("") || `<tr><td colspan="6" class="cloud-empty">${readError ? "读取活动失败" : records.length ? "没有符合条件的活动" : "暂无云促销活动"}</td></tr>`}
      </tbody></table></div>
      <footer class="cloud-pagination"><span>共 ${rows.length} 项</span><div class="cloud-actions">
      ${btn("上一页", "prev-page", pageIndex === 1 ? "disabled" : "")}
      <div class="cloud-page-buttons" aria-label="页码">${Array.from({ length: Math.min(5, pages) }, (_, i) => i + Math.max(1, Math.min(pageIndex - 2, pages - 4))).map(page => btn(String(page), "page", `data-target="${page}" aria-label="第 ${page} 页" ${page === pageIndex ? 'aria-current="page"' : ""}`)).join("")}</div>
      ${btn("下一页", "next-page", pageIndex === pages ? "disabled" : "")}
      <label>每页<select data-cloud-page-size>${[10, 20, 50, 100].map(size => option(String(size), String(size), String(pageSize))).join("")}</select></label>
      <label>跳页<input aria-label="跳转到页码" type="number" min="1" max="${pages}" value="${pageIndex}" data-cloud-jump></label>${btn("跳转", "jump-page")}</div></footer>
      <p role="status" class="cloud-error" data-cloud-notice>${esc(notice)}</p></div>`;
  }

  function render() {
    const previousFields = page.querySelector<HTMLElement>("[data-cloud-step-body]");
    const scroll = previousFields?.dataset.step === String(step) ? previousFields.scrollTop : 0;
    for (const details of previousFields?.querySelectorAll<HTMLDetailsElement>("details[data-cloud-fold]") ?? []) {
      openFields.set(details.dataset.cloudFold!, details.open);
    }
    if (view === "list") { page.innerHTML = list(); return; }
    if (view === "choose") {
      page.innerHTML = `<div class="cloud-flow cloud-type-page">
        ${renderStandalonePageHeader({ titleHtml: "选择促销类型", backHtml: backButton() })}
        <div class="cloud-type-grid">${typeGroups.map(([group, types]) => `
          <section class="cloud-type-group"><h2>${group}</h2>${types.map(type => {
            const [name, example] = cloudTypes[type];
            return btn(`<span class="cloud-type-content"><strong>${name}</strong><span>${esc(example)}</span></span><span class="cloud-type-arrow" aria-hidden="true">›</span>`,
              "type", `class="cloud-type-choice" data-target="${type}" aria-label="创建${name}"`);
          }).join("")}</section>`).join("")}</div></div>`;
      return;
    }
    const c = editor!;
    const type = cloudTypes[c.type][0];
    if (view === "details") {
      page.innerHTML = renderStandalonePageHeader({ titleHtml: esc(c.values.name || "未命名活动"), backHtml: backButton(),
        subtitleHtml: `${type} · ${cloudStatus(c)}`,
        actionsHtml: editable ? btn("复制", "copy", `data-id="${esc(c.id)}"`) + (c.lifecycle === "draft" ? btn("编辑", "edit", `data-id="${esc(c.id)}"`) : "") : "" }) +
        `<div class="cloud-editor cloud-detail">${renderCloudDetail(c, stores)}</div>`;
      return;
    }
    const progress = `<ol class="cloud-steps" aria-label="创建步骤">${steps.map((name, i) => {
      const content = `<span class="cloud-step-marker" aria-hidden="true">${i < step ? "✓" : i + 1}</span><span>${name}</span>`;
      return `<li ${i === step ? 'aria-current="step"' : ""} class="${i < step ? "is-complete" : ""}">
        ${i < step ? btn(content, "review-step", `data-target="${i}" aria-label="返回${name}"`) : content}</li>`;
    }).join("")}</ol>`;
    page.innerHTML = `<div class="cloud-flow cloud-wizard">
      ${renderStandalonePageHeader({ titleHtml: c.id ? "编辑活动" : "新建活动", subtitleHtml: type,
        backHtml: backButton(editorOrigin === "choose" ? "返回促销类型" : undefined),
        actionsHtml: btn("保存草稿", "draft") + (step === steps.length - 1 ? btn("提交活动", "publish", 'class="cloud-primary"') : "") })}
      ${progress}
      <form class="cloud-wizard-form" data-cloud-editor novalidate>
        <div class="cloud-stage-fields" data-cloud-step-body data-step="${step}" tabindex="-1" aria-label="${steps[step]}">
          ${renderStep[step](c, stores)}
        </div>
        <div class="cloud-step-actions">
          <p role="alert" data-cloud-notice class="cloud-error">${esc(notice)}</p>
          ${step === steps.length - 1 ? '<span class="cloud-step-note">核对适用条件后，点击页头的「提交活动」。</span>' : ""}
          <div class="cloud-actions">${step > 0 ? btn("上一步", "back-step") : ""}
            ${step < steps.length - 1 ? `<button type="submit" class="cloud-primary">下一步：${steps[step + 1]}</button>` : ""}</div>
        </div>
      </form></div>`;
    for (const details of page.querySelectorAll<HTMLDetailsElement>("details[data-cloud-fold]")) {
      details.open = openFields.get(details.dataset.cloudFold!) ?? details.open;
    }
    const searchKind = step === 0 ? "pricing" : "participation";
    const search = page.querySelector<HTMLInputElement>(step === 0 ? "[data-cloud-store-search]" : "[data-cloud-participation-search]");
    if (search && storeSearch[searchKind]) {
      search.value = storeSearch[searchKind];
      filterStores(searchKind);
    }
    page.querySelector<HTMLElement>("[data-cloud-step-body]")!.scrollTop = scroll;
    syncStoreCheckbox();
  }

  function moveToStep(next: number) {
    step = next;
    notice = "";
    render();
    page.querySelector<HTMLElement>("[data-cloud-step-body]")?.focus({ preventScroll: true });
  }
  function showNotice(message: string) {
    notice = message;
    const target = page.querySelector<HTMLElement>("[data-cloud-notice]");
    if (target) target.textContent = message;
  }

  function start(record: Campaign, copy = false) {
    editor = structuredClone(record);
    editor.stores = editor.stores.filter(id => storeIds.has(id));
    editor.pricing = Object.fromEntries(Object.entries(editor.pricing).filter(([id]) => storeIds.has(id)));
    if (copy) {
      editor.id = "";
      editor.lifecycle = "draft";
      editor.values.name = (editor.values.name + "（副本）").slice(0, 200);
    }
    initial = JSON.stringify(editor);
    editorOrigin = view === "choose" ? "choose" : "list";
    openFields.clear();
    storeSearch.pricing = storeSearch.participation = "";
    visiblePricingSource = pricingSource(editor);
    selectedStoresBySource = {};
    step = 0;
    view = "edit";
    notice = "";
    render();
    page.querySelector<HTMLElement>("[data-cloud-step-body]")?.focus({ preventScroll: true });
  }

  function toList() { view = "list"; editor = null; notice = ""; render(); }
  function clearFieldError() {
    const marked = page.querySelector<HTMLElement>("[data-cloud-invalid]");
    if (!marked) return;
    marked.removeAttribute("data-cloud-invalid");
    marked.removeAttribute("aria-invalid");
    const descriptions = marked.getAttribute("aria-describedby")?.split(/\s+/).filter(id => id !== "cloud-field-error");
    if (descriptions?.length) marked.setAttribute("aria-describedby", descriptions.join(" "));
    else marked.removeAttribute("aria-describedby");
    page.querySelector("#cloud-field-error")?.remove();
  }

  function fieldError(target: HTMLElement, message: string): false {
    for (let details = target.closest("details"); details; details = details.parentElement?.closest("details") ?? null) {
      details.open = true;
    }
    const error = document.createElement("p");
    error.id = "cloud-field-error";
    error.className = "cloud-field-error";
    error.setAttribute("role", "alert");
    error.textContent = message;
    target.setAttribute("data-cloud-invalid", "");
    target.setAttribute("aria-invalid", "true");
    target.setAttribute("aria-describedby", [target.getAttribute("aria-describedby"), error.id].filter(Boolean).join(" "));
    const group = target.closest("fieldset.cloud-checks, .cloud-scope");
    const label = target.closest("label");
    if (group) group.append(error);
    else if (label) label.append(error);
    else target.after(error);
    target.focus();
    return false;
  }

  function fieldNamed(name: string): Field | null {
    return page.querySelector<Field>(`[data-cloud-editor] [name="${CSS.escape(name)}"]:not(:disabled)`);
  }

  function rejectField(name: string, message: string): false {
    const target = fieldNamed(name);
    if (target) return fieldError(target, message);
    showNotice(message);
    return false;
  }

  function validateStep(): boolean {
    const c = editor!;
    const v = c.values;
    clearFieldError();
    showNotice("");
    const invalid = page.querySelector<Field>("[data-cloud-editor] :is(input, select, textarea):invalid");
    if (invalid) {
      const hiddenStore = invalid.closest<HTMLElement>("[data-cloud-pricing-store][hidden]");
      if (hiddenStore) {
        storeSearch.pricing = "";
        page.querySelector<HTMLInputElement>("[data-cloud-store-search]")!.value = "";
        filterStores("pricing");
      }
      return fieldError(invalid, invalid.validity.valueMissing ? "请填写此项。" : invalid.validationMessage);
    }

    if (step === 0) {
      for (const key of ["name", "chinese", "english"]) {
        if (!v[key].trim()) return rejectField(key, "请输入有效内容。");
      }
      if (isPriced(c.type)) {
        const source = pricingSource(c);
        const keys = source === "center" ? ["center"] : stores.map(store => store.id);
        if (!keys.some(key => pricedProducts(c, key).length)) {
          const search = page.querySelector<HTMLInputElement>("[data-cloud-store-search]");
          if (search) return fieldError(search, "请在参与门店下添加商品并填写价格。");
          const add = page.querySelector<HTMLElement>('[data-cloud-action="pricing"][data-target="center"]');
          if (add) return fieldError(add, "请添加商品并填写价格。");
          return rejectField("productSource", "请添加商品并填写价格。");
        }
      } else {
        for (const [index, tier] of c.tiers.entries()) {
          if (Number(tier.threshold) <= 0) return rejectField(`tier.${index}.threshold`, "优惠门槛必须大于 0。");
          if (Number(tier.amount) <= 0) return rejectField(`tier.${index}.amount`, "优惠值必须大于 0。");
          if ((tier.method === "percent" || c.type === "quantity") && Number(tier.amount) > 100) {
            return rejectField(`tier.${index}.amount`, "减免比例不能超过 100%。");
          }
        }
        if (c.type === "quantity" && Number(v.discountUnits) > Number(c.tiers[0].threshold)) {
          return rejectField("discountUnits", "优惠件数不能大于购买件数。");
        }
        const scopes = c.type === "gift" ? c.tiers.flatMap((_, i) => v.crossProduct === "same" ? [`tier.${i}.buy`] : [`tier.${i}.buy`, `tier.${i}.reward`])
          : c.type === "amountGift" ? ["products", ...c.tiers.map((_, i) => `tier.${i}.reward`)] : ["products"];
        for (const key of scopes) {
          const scope = productRule(c, key);
          if (scope.mode !== "all" && !selectedBrandMenuDishesByLine(scope.picked).length) {
            return rejectField(key + ".mode", "请选择此范围内的商品。");
          }
        }
      }
    }
    if (step === 1) {
      if (v.startDate > v.endDate) return rejectField("endDate", "结束日期不能早于开始日期。");
      if (v.cycle === "weekly" && !c.weekdays.length) return rejectField("weekdays", "请选择活动星期。");
      if (v.cycle === "monthly" && !c.monthdays.length) return rejectField("monthdays", "请选择每月生效日期。");
      if (v.timeMode === "custom") {
        const invalidSlot = c.slots.findIndex(slot => slot.start >= slot.end);
        if (invalidSlot >= 0) return rejectField(`slot.${invalidSlot}.end`, "结束时间必须晚于开始时间。");
      }
      if (!c.stores.length) {
        const search = page.querySelector<HTMLInputElement>("[data-cloud-participation-search]");
        if (search) return fieldError(search, "请至少选择一个参与门店。");
        return rejectField("stores", "请至少选择一个参与门店。");
      }
    }
    if (step === 2) {
      if (!c.channels.length) return rejectField("channels", "请至少选择一个渠道。");
      if (!c.orders.length) return rejectField("orders", "请至少选择一种订单类型。");
      if (v.audience === "members" && v.memberLimitMode === "limited" && v.dailyMemberLimitMode === "limited" && Number(v.dailyMemberLimit) > Number(v.memberLimit)) {
        return rejectField("dailyMemberLimit", "每日个人参与上限不能超过每人总次数。");
      }
      const seen = new Set<string>();
      for (const [index, value] of c.codes.entries()) {
        const code = value.trim().toLowerCase();
        if (!code) return rejectField(`code.${index}`, "请填写促销码或移除空白项。");
        if (seen.has(code)) return rejectField(`code.${index}`, "促销码不能重复。");
        seen.add(code);
      }
    }
    return true;
  }

  function save(lifecycle: Campaign["lifecycle"]): boolean {
    const c = editor!;
    if (!c.values.name.trim()) {
      if (step !== 0) moveToStep(0);
      clearFieldError();
      return rejectField("name", "请填写活动名称。");
    }
    const next = { ...c, id: c.id || crypto.randomUUID(), lifecycle };
    const rows = c.id ? records.map(row => row.id === c.id ? next : row) : [next, ...records];
    if (!persist(rows)) {
      showNotice(notice);
      return false;
    }
    toList();
    return true;
  }

  function syncStoreCheckbox() {
    const count = page.querySelector<HTMLElement>("[data-cloud-selected-store-count]");
    if (count && editor) count.textContent = `已选 ${editor.stores.length} 家门店`;
    const all = page.querySelector<HTMLInputElement>("[data-cloud-all-stores]");
    const choices = [...page.querySelectorAll<HTMLInputElement>('input[name="stores"]:enabled')];
    if (!all) return;
    const checked = choices.filter(input => input.checked).length;
    all.checked = choices.length > 0 && checked === choices.length;
    all.indeterminate = checked > 0 && checked < choices.length;
    all.disabled = choices.length === 0;
  }

  function filterStores(kind: keyof typeof storeSearch) {
    const pricing = kind === "pricing";
    const query = storeSearch[kind].trim().toLowerCase();
    const rows = page.querySelectorAll<HTMLElement>(pricing ? "[data-cloud-pricing-store]" : "[data-cloud-participation-store]");
    let visible = 0;
    for (const row of rows) {
      const text = pricing ? row.dataset.cloudPricingStore! : row.dataset.cloudParticipationStore!;
      row.hidden = !text.toLowerCase().includes(query);
      if (!row.hidden) visible++;
    }
    const empty = page.querySelector<HTMLElement>(pricing ? "[data-cloud-no-pricing-store]" : "[data-cloud-no-participation-store]");
    if (empty) empty.hidden = visible > 0;
  }

  function openPricingStore(id: string) {
    const detail = page.querySelector<HTMLDetailsElement>(`[data-cloud-price-store="${CSS.escape(id)}"]`);
    if (detail) detail.open = true;
    const key = detail ? id : "center";
    page.querySelector<HTMLElement>(`[data-cloud-action="pricing"][data-target="${CSS.escape(key)}"]`)?.focus();
  }

  function openPicker(target: string, isPricing: boolean) {
    const c = editor!;
    const previousPricing = target === "center" ? c.centerPricing : c.pricing[target];
    const selection = isPricing ? previousPricing?.picked : productRule(c, target).picked;
    const markup = renderBrandMenuStructurePickerHtml([], undefined, undefined, {
      enableLines: true, searchable: true, selectionByLine: selection || emptyBrandMenuStructureByLine(),
    });
    const modal = dialog(target === "center" ? "添加品牌商品" : "选择商品", `<div class="cloud-picker-body">${markup}</div>`, "确认", () => {
      const picker = modal.querySelector<HTMLElement>("[data-brand-menu-structure-picker]")!;
      const picked = readBrandMenuStructureByLineFromPicker(picker);
      if (isPricing) {
        const pricing = { picked, prices: previousPricing?.prices ?? {} };
        const hasProducts = selectedBrandMenuDishesByLine(picked).length > 0;
        if (target === "center") {
          c.centerPricing = pricing;
          if (hasProducts && !c.stores.length) c.stores = stores.map(store => store.id);
          if (!hasProducts) c.stores = [];
        } else {
          c.pricing[target] = pricing;
          c.stores = c.stores.filter(store => store !== target);
          if (hasProducts) c.stores.push(target);
        }
      } else productRule(c, target).picked = picked;
      modal.close();
      render();
      if (isPricing) {
        openPricingStore(target);
        const fields = page.querySelectorAll<HTMLInputElement>(`[name^="price.${CSS.escape(target)}."]`);
        [...fields].find(field => !field.value)?.focus();
      } else {
        page.querySelector<HTMLElement>(`[data-cloud-action="scope"][data-target="${CSS.escape(target)}"]`)?.focus();
      }
    });
    modal.classList.add("cloud-product-dialog");
    bindBrandMenuStructurePicker(modal.querySelector<HTMLElement>("[data-brand-menu-structure-picker]")!);
  }

  function readField(target: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement) {
    if (view !== "edit" || !editor || !target.closest("[data-cloud-editor]")) return;
    const name = target.name;
    if (!name) return;
    const c = editor;
    if (collectionKeys.includes(name as CollectionKey)) {
      c[name as CollectionKey] = [...page.querySelectorAll<HTMLInputElement>(`[name="${name}"]:checked`)].map(input => input.value);
      return;
    }
    const [group, index, attr] = name.split(".");
    if (name.endsWith(".mode")) productRule(c, name.slice(0, -5)).mode = target.value as ProductScope;
    else if (group === "tier" && (attr === "threshold" || attr === "amount" || attr === "method" || attr === "surcharge")) c.tiers[Number(index)][attr] = target.value;
    else if (group === "slot" && (attr === "start" || attr === "end")) c.slots[Number(index)][attr] = target.value;
    else if (group === "code") c.codes[Number(index)] = target.value;
    else if (group === "price") (index === "center" ? c.centerPricing! : c.pricing[index]).prices[attr] = target.value;
    else c.values[name] = target.value;
  }

  page.addEventListener("input", event => {
    const control = event.target as HTMLInputElement;
    if (control.closest("[data-cloud-filter]") && Object.hasOwn(filterInput, control.name)) {
      filterInput[control.name as keyof Filter] = control.value;
    } else if (control.matches("[data-cloud-store-search], [data-cloud-participation-search]")) {
      const kind = control.matches("[data-cloud-store-search]") ? "pricing" : "participation";
      storeSearch[kind] = control.value;
      filterStores(kind);
    } else {
      readField(control);
      const marked = page.querySelector<HTMLElement>("[data-cloud-invalid]");
      const changesParticipation = control.name === "stores" && marked?.matches("[data-cloud-participation-search]");
      if (marked === control || changesParticipation || marked && control.closest(".cloud-checks, .cloud-scope")?.contains(marked)) {
        clearFieldError();
      }
      if (editor && control.name.startsWith("price.")) {
        const key = control.name.split(".")[1];
        const status = page.querySelector<HTMLElement>(`[data-cloud-price-status="${CSS.escape(key)}"]`);
        if (status) {
          const next = pricingStatus(editor, key);
          status.textContent = next.label;
          status.dataset.state = next.state;
        }
      }
    }
  });
  page.addEventListener("change", event => {
    const control = event.target as HTMLInputElement;
    if (control.matches("[data-cloud-page-size]")) { pageSize = Number(control.value); pageIndex = 1; render(); return; }
    if (control.matches("[data-cloud-all-stores]") && editor) {
      editor.stores = control.checked ? [...page.querySelectorAll<HTMLInputElement>('input[name="stores"]:enabled')].map(input => input.value) : [];
      render();
      page.querySelector<HTMLInputElement>("[data-cloud-all-stores]")?.focus();
      return;
    }
    readField(control);
    if (control.name === "stores") syncStoreCheckbox();
    if (control.name === "productSource" && editor) {
      selectedStoresBySource[visiblePricingSource] = [...editor.stores];
      visiblePricingSource = pricingSource(editor);
      const available = stores.filter(store => pricedProducts(editor!, visiblePricingSource === "center" ? "center" : store.id).length).map(store => store.id);
      editor.stores = selectedStoresBySource[visiblePricingSource]?.filter(store => available.includes(store)) ?? available;
    }
    if (control.matches("[data-cloud-conditional]")) {
      render();
      page.querySelector<HTMLElement>(`[name="${CSS.escape(control.name)}"]`)?.focus();
    }
  });

  page.addEventListener("submit", event => {
    const form = event.target as HTMLFormElement;
    if (form.matches("[data-cloud-filter]")) {
      event.preventDefault();
      const fd = new FormData(form);
      const next = { type: String(fd.get("type")), start: String(fd.get("start")), end: String(fd.get("end")), status: String(fd.get("status")), store: String(fd.get("store")) };
      if (next.start && next.end && next.start > next.end) { showNotice("筛选的结束日期不能早于开始日期。"); return; }
      filter = next; filterInput = { ...next }; pageIndex = 1; notice = ""; render();
    } else if (form.matches("[data-cloud-editor]")) {
      event.preventDefault();
      if (step < steps.length - 1 && validateStep()) moveToStep(step + 1);
    }
  });

  page.addEventListener("click", event => {
    const control = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-cloud-action]");
    if (!control || control.disabled) return;
    const row = records.find(record => record.id === control.dataset.id);
    const target = control.dataset.target ?? "";
    const action = control.dataset.cloudAction;
    if (action === "back") {
      const leave = () => {
        if (view !== "edit" || editorOrigin !== "choose") {
          toList();
          return;
        }
        const type = editor?.type;
        view = "choose";
        editor = null;
        notice = "";
        render();
        page.querySelector<HTMLElement>(`[data-cloud-action="type"][data-target="${type}"]`)?.focus();
      };
      if (view === "edit" && JSON.stringify(editor) !== initial) {
        dialog("退出编辑", "<p>退出会放弃本次未保存的更改。</p>", "退出", leave);
      } else leave();
      return;
    }
    if (action === "details" && row) { editor = row; view = "details"; render(); return; }
    if (action === "clear") { filter = { ...filterDefaults }; filterInput = { ...filterDefaults }; pageIndex = 1; notice = ""; render(); return; }
    if (action === "page") { pageIndex = Number(target); render(); return; }
    if (action === "prev-page") { pageIndex--; render(); return; }
    if (action === "next-page") { pageIndex++; render(); return; }
    if (action === "jump-page") {
      const input = page.querySelector<HTMLInputElement>("[data-cloud-jump]")!;
      if (input.value && input.reportValidity()) { pageIndex = Number(input.value); render(); }
      return;
    }
    if (action === "sort") { direction = sort === target ? -direction : 1; sort = target as typeof sort; render(); return; }
    if (!editable || readError || !stores.length) return;
    if (action === "create") { view = "choose"; render(); return; }
    if (action === "type" && typeKeys.includes(target as CloudType)) { start(newCampaign(target as CloudType, stores)); return; }
    if ((action === "edit" || action === "copy") && row) { start(row, action === "copy"); return; }
    if (action === "cancel" && row) {
      dialog("取消活动", `<p>取消「${esc(row.values.name)}」后，活动将停止参与促销。</p>`, "取消活动", () => {
        if (!persist(records.map(item => item.id === row.id ? { ...item, lifecycle: "cancelled" } : item))) return false;
        render();
      });
      return;
    }
    if (view !== "edit" || !editor) return;
    const c = editor;
    let focusTarget = "";
    switch (action) {
      case "back-step": moveToStep(step - 1); return;
      case "review-step": {
        const selected = Number(target);
        if (Number.isInteger(selected) && selected >= 0 && selected < step) moveToStep(selected);
        return;
      }
      case "draft": save("draft"); return;
      case "publish": {
        if (step !== steps.length - 1 || !validateStep()) return;
        dialog("提交活动", renderCloudSubmission(c, stores), "确认提交", () => save("published"));
        return;
      }
      case "configure-store": {
        if (!storeIds.has(target)) return;
        storeSearch.pricing = "";
        moveToStep(0);
        openPricingStore(target);
        return;
      }
      case "scope": openPicker(target, false); return;
      case "pricing": openPicker(target, true); return;
      case "add-tier":
        focusTarget = `[name="tier.${c.tiers.length}.threshold"]`;
        c.tiers.push(emptyTier());
        break;
      case "remove-tier":
        c.tiers.splice(Number(target), 1);
        focusTarget = `[name="tier.${Math.min(Number(target), c.tiers.length - 1)}.threshold"]`;
        break;
      case "add-slot":
        if (c.slots.length >= maxTimeSlots) return;
        focusTarget = `[name="slot.${c.slots.length}.start"]`;
        c.slots.push({ start: "00:00", end: "23:59" });
        break;
      case "remove-slot":
        c.slots.splice(Number(target), 1);
        focusTarget = `[name="slot.${Math.min(Number(target), c.slots.length - 1)}.start"]`;
        break;
      case "add-code":
        focusTarget = `[name="code.${c.codes.length}"]`;
        c.codes.push("");
        break;
      case "remove-code":
        c.codes.splice(Number(target), 1);
        focusTarget = c.codes.length
          ? `[name="code.${Math.min(Number(target), c.codes.length - 1)}"]`
          : '[data-cloud-action="add-code"]';
        break;
      default: return;
    }
    render();
    if (focusTarget) page.querySelector<HTMLElement>(focusTarget)?.focus();
  });
  render();
}
