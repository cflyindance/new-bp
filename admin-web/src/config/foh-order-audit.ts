import { auditDayKey, renderAuditCalendar } from "../permissions/permission-audit-calendar";
import "./foh-order-audit.css";
import { DEMO_LOGIN_ACCOUNT, getAuthenticatedEmail } from "../auth/login";
import { getScopedFilterOptions } from "../auth/session-scope";
import { getStaffLoginAccountByEmail } from "../permissions/staff-account-store";
import { listDeploymentBatches } from "./deployment-store";
import { buildFohOrderAuditDemoRows } from "./foh-order-audit-demo";

export const FOH_ORDER_AUDIT_PATH = "/operations/queue-call/menu-order-limits/operation-log";
const key = "menusifu:foh-order-audit:v1:";
const prototypeStoreNames = new Map([
  ["ny-midtown", "纽约中城店"], ["flushing", "法拉盛店"],
  ["brooklyn", "布鲁克林店"], ["boston", "波士顿店"],
]);

function accessibleStores(): Map<string, string> {
  const options = getScopedFilterOptions().stores.filter(({ value }) => value);
  const stores = new Map(options.map(({ value, labelZh }) => [value, labelZh]));
  if (getAuthenticatedEmail() === DEMO_LOGIN_ACCOUNT) {
    for (const [id, label] of prototypeStoreNames) stores.set(id, label);
  }
  return stores;
}
// Keep persisted category IDs stable; historical ID 1 belongs to buffet limits.
const categoryLabels: Record<number, string> = { 0: "自助餐限购", 2: "菜品搭配", 3: "下单设置" };
function canonicalCategory(category: number): number { return category === 1 ? 0 : category; }

type Field = { label: string; before: string; after: string };
export type RecordRow = {
  id: string; at: string; actor: string; prototype?: boolean; category: number; action: string;
  name: string; stores: string[]; fields: Field[];
};
type Rule = {
  id: string; name?: string; title?: string; status?: string;
  participatingStoreIds?: string[]; deployStoreIds?: string[];
  editorDraft?: Config; authoringConfig?: Config;
};
type Config = Record<string, unknown> & {
  participatingStoreIds?: string[]; deployStoreIds?: string[];
};

function storedRows(): RecordRow[] {
  try {
    return Object.keys(localStorage).filter((name) => name.startsWith(key)).flatMap((name) => {
      const value = localStorage.getItem(name);
      return value ? [JSON.parse(value) as RecordRow] : [];
    });
  } catch {
    return [];
  }
}

function display(value: unknown): string {
  if (value == null || value === "") return "—";
  if (typeof value === "boolean") return value ? "是" : "否";
  if (typeof value === "object") return JSON.stringify(value, null, 2);
  return String(value);
}

function actorName(): string {
  const email = getAuthenticatedEmail();
  return (email && (getStaffLoginAccountByEmail(email)?.employeeName || email)) || "当前用户";
}

const fieldLabels: Record<string, string> = {
  name: "规则名称", status: "状态", participatingStoreIds: "参与门店",
  deployStoreIds: "下发门店", deployExcludedStoreIds: "排除门店",
  productLines: "适用产线", storeConfigs: "门店配置", targetIds: "适用商品",
  limits: "限制数量", quantitySettings: "数量配置", periodValues: "周期配置",
  dishSetLimits: "组合数量配置", dishSetMembers: "组合商品",
};

function snapshot(rule?: Rule): Config {
  if (!rule) return {};
  const config: Config = { ...rule, ...rule.editorDraft, ...rule.authoringConfig };
  return Object.fromEntries(Object.entries(config).filter(([field]) =>
    !/^(id|editorDraft|authoringConfig|authoringDraft|publishedConfig|.*At|revision|version)$/.test(field),
  ));
}

window.addEventListener("foh-order-rule-saved", (event) => {
  const { category, before, after } = (event as CustomEvent<{
    category: number; before: Rule[]; after: Rule[];
  }>).detail;
  const previous = new Map(before.filter((rule) => rule.status !== "draft").map((rule) => [rule.id, rule]));
  const next = new Map(after.filter((rule) => rule.status !== "draft").map((rule) => [rule.id, rule]));
  const rows: RecordRow[] = [];
  for (const id of new Set([...previous.keys(), ...next.keys()])) {
    const old = previous.get(id);
    const current = next.get(id);
    const left = snapshot(old);
    const right = snapshot(current);
    const fields = Array.from(new Set([...Object.keys(left), ...Object.keys(right)])).flatMap((field) =>
      display(left[field]) === display(right[field]) ? [] : [{
        label: fieldLabels[field] ?? field, before: display(left[field]), after: display(right[field]),
      }],
    );
    if (!fields.length) continue;
    const stores = [...new Set([
      ...(left.participatingStoreIds ?? left.deployStoreIds ?? []),
      ...(right.participatingStoreIds ?? right.deployStoreIds ?? []),
    ])];
    const action = !old ? "新增" : !current ? "删除" :
      old.status !== current.status && current.status === "active" ? "启用" :
      old.status === "active" && current.status !== "active" ? "停用" : "编辑";
    rows.push({
      id: crypto.randomUUID(), at: new Date().toISOString(), category: canonicalCategory(category), action, actor: actorName(), prototype: stores.some((id) => prototypeStoreNames.has(id)),
      name: current?.name || current?.title || old?.name || old?.title || id, stores, fields,
    });
  }
  for (const row of rows) localStorage.setItem(key + row.id, JSON.stringify(row));
});

