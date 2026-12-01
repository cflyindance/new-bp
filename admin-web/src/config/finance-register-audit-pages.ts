import { renderPageStoreFilter } from "../ui/page-store-filter";
/**
 * 财务中心 · 收银记录与审计（方案 A：滑层一级 + 业务查询页）。
 * seq 449 付款记录；seq 450 钱箱登入退出记录。
 * 品牌多门店视角：精简门店筛选置于时间选择器左侧（不走外层 page-store-picker）。
 */
import {
  getScopedFilterOptions,
  readScopeFilters,
  ensureInPageDefaultStoreSelected,
  resolveDefaultScopedStoreId,
  usesInPageStorePicker,
  writeScopeFilters,
} from "../auth/session-scope";
import { getUiLocale, t } from "../i18n";
import { resolveEffectiveScope } from "../auth/effective-scope-api";
import { ensureDemoScenario, isMerchantDemoAccount } from "../demo-scenario/demo-scenario-browser";
import { readTeamRosterPeople } from "./team-employee-roster-scope";

export const FINANCE_REGISTER_AUDIT_PAYMENTS_PATH = "/finance/register-audit/payments";
export const FINANCE_REGISTER_AUDIT_CASH_DRAWER_PATH = "/finance/register-audit/cash-drawer";
export const FINANCE_REGISTER_AUDIT_PREFIX = "/finance/register-audit";

export const FINANCE_REGISTER_AUDIT_PAGES = [
  {
    seq: 449,
    path: FINANCE_REGISTER_AUDIT_PAYMENTS_PATH,
    title: "付款记录",
    titleEn: "Payment records",
    sceneDesc:
      "查看各收银终端（POS）的付款与退款流水，用于对账与稽核。与「收支流水」的全店资金视角不同，本条以收银机/班次为审计粒度。",
  },
  {
    seq: 450,
    path: FINANCE_REGISTER_AUDIT_CASH_DRAWER_PATH,
    title: "钱箱登入／退出记录",
    titleEn: "Cash drawer session log",
    sceneDesc:
      "查看收银员开启、关闭钱箱（登入/退出）的操作记录，用于现金内控审计。钱箱容差规则见设置 · 钱箱备款与平账。",
  },
] as const;

type PaymentRecord = {
  id: string;
  payee: string;
  date: string;
  amount: number;
  operator: string;
  drawer: string;
  voided: boolean;
  /** 归属门店；空表示未绑定（演示种子可被任意已选门店看到） */
  storeId: string;
};

type CashDrawerSessionRecord = {
  id: string;
  name: string;
  drawer: string;
  loginAmount: number;
  logoutAmount: number | null;
  from: string;
  to: string | null;
  /** 登入/登出金额不一致时的说明备注 */
  amountMismatchRemark: string | null;
  storeId: string;
};

