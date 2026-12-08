import { DEMO_LOGIN_ACCOUNT, getAuthenticatedEmail } from "../auth/login";
import { getScopedFilterOptions } from "../auth/session-scope";
import { getStaffLoginAccountByEmail } from "../permissions/staff-account-store";
import { listDeploymentBatches } from "./deployment-store";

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
const categoryLabels = ["自助餐限购", "菜单下单限制", "菜品搭配", "下单设置"];

type Field = { label: string; before: string; after: string };
type RecordRow = {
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
      id: crypto.randomUUID(), at: new Date().toISOString(), category, action, actor: actorName(), prototype: stores.some((id) => prototypeStoreNames.has(id)),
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
  return [...storedRows(), ...deployed].filter((row) =>
    (!row.prototype || getAuthenticatedEmail() === DEMO_LOGIN_ACCOUNT)
      && row.stores.length > 0 && row.stores.every((store) => allowed.has(store)),
  ).sort((a, b) => b.at.localeCompare(a.at));
}

function escape(value: string): string {
  return value.replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!,
  );
}

const actions = ["新增", "编辑", "启用", "停用", "删除"];
const option = (value: string, label: string) => '<option value="' + escape(value) + '">' + escape(label) + '</option>';

export function renderFohOrderAudit(): string {
  const stores = accessibleStores();
  const filter = (name: string, label: string, options: string) =>
    '<select name="' + name + '" aria-label="' + label + '" class="h-9 rounded-full border border-border bg-card px-3"><option value="">' + label + '</option>' + options + '</select>';
  return [
    '<section data-foh-order-audit class="flex min-w-0 flex-col gap-4 rounded-xl border border-border bg-card p-4">',
    '<form class="flex flex-wrap items-center gap-2">',
    '<label class="flex h-9 items-center gap-2 rounded-full border border-border px-3">起始日期<input type="date" name="from" aria-label="起始日期"></label>',
    '<label class="flex h-9 items-center gap-2 rounded-full border border-border px-3">结束日期<input type="date" name="to" aria-label="结束日期"></label>',
    filter("category", "配置类型", categoryLabels.map((label, i) => option(String(i), label)).join("")),
    filter("action", "操作类型", actions.map((label) => option(label, label)).join("")),
    filter("store", "影响门店", Array.from(stores, ([value, label]) => option(value, label)).join("")),
    '<input class="h-9 rounded-lg border border-border px-3" name="query" type="search" placeholder="搜索配置对象或操作人" aria-label="搜索配置对象或操作人">',
    '<button class="h-9 rounded-lg bg-primary px-4 text-primary-foreground">查询</button><button type="reset" class="px-2 text-sm text-muted-foreground">重置</button>',
    '</form><div class="overflow-auto"><table class="w-full text-left text-sm">',
    '<thead class="bg-muted/50"><tr>',
    ...["操作时间", "操作人", "配置类型", "配置对象", "操作类型", "影响门店", "变更摘要", "操作"].map((label) => '<th class="whitespace-nowrap p-3 font-medium">' + label + '</th>'),
    '</tr></thead><tbody></tbody></table></div>',
    '<footer class="flex items-center justify-between text-sm"><span data-count></span><div class="flex gap-3"><button type="button" data-prev>上一页</button><button type="button" data-next>下一页</button></div></footer>',
    '<dialog class="fixed inset-y-0 right-0 left-auto m-0 h-full max-h-none w-[min(720px,100vw)] max-w-none border-l border-border bg-card p-6 text-card-foreground backdrop:bg-black/30"><form method="dialog" class="flex justify-between"><h2 class="text-lg font-semibold">变更详情</h2><button aria-label="关闭详情">关闭</button></form><div data-details class="mt-4"></div></dialog>',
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
  let filters = new FormData(form);
  let page = 0;
  let rows: RecordRow[] = [];
  const timeFormat = new Intl.DateTimeFormat("zh-CN", { dateStyle: "short", timeStyle: "medium" });
  function dateForFilter(at: string): string {
    return new Intl.DateTimeFormat("sv-SE", { dateStyle: "short" }).format(new Date(at));
  }
  function render() {
    const from = String(filters.get("from") || "");
    const to = String(filters.get("to") || "");
    const category = String(filters.get("category") || "");
    const action = String(filters.get("action") || "");
    const store = String(filters.get("store") || "");
    const query = String(filters.get("query") || "").trim().toLowerCase();
    rows = rowsForStores(new Set(storeNames.keys())).filter((row) => {
      const day = dateForFilter(row.at);
      return (!from || day >= from) && (!to || day <= to)
        && (!category || String(row.category) === category) && (!action || row.action === action)
        && (!store || row.stores.includes(store)) && (!query || [row.name, row.actor, ...row.fields.map((field) => field.label)].some((value) => value.toLowerCase().includes(query)));
    });
    body.innerHTML = rows.slice(page * 20, (page + 1) * 20).map((row) =>
      '<tr class="border-b border-border">' + [
        timeFormat.format(new Date(row.at)), row.actor, categoryLabels[row.category], row.name, row.action,
        row.stores.map((id) => storeNames.get(id) ?? id).join("、"),
        row.fields.length === 1 && (row.fields[0].before + row.fields[0].after).length < 60
          ? row.fields[0].before + " → " + row.fields[0].after : row.fields.length + " 项变更",
      ].map((value) => '<td class="p-3">' + escape(value) + '</td>').join("")
      + '<td class="whitespace-nowrap p-3"><button type="button" class="text-primary" data-detail="' + escape(row.id) + '">查看详情</button></td></tr>',
    ).join("") || '<tr><td colspan="8" class="p-12 text-center text-muted-foreground">暂无操作记录</td></tr>';
    root!.querySelector("[data-count]")!.textContent = "共 " + rows.length + " 条";
    previous.disabled = page === 0;
    next.disabled = (page + 1) * 20 >= rows.length;
  }
  form.addEventListener("submit", (event) => { event.preventDefault(); filters = new FormData(form); page = 0; render(); });
  form.addEventListener("reset", () => requestAnimationFrame(() => { filters = new FormData(form); page = 0; render(); }));
  previous.addEventListener("click", () => { page--; render(); });
  next.addEventListener("click", () => { page++; render(); });
  body.addEventListener("click", (event) => {
    const id = (event.target as HTMLElement).closest<HTMLElement>("[data-detail]")?.dataset.detail;
    const row = rows.find((item) => item.id === id);
    if (!row) return;
    dialog.querySelector("[data-details]")!.innerHTML =
      '<p class="mb-4 font-medium">' + escape(row.name) + '</p><table class="w-full table-fixed text-left text-sm"><thead class="bg-muted/50"><tr><th class="w-1/4 p-3">变更项</th><th class="p-3">修改前</th><th class="p-3">修改后</th></tr></thead><tbody>'
      + row.fields.map((field) => '<tr class="border-b border-border">'
        + [field.label, field.before, field.after].map((value) => '<td class="whitespace-pre-wrap break-words p-3 align-top">' + escape(value) + '</td>').join("") + '</tr>').join("")
      + '</tbody></table>';
    dialog.showModal();
  });
  render();
}