function rowsForStores(allowed: Set<string>): RecordRow[] {
  const deployed = listDeploymentBatches().flatMap<RecordRow>((batch) => {
    if (batch.triggerSource === "demo-seed") return [];
    const groups = new Map<number, Field[]>();
    for (const change of batch.configChanges ?? []) {
      const path = change.settingsPath || batch.originNav.pagePath;
      if (!path.startsWith("/operations/queue-call/menu-order-limits")) continue;
      const category = /^(597|598)(?:-|$)/.test(change.fieldKey ?? "") || path.includes("dish-round") ? 2 : 3;
      if (category === 3 && batch.triggerSource !== "manual") continue;
      const fields = groups.get(category) ?? [];
      fields.push(...(change.entities?.length
        ? change.entities.flatMap((entity) => entity.fields.map((field) => ({
          ...field, label: entity.entityLabel + " · " + field.label,
        })))
        : change.details?.length ? change.details : [change]));
      groups.set(category, fields);
    }
    return Array.from(groups, ([category, fields]) => ({
      id: batch.id + "-" + category, at: batch.triggeredAt,
      actor: batch.triggeredByName || batch.triggeredBy,
      category, action: "编辑", name: fields.length === 1 ? fields[0].label : categoryLabels[category],
      stores: batch.storeIds, fields,
    }));
  });
  const isDemoAccount = getAuthenticatedEmail() === DEMO_LOGIN_ACCOUNT;
  const demoRows = isDemoAccount ? buildFohOrderAuditDemoRows(allowed, prototypeStoreNames) : [];
  return [...storedRows(), ...deployed, ...demoRows].map((row) => ({ ...row, category: canonicalCategory(row.category) })).filter((row) =>
    (!row.prototype || isDemoAccount)
      && row.stores.length > 0 && row.stores.every((store) => allowed.has(store)),
  ).sort((a, b) => b.at.localeCompare(a.at));
}

function escape(value: string): string {
  return value.replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!,
  );
}

const columnLabels = ["时间", "操作人", "对象名称", "变更类型", "操作", "影响门店", "变更摘要", "详情"];
const actions = ["新增", "编辑", "复制", "复制覆盖", "启用", "停用", "删除"];
const option = (value: string, label: string) => '<option value="' + escape(value) + '">' + escape(label) + '</option>';

export function renderFohOrderAudit(): string {
  const stores = accessibleStores();
  const filter = (name: string, label: string, options: string) =>
    '<select name="' + name + '" aria-label="' + label + '" class="foh-audit-filter"><option value="">' + label + '</option>' + options + '</select>';
  return [
    '<section data-foh-order-audit>',
    '<form class="foh-audit-toolbar" aria-label="操作记录筛选">',
    '<label class="foh-audit-search"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/></svg><input name="query" type="search" placeholder="搜索操作人、对象或操作" aria-label="搜索操作人、对象或操作"></label>',
    filter("category", "变更类型", Object.entries(categoryLabels).map(([id, label]) => option(id, label)).join("")),
    '<button type="button" class="foh-audit-filter" popovertarget="foh-audit-dates" aria-label="筛选时间范围">▦　<span data-date-label>开始时间 → 结束时间</span></button>',
    '<div id="foh-audit-dates" class="foh-audit-popover" aria-label="选择日期范围" popover></div>',
    filter("action", "操作类型", actions.map((label) => option(label, label)).join("")),
    filter("store", "影响门店", Array.from(stores, ([value, label]) => option(value, label)).join("")),
    '<button type="reset" class="foh-audit-reset">↻　重置</button>',
    '</form><div class="foh-audit-scroll"><table class="foh-audit-table"><thead><tr>',
    ...columnLabels.map((label) => '<th scope="col">' + label + '</th>'),
    '</tr></thead><tbody></tbody></table></div>',
    '<footer class="foh-audit-footer"><span data-count></span><div><button type="button" data-prev aria-label="上一页">‹</button><span data-pages></span><button type="button" data-next aria-label="下一页">›</button><select class="foh-audit-size" aria-label="每页条数"><option value="20">20 条/页</option><option value="50">50 条/页</option><option value="100">100 条/页</option></select></div></footer>',
    '<dialog class="foh-audit-dialog" aria-labelledby="foh-audit-detail-title"><form method="dialog" class="foh-audit-dialog-header"><h2 id="foh-audit-detail-title" class="text-lg font-semibold">变更详情</h2><button aria-label="关闭详情" title="关闭详情" autofocus>×</button></form><div data-details class="foh-audit-dialog-content"></div></dialog>',
    '</section>',
  ].join("");
}