const MOCK_EMPLOYEES = ["张三", "李四", "王五", "赵六"];
const MOCK_DRAWERS = ["1号钱箱", "2号钱箱", "Bar"];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** 相对今天的本地日期 YYYY-MM-DD（演示种子用） */
function offsetIsoDate(dayOffset: number): string {
  const d = new Date();
  d.setHours(12, 0, 0, 0);
  d.setDate(d.getDate() + dayOffset);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

function offsetIsoDateTime(dayOffset: number, hour: number, minute: number): string {
  return `${offsetIsoDate(dayOffset)}T${pad2(hour)}:${pad2(minute)}`;
}

let paymentRecords: PaymentRecord[] = [
  {
    id: "p1",
    payee: "张三",
    date: offsetIsoDate(0),
    amount: 128.5,
    operator: "李四",
    drawer: "1号钱箱",
    voided: false,
    storeId: "",
  },
  {
    id: "p2",
    payee: "李四",
    date: offsetIsoDate(0),
    amount: 56.0,
    operator: "张三",
    drawer: "1号钱箱",
    voided: false,
    storeId: "",
  },
  {
    id: "p3",
    payee: "王五",
    date: offsetIsoDate(0),
    amount: 210.75,
    operator: "赵六",
    drawer: "2号钱箱",
    voided: false,
    storeId: "",
  },
  {
    id: "p4",
    payee: "张三",
    date: offsetIsoDate(0),
    amount: 18.0,
    operator: "李四",
    drawer: "Bar",
    voided: true,
    storeId: "",
  },
  {
    id: "p5",
    payee: "赵六",
    date: offsetIsoDate(-1),
    amount: 342.2,
    operator: "王五",
    drawer: "1号钱箱",
    voided: false,
    storeId: "",
  },
  {
    id: "p6",
    payee: "李四",
    date: offsetIsoDate(-1),
    amount: 89.99,
    operator: "张三",
    drawer: "2号钱箱",
    voided: false,
    storeId: "",
  },
  {
    id: "p7",
    payee: "王五",
    date: offsetIsoDate(-2),
    amount: 45.5,
    operator: "李四",
    drawer: "Bar",
    voided: false,
    storeId: "",
  },
  {
    id: "p8",
    payee: "张三",
    date: offsetIsoDate(-3),
    amount: 520.0,
    operator: "赵六",
    drawer: "1号钱箱",
    voided: true,
    storeId: "",
  },
  {
    id: "p9",
    payee: "赵六",
    date: offsetIsoDate(-5),
    amount: 16.8,
    operator: "王五",
    drawer: "2号钱箱",
    voided: false,
    storeId: "",
  },
];

let cashDrawerSessions: CashDrawerSessionRecord[] = [
  {
    id: "d1",
    name: "张三",
    drawer: "1号钱箱",
    loginAmount: 200,
    logoutAmount: null,
    from: offsetIsoDateTime(0, 9, 0),
    to: null,
    amountMismatchRemark: null,
    storeId: "",
  },
  {
    id: "d2",
    name: "李四",
    drawer: "2号钱箱",
    loginAmount: 150,
    logoutAmount: 148.5,
    from: offsetIsoDateTime(0, 8, 30),
    to: offsetIsoDateTime(0, 14, 15),
    amountMismatchRemark: "午市找零短缺，已补差",
    storeId: "",
  },
  {
    id: "d3",
    name: "王五",
    drawer: "Bar",
    loginAmount: 100,
    logoutAmount: 100,
    from: offsetIsoDateTime(0, 10, 0),
    to: offsetIsoDateTime(0, 16, 45),
    amountMismatchRemark: null,
    storeId: "",
  },
  {
    id: "d4",
    name: "赵六",
    drawer: "1号钱箱",
    loginAmount: 200,
    logoutAmount: 205,
    from: offsetIsoDateTime(-1, 9, 10),
    to: offsetIsoDateTime(-1, 17, 20),
    amountMismatchRemark: "多收现金未入账，已登记",
    storeId: "",
  },
  {
    id: "d5",
    name: "张三",
    drawer: "2号钱箱",
    loginAmount: 180,
    logoutAmount: 180,
    from: offsetIsoDateTime(-1, 11, 0),
    to: offsetIsoDateTime(-1, 19, 0),
    amountMismatchRemark: null,
    storeId: "",
  },
  {
    id: "d6",
    name: "李四",
    drawer: "1号钱箱",
    loginAmount: 200,
    logoutAmount: null,
    from: offsetIsoDateTime(-2, 8, 45),
    to: null,
    amountMismatchRemark: null,
    storeId: "",
  },
  {
    id: "d7",
    name: "王五",
    drawer: "Bar",
    loginAmount: 80,
    logoutAmount: 75.25,
    from: offsetIsoDateTime(-3, 12, 0),
    to: offsetIsoDateTime(-3, 20, 30),
    amountMismatchRemark: "吧台零钞盘点差异",
    storeId: "",
  },
  {
    id: "d8",
    name: "赵六",
    drawer: "2号钱箱",
    loginAmount: 220,
    logoutAmount: 220,
    from: offsetIsoDateTime(-5, 9, 0),
    to: offsetIsoDateTime(-5, 18, 0),
    amountMismatchRemark: null,
    storeId: "",
  },
];

function readDemoAuditRecords() {
  const scenario = ensureDemoScenario();
  const storeIds = new Set(resolveEffectiveScope().storeIds);
  const employees = Object.values(scenario.employees).filter((row) => storeIds.has(row.storeId));
  const rosterNames = new Map(readTeamRosterPeople().map((row) => [row.id, row.name]));
  const employeeNames = new Map(employees.map((row) => [row.employeeId, rosterNames.get(row.employeeId) ?? row.name]));
  const payments: PaymentRecord[] = [];
  const refundByPayment = new Map(Object.values(scenario.refunds).map((refund) => [refund.paymentId, refund]));
  for (const order of Object.values(scenario.orders)) {
    if (order.status !== "voided" || !storeIds.has(order.storeId)) continue;
    const employee = employeeNames.get(order.employeeId) ?? "";
    payments.push({
      id: order.orderId, payee: employee, operator: employee, date: order.businessDate, amount: 0,
      drawer: MOCK_DRAWERS[0], voided: true, storeId: order.storeId,
    });
  }
  for (const payment of Object.values(scenario.payments)) {
    if (!storeIds.has(payment.storeId)) continue;
    const order = scenario.orders[payment.orderId];
    const employee = employeeNames.get(order.employeeId) ?? "";
    const refund = refundByPayment.get(payment.paymentId);
    const drawer = MOCK_DRAWERS[payment.method === "cash" ? 0 : 1];
    const base = { payee: employee, operator: employee, date: payment.businessDate, drawer, voided: false, storeId: payment.storeId };
    payments.push({ ...base, id: payment.paymentId, amount: (payment.amountMinor + (refund?.amountMinor ?? 0)) / 100 });
    if (refund) payments.push({ ...base, id: refund.refundId, date: refund.businessDate, amount: -refund.amountMinor / 100 });
  }

  const sessions: CashDrawerSessionRecord[] = [];
  const dates = [...new Set(Object.values(scenario.orders).map((order) => order.businessDate))].sort().reverse();
  const cashierAttendance = new Map(Object.values(scenario.attendance).map((row) => [`${row.employeeId}:${row.businessDate}`, row]));
  for (const employee of employees) {
    if (employee.jobCode !== "cashier") continue;
    const name = employeeNames.get(employee.employeeId) ?? employee.name;
    for (const [index, date] of dates.entries()) {
      const isToday = date === scenario.metadata.anchorDate;
      if (isToday && scenario.storeProfiles[employee.storeId].archived) continue;
      const attendance = cashierAttendance.get(`${employee.employeeId}:${date}`);
      const hasMismatch = index > 0 && index % 3 === 1;
      sessions.push({
        id: `drawer-${employee.employeeId}-${date}`, name, drawer: MOCK_DRAWERS[0], loginAmount: 150,
        logoutAmount: isToday ? null : hasMismatch ? 155 : 150,
        from: attendance?.clockInAt ?? `${date}T09:00:00`,
        to: isToday ? null : attendance?.clockOutAt ?? `${date}T18:00:00`,
        amountMismatchRemark: hasMismatch ? "交班盘点发现现金差额" : null,
        storeId: employee.storeId,
      });
    }
  }
  return { payments, sessions, employees: [...new Set(employeeNames.values())] };
}

function selectedStoreId(): string {
  if (isMerchantDemoAccount()) return resolveEffectiveScope().storeIds[0] ?? "";
  return readScopeFilters().store?.trim() || "";
}

function recordMatchesSelectedStore(storeId: string): boolean {
  if (isMerchantDemoAccount()) return resolveEffectiveScope().storeIds.includes(storeId);
  if (!usesInPageStorePicker()) return true;
  const selected = selectedStoreId();
  if (!selected) return false;
  return !storeId || storeId === selected;
}

/** 精简门店筛选：仅标签 + 下拉，置于时间选择器左侧 */
function renderCompactStoreFilter(): string {
  if (!usesInPageStorePicker()) return "";
  const locale = getUiLocale();
  const stores = getScopedFilterOptions().stores.filter((o) => !!o.value);
  const selected = resolveDefaultScopedStoreId();
  const options = stores
    .map((o) => {
      const lab = escapeHtml(locale === "en" ? o.labelEn : o.labelZh);
      const sel = o.value === selected ? " selected" : "";
      return `<option value="${escapeHtml(o.value)}"${sel}>${lab}</option>`;
    })
    .join("");

  return renderPageStoreFilter(options || `<option value="">${escapeHtml(t("pageStorePicker.placeholder"))}</option>`, { id: "register-audit-store-filter", label: t("header.scopeStoreAria"), attributes: "data-register-audit-store-filter" });
}

type AuditFilterState = {
  dateFrom: string;
  dateTo: string;
  employee: string;
  showVoided: boolean;
};

const filterState: AuditFilterState = {
  dateFrom: offsetIsoDate(-7),
  dateTo: offsetIsoDate(0),
  employee: "",
  showVoided: false,
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatMoney(n: number): string {
  return n.toFixed(2);
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

export function isFinanceRegisterAuditPath(path: string): boolean {
  return path === FINANCE_REGISTER_AUDIT_PREFIX || path.startsWith(`${FINANCE_REGISTER_AUDIT_PREFIX}/`);
}

export function getActiveFinanceRegisterAuditSubPath(path: string): string {
  if (!isFinanceRegisterAuditPath(path)) return "";
  const sorted = [...FINANCE_REGISTER_AUDIT_PAGES].sort((a, b) => b.path.length - a.path.length);
  for (const page of sorted) {
    if (path === page.path || path.startsWith(`${page.path}/`)) return page.path;
  }
  return FINANCE_REGISTER_AUDIT_PAYMENTS_PATH;
}

export function findFinanceRegisterAuditTitle(
  path: string,
): { title: string; module: string } | null {
  if (!isFinanceRegisterAuditPath(path)) return null;
  const active = getActiveFinanceRegisterAuditSubPath(path);
  const page = FINANCE_REGISTER_AUDIT_PAGES.find((p) => p.path === active);
  return {
    title: page?.title ?? "收银记录与审计",
    module: "财务中心 · 收银记录与审计",
  };
}

function filterPayments(demoData: ReturnType<typeof readDemoAuditRecords> | null): PaymentRecord[] {
  const demo = demoData !== null;
  const stored = paymentRecords.filter((record) => !demo || !!record.storeId && recordMatchesSelectedStore(record.storeId));
  const records = demoData ? [...stored, ...demoData.payments] : stored;
  return records.filter((r) => {
    if (!demo && !recordMatchesSelectedStore(r.storeId)) return false;
    if (r.date < filterState.dateFrom || r.date > filterState.dateTo) return false;
    if (filterState.employee && r.payee !== filterState.employee) return false;
    if (!filterState.showVoided && r.voided) return false;
    return true;
  });
}

function filterCashDrawerSessions(demoData: ReturnType<typeof readDemoAuditRecords> | null): CashDrawerSessionRecord[] {
  const demo = demoData !== null;
  const stored = cashDrawerSessions.filter((record) => !demo || !!record.storeId && recordMatchesSelectedStore(record.storeId));
  const records = demoData ? [...stored, ...demoData.sessions] : stored;
  return records.filter((r) => {
    if (!demo && !recordMatchesSelectedStore(r.storeId)) return false;
    const day = r.from.slice(0, 10);
    if (day < filterState.dateFrom || day > filterState.dateTo) return false;
    if (filterState.employee && r.name !== filterState.employee) return false;
    return true;
  });
}

function renderEmployeeOptions(selected: string, paymentsMode: boolean, employees: string[]): string {
  const label = paymentsMode ? "根据支付员工筛选" : "按收银员筛选";
  const opts = [
    `<option value="">${escapeHtml(label)}</option>`,
    ...employees.map(
      (e) =>
        `<option value="${escapeHtml(e)}"${e === selected ? " selected" : ""}>${escapeHtml(e)}</option>`,
    ),
  ];
  return opts.join("");
}

function renderPaymentsTable(rows: PaymentRecord[]): string {
  if (!rows.length) {
    return `<tr><td colspan="6" class="px-4 py-10 text-center text-sm text-muted-foreground">暂无记录，可点击右上角「+」新增</td></tr>`;
  }
  return rows
    .map(
      (r) => `
    <tr class="border-b border-border/60 hover:bg-muted/30">
      <td class="px-4 py-2.5 text-sm">${escapeHtml(r.payee)}</td>
      <td class="px-4 py-2.5 text-sm">${escapeHtml(r.date)}</td>
      <td class="px-4 py-2.5 text-sm tabular-nums">${formatMoney(r.amount)}</td>
      <td class="px-4 py-2.5 text-sm">${escapeHtml(r.operator)}</td>
      <td class="px-4 py-2.5 text-sm">${escapeHtml(r.drawer)}</td>
      <td class="px-4 py-2.5 text-sm">${r.voided ? '<span data-mb-list-status="warning">是</span>' : '<span data-mb-list-muted>—</span>'}</td>
    </tr>`,
    )
    .join("");
}

function cashDrawerAmountsMismatch(loginAmount: number, logoutAmount: number | null): boolean {
  return logoutAmount != null && Math.abs(loginAmount - logoutAmount) > 0.001;
}

function renderCashDrawerTable(rows: CashDrawerSessionRecord[]): string {
  if (!rows.length) {
    return `<tr><td colspan="7" class="px-4 py-10 text-center text-sm text-muted-foreground">暂无记录，可点击右上角「+」新增</td></tr>`;
  }
  return rows
    .map(
      (r) => `
    <tr class="border-b border-border/60 hover:bg-muted/30">
      <td class="px-4 py-2.5 text-sm">${escapeHtml(r.name)}</td>
      <td class="px-4 py-2.5 text-sm">${escapeHtml(r.drawer)}</td>
      <td class="px-4 py-2.5 text-sm tabular-nums">${formatMoney(r.loginAmount)}</td>
      <td class="px-4 py-2.5 text-sm tabular-nums">${r.logoutAmount == null ? "—" : formatMoney(r.logoutAmount)}</td>
      <td class="px-4 py-2.5 text-sm">${escapeHtml(r.from.replace("T", " "))}</td>
      <td class="px-4 py-2.5 text-sm">${r.to ? escapeHtml(r.to.replace("T", " ")) : "—"}</td>
      <td class="max-w-[12rem] truncate px-4 py-2.5 text-sm" title="${escapeHtml(r.amountMismatchRemark ?? "")}">${r.amountMismatchRemark ? escapeHtml(r.amountMismatchRemark) : "—"}</td>
    </tr>`,
    )
    .join("");
}

function renderAddDialogShell(title: string, formBody: string, formMode: string): string {
  return `
    <div
      id="finance-register-audit-add-dialog"
      class="fixed inset-0 z-[10040] hidden items-center justify-center overflow-y-auto p-4"
      data-register-audit-add-overlay
      aria-hidden="true"
      role="presentation"
    >
      <button type="button" class="absolute inset-0 bg-black/40" data-register-audit-add-backdrop aria-label="关闭"></button>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="finance-register-audit-add-dialog-title"
        class="relative z-10 my-auto w-full max-w-md rounded-xl border border-border bg-card p-0 shadow-xl"
      >
        <form class="flex flex-col" data-register-audit-add-form="${formMode}">
          <div class="border-b border-border px-5 py-4">
            <h2 id="finance-register-audit-add-dialog-title" class="text-base font-semibold text-foreground">${escapeHtml(title)}</h2>
          </div>
          <div class="space-y-3 px-5 py-4">${formBody}</div>
          <div class="flex justify-end gap-2 border-t border-border px-5 py-3">
            <button type="button" class="rounded-md border border-border px-4 py-2 text-sm hover:bg-muted" data-register-audit-add-cancel>取消</button>
            <button type="submit" class="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90">保存</button>
          </div>
        </form>
      </div>
    </div>`;
}

function renderAddDialog(activePath: string, employees: string[]): string {
  const isPayments = activePath === FINANCE_REGISTER_AUDIT_PAYMENTS_PATH;
  const drawerOpts = MOCK_DRAWERS.map(
    (d) => `<option value="${escapeHtml(d)}">${escapeHtml(d)}</option>`,
  ).join("");
  const employeeOpts = employees.map(
    (e) => `<option value="${escapeHtml(e)}">${escapeHtml(e)}</option>`,
  ).join("");

  if (isPayments) {
    return renderAddDialogShell(
      "新增付款记录",
      `
          <label class="block text-sm">
            <span class="mb-1 block text-muted-foreground">收款人</span>
            <select name="payee" required class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">${employeeOpts}</select>
          </label>
          <label class="block text-sm">
            <span class="mb-1 block text-muted-foreground">日期</span>
            <input name="date" type="date" required value="${todayIsoDate()}" class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </label>
          <label class="block text-sm">
            <span class="mb-1 block text-muted-foreground">金额</span>
            <input name="amount" type="number" step="0.01" min="0" required class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </label>
          <label class="block text-sm">
            <span class="mb-1 block text-muted-foreground">操作人员</span>
            <select name="operator" required class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">${employeeOpts}</select>
          </label>
          <label class="block text-sm">
            <span class="mb-1 block text-muted-foreground">钱箱</span>
            <select name="drawer" required class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">${drawerOpts}</select>
          </label>
          <label class="flex items-center gap-2 text-sm">
            <input name="voided" type="checkbox" class="size-4 rounded border-input" />
            <span>已作废</span>
          </label>`,
      "payments",
    );
  }

  return renderAddDialogShell(
    "新增钱箱登入退出记录",
    `
          <label class="block text-sm">
            <span class="mb-1 block text-muted-foreground">姓名</span>
            <select name="name" required class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">${employeeOpts}</select>
          </label>
          <label class="block text-sm">
            <span class="mb-1 block text-muted-foreground">钱箱</span>
            <select name="drawer" required class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm">${drawerOpts}</select>
          </label>
          <label class="block text-sm">
            <span class="mb-1 block text-muted-foreground">登入金额</span>
            <input name="loginAmount" type="number" step="0.01" min="0" required data-register-audit-login-amount class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </label>
          <label class="block text-sm">
            <span class="mb-1 block text-muted-foreground">登出金额（可选）</span>
            <input name="logoutAmount" type="number" step="0.01" min="0" data-register-audit-logout-amount class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </label>
          <label class="hidden text-sm" data-register-audit-mismatch-remark-wrap>
            <span class="mb-1 block text-muted-foreground">登入登出金额不一致理由备注</span>
            <textarea
              name="amountMismatchRemark"
              rows="3"
              maxlength="200"
              placeholder="请说明登入与登出金额不一致的原因"
              data-register-audit-mismatch-remark
              class="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm"
            ></textarea>
          </label>
          <label class="block text-sm">
            <span class="mb-1 block text-muted-foreground">从</span>
            <input name="from" type="datetime-local" required class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </label>
          <label class="block text-sm">
            <span class="mb-1 block text-muted-foreground">到（可选）</span>
            <input name="to" type="datetime-local" class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm" />
          </label>`,
    "cash-drawer",
  );
}

function openRegisterAuditAddDialog(): void {
  const overlay = document.getElementById("finance-register-audit-add-dialog");
  if (!overlay) return;
  overlay.classList.remove("hidden");
  overlay.classList.add("flex");
  overlay.setAttribute("aria-hidden", "false");
}

function closeRegisterAuditAddDialog(): void {
  const overlay = document.getElementById("finance-register-audit-add-dialog");
  if (!overlay) return;
  overlay.classList.add("hidden");
  overlay.classList.remove("flex");
  overlay.setAttribute("aria-hidden", "true");
}

export function renderFinanceRegisterAuditPageContent(path: string): string {
  const active = getActiveFinanceRegisterAuditSubPath(path);
  const isPayments = active === FINANCE_REGISTER_AUDIT_PAYMENTS_PATH;
  const demoData = isMerchantDemoAccount() ? readDemoAuditRecords() : null;
  const employeeNames = demoData?.employees ?? MOCK_EMPLOYEES;
  const paymentRows = isPayments ? filterPayments(demoData) : [];
  const drawerRows = isPayments ? [] : filterCashDrawerSessions(demoData);
  const needsStore = usesInPageStorePicker() && !selectedStoreId();

  const tableHead = isPayments
    ? `<tr>
        <th class="px-4 py-2.5 text-left text-sm font-medium">收款人</th>
        <th class="px-4 py-2.5 text-left text-sm font-medium">日期</th>
        <th class="px-4 py-2.5 text-left text-sm font-medium">金额</th>
        <th class="px-4 py-2.5 text-left text-sm font-medium">操作人员</th>
        <th class="px-4 py-2.5 text-left text-sm font-medium">钱箱</th>
        <th class="px-4 py-2.5 text-left text-sm font-medium">已作废</th>
      </tr>`
    : `<tr>
        <th class="px-4 py-2.5 text-left text-sm font-medium">姓名</th>
        <th class="px-4 py-2.5 text-left text-sm font-medium">钱箱</th>
        <th class="px-4 py-2.5 text-left text-sm font-medium">登入金额</th>
        <th class="px-4 py-2.5 text-left text-sm font-medium">登出金额</th>
        <th class="px-4 py-2.5 text-left text-sm font-medium">从</th>
        <th class="px-4 py-2.5 text-left text-sm font-medium">到</th>
        <th class="px-4 py-2.5 text-left text-sm font-medium">不一致备注</th>
      </tr>`;

  const emptyColspan = isPayments ? 6 : 7;
  const tableBody = needsStore
    ? `<tr><td colspan="${emptyColspan}" class="px-4 py-10 text-center text-sm text-muted-foreground">请先选择门店</td></tr>`
    : isPayments
      ? renderPaymentsTable(paymentRows)
      : renderCashDrawerTable(drawerRows);

  return `
    <div class="finance-register-audit-page flex min-h-0 flex-1 flex-col gap-4" data-register-audit-page="${isPayments ? "payments" : "cash-drawer"}" data-mb-list="page">
      <div class="flex shrink-0 flex-wrap items-end gap-3" data-mb-list-filters data-page-store-filter-row>
        ${renderCompactStoreFilter()}
        <label class="text-sm">
          <span class="mb-1 block text-xs text-muted-foreground">从</span>
          <input type="date" data-register-audit-date-from data-mb-list-filter value="${escapeHtml(filterState.dateFrom)}" class="h-9 rounded-md border border-input bg-background px-3 text-sm" />
        </label>
        <label class="text-sm">
          <span class="mb-1 block text-xs text-muted-foreground">到</span>
          <input type="date" data-register-audit-date-to data-mb-list-filter value="${escapeHtml(filterState.dateTo)}" class="h-9 rounded-md border border-input bg-background px-3 text-sm" />
        </label>
        <label class="text-sm">
          <span class="sr-only">员工</span>
          <select data-register-audit-employee data-mb-list-filter class="h-9 min-w-[10rem] rounded-md border border-input bg-background px-3 text-sm">
            ${renderEmployeeOptions(filterState.employee, isPayments, employeeNames)}
          </select>
        </label>
        ${
          isPayments
            ? `<label class="mb-1.5 flex items-center gap-2 text-sm">
            <input type="checkbox" data-register-audit-show-voided class="size-4 rounded border-input"${filterState.showVoided ? " checked" : ""} />
            <span>显示已作废记录</span>
          </label>`
            : ""
        }
        <div class="flex flex-wrap items-end gap-2" data-mb-list-actions>
          <button type="button" data-register-audit-query class="h-12 rounded-xl border border-border bg-card px-4 text-sm font-medium text-foreground hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"${needsStore ? " disabled" : ""}>查询</button>
          <button type="button" data-register-audit-add data-mb-list-primary${needsStore ? " disabled" : ""}>新增</button>
        </div>
      </div>

      <div class="min-h-0 flex-1 overflow-auto" data-mb-list-scroll>
        <table class="w-full min-w-[40rem] border-collapse" data-mb-list-table>
          <thead class="sticky top-0 z-[1]">${tableHead}</thead>
          <tbody>${tableBody}</tbody>
        </table>
      </div>

      ${needsStore ? "" : renderAddDialog(active, employeeNames)}
    </div>`;
}

function readFilterFromDom(root: HTMLElement): void {
  const from = root.querySelector<HTMLInputElement>("[data-register-audit-date-from]");
  const to = root.querySelector<HTMLInputElement>("[data-register-audit-date-to]");
  const employee = root.querySelector<HTMLSelectElement>("[data-register-audit-employee]");
  const showVoided = root.querySelector<HTMLInputElement>("[data-register-audit-show-voided]");
  if (from?.value) filterState.dateFrom = from.value;
  if (to?.value) filterState.dateTo = to.value;
  if (employee) filterState.employee = employee.value;
  if (showVoided) filterState.showVoided = showVoided.checked;
}

function syncCashDrawerMismatchRemarkField(form: HTMLFormElement): void {
  const loginInput = form.querySelector<HTMLInputElement>("[data-register-audit-login-amount]");
  const logoutInput = form.querySelector<HTMLInputElement>("[data-register-audit-logout-amount]");
  const wrap = form.querySelector<HTMLElement>("[data-register-audit-mismatch-remark-wrap]");
  const remark = form.querySelector<HTMLTextAreaElement>("[data-register-audit-mismatch-remark]");
  if (!loginInput || !logoutInput || !wrap || !remark) return;

  const loginAmount = Number(loginInput.value);
  const logoutRaw = logoutInput.value.trim();
  const logoutAmount = logoutRaw === "" ? null : Number(logoutRaw);
  const mismatch =
    logoutAmount != null && Number.isFinite(loginAmount) && cashDrawerAmountsMismatch(loginAmount, logoutAmount);

  wrap.classList.toggle("hidden", !mismatch);
  remark.required = mismatch;
  if (!mismatch) remark.value = "";
}

export function bindFinanceRegisterAuditUi(remount: () => void): void {
  const root = document.querySelector<HTMLElement>("[data-register-audit-page]");
  if (!root) return;

  if (ensureInPageDefaultStoreSelected()) {
    remount();
    return;
  }

  const storeSelect = root.querySelector<HTMLSelectElement>("[data-register-audit-store-filter]");
  if (storeSelect && storeSelect.dataset.bound !== "1") {
    storeSelect.dataset.bound = "1";
    storeSelect.addEventListener("change", () => {
      const storeId = storeSelect.value;
      if (!storeId) return;
      const scope = readScopeFilters();
      writeScopeFilters({ ...scope, store: storeId });
      remount();
    });
  }

  root.querySelector("[data-register-audit-query]")?.addEventListener("click", () => {
    readFilterFromDom(root);
    remount();
  });

  root.querySelector("[data-register-audit-add]")?.addEventListener("click", () => {
    if (usesInPageStorePicker() && !selectedStoreId()) return;
    openRegisterAuditAddDialog();
    const form = root.querySelector<HTMLFormElement>('[data-register-audit-add-form="cash-drawer"]');
    if (form) syncCashDrawerMismatchRemarkField(form);
  });

  root.querySelector("[data-register-audit-add-backdrop]")?.addEventListener("click", () => {
    closeRegisterAuditAddDialog();
  });

  root.querySelectorAll("[data-register-audit-add-cancel]").forEach((btn) => {
    btn.addEventListener("click", () => {
      closeRegisterAuditAddDialog();
    });
  });

  const form = root.querySelector<HTMLFormElement>("[data-register-audit-add-form]");
  form?.querySelector("[data-register-audit-login-amount]")?.addEventListener("input", () => {
    if (form) syncCashDrawerMismatchRemarkField(form);
  });
  form?.querySelector("[data-register-audit-logout-amount]")?.addEventListener("input", () => {
    if (form) syncCashDrawerMismatchRemarkField(form);
  });

  form?.addEventListener("submit", (e) => {
    e.preventDefault();
    const mode = form.getAttribute("data-register-audit-add-form");
    const fd = new FormData(form);
    const storeId = selectedStoreId();
    if (mode === "payments") {
      paymentRecords.unshift({
        id: `p${Date.now()}`,
        payee: String(fd.get("payee") ?? ""),
        date: String(fd.get("date") ?? todayIsoDate()),
        amount: Number(fd.get("amount") ?? 0),
        operator: String(fd.get("operator") ?? ""),
        drawer: String(fd.get("drawer") ?? ""),
        voided: fd.get("voided") === "on",
        storeId,
      });
    } else {
      const logoutRaw = fd.get("logoutAmount");
      const toRaw = fd.get("to");
      const loginAmount = Number(fd.get("loginAmount") ?? 0);
      const logoutAmount = logoutRaw ? Number(logoutRaw) : null;
      const remarkRaw = String(fd.get("amountMismatchRemark") ?? "").trim();
      if (cashDrawerAmountsMismatch(loginAmount, logoutAmount) && !remarkRaw) {
        form.querySelector<HTMLTextAreaElement>("[data-register-audit-mismatch-remark]")?.focus();
        return;
      }
      cashDrawerSessions.unshift({
        id: `d${Date.now()}`,
        name: String(fd.get("name") ?? ""),
        drawer: String(fd.get("drawer") ?? ""),
        loginAmount,
        logoutAmount,
        from: String(fd.get("from") ?? ""),
        to: toRaw ? String(toRaw) : null,
        amountMismatchRemark: cashDrawerAmountsMismatch(loginAmount, logoutAmount) ? remarkRaw : null,
        storeId,
      });
    }
    closeRegisterAuditAddDialog();
    remount();
  });
}
export { listDemoFinanceEntries, summarizeDemoFinance } from "../demo-scenario/adapters/finance-demo-adapter";