export function bindFohOrderAudit(): void {
  const root = document.querySelector<HTMLElement>("[data-foh-order-audit]");
  if (!root || root.dataset.bound) return;
  root.dataset.bound = "1";
  const form = root.querySelector("form")!;
  const body = root.querySelector("tbody")!;
  const dialog = root.querySelector("dialog")!;
  const previous = root.querySelector<HTMLButtonElement>("[data-prev]")!;
  const next = root.querySelector<HTMLButtonElement>("[data-next]")!;
  const storeNames = accessibleStores();
  const size = root.querySelector<HTMLSelectElement>(".foh-audit-size")!;
  const pages = root.querySelector<HTMLElement>("[data-pages]")!;
  const scroll = root.closest("main");
  let detailTrigger: HTMLButtonElement | null = null;
  let detailScrollTop = 0;
  dialog.addEventListener("close", () => {
    detailTrigger?.focus({ preventScroll: true });
    scroll?.scrollTo(0, detailScrollTop);
    detailTrigger = null;
  });
  const datePanel = root.querySelector<HTMLElement>("#foh-audit-dates")!;
  let filters = new FormData(form);
  let dateFrom = "";
  let dateTo = "";
  let rangeStart = "";
  let rangeEnd = "";
  let calendarMonth = new Date();

  const shortcuts = [
    { label: "今天", start: 0, end: 0 },
    { label: "昨天", start: -1, end: -1 },
    { label: "过去一周", start: -6, end: 0 },
    { label: "上周同日", start: -7, end: -7 },
  ];
  function relativeDay(offset: number): Date {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset);
  }
  function renderCalendar() {
    datePanel.innerHTML = '<div class="foh-audit-shortcuts" aria-label="快捷日期">'
      + shortcuts.map(({ label, start, end }, index) => {
        const active = rangeStart === auditDayKey(relativeDay(start)) && rangeEnd === auditDayKey(relativeDay(end));
        return '<button type="button" data-shortcut="' + index + '" aria-pressed="' + active + '">' + label + '</button>';
      }).join("")
      + '</div><div class="foh-audit-calendar">' + renderAuditCalendar(calendarMonth, rangeStart, rangeEnd) + '</div>';
  }
  let page = 0;
  let rows: RecordRow[] = [];
  const timeFormat = new Intl.DateTimeFormat("sv-SE", { dateStyle: "short", timeStyle: "medium" });
  function dateForFilter(at: string): string {
    return new Intl.DateTimeFormat("sv-SE", { dateStyle: "short" }).format(new Date(at));
  }
  function render() {
    const from = dateFrom;
    const to = dateTo;
    const category = String(filters.get("category") || "");
    const action = String(filters.get("action") || "");
    const store = String(filters.get("store") || "");
    const query = String(filters.get("query") || "").trim().toLowerCase();
    rows = rowsForStores(new Set(storeNames.keys())).filter((row) => {
      const day = dateForFilter(row.at);
      return (!from || day >= from) && (!to || day <= to)
        && (!category || String(row.category) === category) && (!action || row.action === action)
        && (!store || row.stores.includes(store)) && (!query || [row.name, row.actor, row.action, ...row.fields.map((field) => field.label)].some((value) => value.toLowerCase().includes(query)));
    });
    const pageSize = Number(size.value);
    const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
    body.innerHTML = rows.slice(page * pageSize, (page + 1) * pageSize).map((row) =>
      '<tr>' + [
        timeFormat.format(new Date(row.at)), row.actor, row.name, categoryLabels[row.category], row.action,
        row.stores.map((id) => storeNames.get(id) ?? id).join("、"),
        row.fields.length === 1 && (row.fields[0].before + row.fields[0].after).length < 60
          ? row.fields[0].before + " → " + row.fields[0].after : row.fields.length + " 项变更",
      ].map((value, index) => '<td data-column-label="' + columnLabels[index] + '">' + (index === 3 ? '<span class="foh-audit-tag">' + escape(value) + '</span>' : escape(value)) + '</td>').join("")
      + '<td><button type="button" class="foh-audit-detail" data-detail="' + escape(row.id) + '" aria-label="查看详情" title="查看详情"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="5" y="4" width="14" height="16" rx="2"/><path d="M8 9h8m-8 3h8m-8 3h5"/></svg></button></td></tr>',
    ).join("") || '<tr><td colspan="8" class="foh-audit-empty">暂无操作记录</td></tr>';
    root!.querySelector("[data-count]")!.textContent = "共 " + rows.length + " 条";
    root!.querySelector("[data-date-label]")!.textContent = (from || "开始时间") + " → " + (to || "结束时间");
    const start = Math.max(0, Math.min(page - 2, pageCount - 5));
    pages.innerHTML = Array.from({ length: Math.min(5, pageCount) }, (_, i) => {
      const index = start + i;
      return '<button type="button" data-page="' + index + '"' + (index === page ? ' aria-current="page"' : '') + '>' + (index + 1) + '</button>';
    }).join("");
    previous.disabled = page === 0;
    next.disabled = page + 1 >= pageCount;
    scroll?.scrollTo(0, 0);
  }
  function applyFilters() {
    filters = new FormData(form);
    page = 0;
    render();
  }
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    applyFilters();
  });
  form.addEventListener("input", applyFilters);
  datePanel.addEventListener("beforetoggle", (event) => {
    if ((event as ToggleEvent).newState !== "open") return;
    const dateTrigger = form.querySelector<HTMLButtonElement>('[popovertarget="foh-audit-dates"]')!;
    const panelTop = dateTrigger.getBoundingClientRect().bottom + 8;
    datePanel.style.setProperty("--foh-calendar-top", panelTop + "px");
    rangeStart = dateFrom;
    rangeEnd = dateTo;
    calendarMonth = dateFrom ? new Date(dateFrom + "T00:00:00") : new Date();
    renderCalendar();
  });
  datePanel.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button");
    if (!button || button.disabled) return;
    const { shortcut, auditDay, auditMove, do: command } = button.dataset;
    if (shortcut !== undefined) {
      const { start, end } = shortcuts[Number(shortcut)];
      calendarMonth = relativeDay(start);
      rangeStart = auditDayKey(calendarMonth);
      rangeEnd = auditDayKey(relativeDay(end));
    } else if (auditDay) {
      if (rangeStart && !rangeEnd) [rangeStart, rangeEnd] = [rangeStart, auditDay].sort();
      else [rangeStart, rangeEnd] = [auditDay, ""];
    } else if (auditMove) {
      calendarMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + Number(auditMove), 1);
    } else if (command === "audit-today") {
      calendarMonth = new Date();
    } else if (command === "apply-audit-range") {
      dateFrom = rangeStart;
      dateTo = rangeEnd;
      datePanel.hidePopover();
      applyFilters();
      return;
    }
    const selector = Object.entries({ "data-shortcut": shortcut, "data-audit-day": auditDay, "data-audit-move": auditMove, "data-do": command })
      .filter(([, value]) => value !== undefined)
      .map(([key, value]) => "[" + key + '="' + value + '"]')
      .join("");
    const monthIndex = Array.from(datePanel.querySelectorAll(".pc-audit-month")).indexOf(button.closest(".pc-audit-month")!);
    renderCalendar();
    const focusScope = monthIndex >= 0 ? datePanel.querySelectorAll(".pc-audit-month")[monthIndex] : datePanel;
    if (selector) focusScope.querySelector<HTMLElement>(selector)?.focus();
  });
  form.addEventListener("reset", () => {
    dateFrom = "";
    dateTo = "";
    if (datePanel.matches(":popover-open")) datePanel.hidePopover();
    requestAnimationFrame(applyFilters);
  });
  previous.addEventListener("click", () => { page--; render(); });
  next.addEventListener("click", () => { page++; render(); });
  size.addEventListener("change", () => { page = 0; render(); });
  pages.addEventListener("click", (event) => {
    const button = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-page]");
    if (button) { page = Number(button.dataset.page); render(); }
  });
  body.addEventListener("click", (event) => {
    const trigger = (event.target as HTMLElement).closest<HTMLButtonElement>("[data-detail]");
    const row = rows.find((item) => item.id === trigger?.dataset.detail);
    if (!trigger || !row) return;
    detailTrigger = trigger;
    detailScrollTop = scroll?.scrollTop ?? 0;
    dialog.querySelector("[data-details]")!.innerHTML =
      '<p class="mb-4 font-medium">' + escape(row.name) + '</p><table class="w-full table-fixed text-left text-sm"><thead class="bg-muted/50"><tr><th class="w-1/4 p-3">变更项</th><th class="p-3">修改前</th><th class="p-3">修改后</th></tr></thead><tbody>'
      + row.fields.map((field) => '<tr class="border-b border-border">'
        + [field.label, field.before, field.after].map((value) => '<td class="whitespace-pre-wrap break-words p-3 align-top">' + escape(value) + '</td>').join("") + '</tr>').join("")
      + '</tbody></table>';
    dialog.showModal();
  });
  render();
}
