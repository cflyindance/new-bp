import type { EnterpriseMerchantSnapshot } from "../src/config/enterprise-merchant-types";
import { generateDemoScenario } from "../src/demo-scenario/demo-scenario-generator";
import { listDemoAttendance, listDemoEmployees, listDemoPayroll, toPayrollRoster } from "../src/demo-scenario/adapters/team-demo-adapter";
import { readTeamEmployeeRoster, rosterEmployeeMatchesStores, synchronizeDemoEmployeeRoster, TEAM_EMPLOYEE_ROSTER_STORAGE_KEY } from "../src/config/team-employee-roster-scope";

const snapshot = { merchants: [{ merchantId: "b", groupId: "g", name: "品牌", timezone: "Asia/Shanghai" }], stores: [{ storeId: "s", merchantId: "b", name: "门店", status: "open" }] } as unknown as EnterpriseMerchantSnapshot;
const scenario = generateDemoScenario({ snapshot, scenarioId: "team", scenarioVersion: 1, anchorDate: "2026-09-24" });
const scope = { groupId: "g", brandIds: ["b"], storeIds: ["s"] };
const employees = listDemoEmployees(scenario, scope);
const attendance = listDemoAttendance(scenario, scope);
const payroll = listDemoPayroll(scenario, scope);
if (!employees.length || !attendance.length || !payroll.length || toPayrollRoster(scenario, scope).length !== employees.length) throw new Error("team projection is empty");
for (const pay of payroll) {
  const employee = scenario.employees[pay.employeeId];
  const row = attendance.find((item) => item.employeeId === pay.employeeId && item.businessDate === pay.businessDate);
  if (!employee || !row) throw new Error(`broken payroll link ${pay.payrollEntryId}`);
  const expected = Math.round(employee.wageMinorPerHour * row.regularMinutes / 60) + Math.round(employee.wageMinorPerHour * 1.5 * row.overtimeMinutes / 60) + pay.tipsMinor;
  if (expected !== pay.grossPayMinor) throw new Error(`payroll mismatch ${pay.payrollEntryId}`);
}

const values = new Map<string, string>();
const storage = {
  getItem: (key: string) => values.get(key) ?? null,
  setItem: (key: string, value: string) => values.set(key, value),
};
Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true });
Object.defineProperty(globalThis, "window", { value: new EventTarget(), configurable: true });
const preserved = { id: "custom", name: "员工", store: "门店", rate: 17 };
storage.setItem(TEAM_EMPLOYEE_ROSTER_STORAGE_KEY, JSON.stringify([preserved]));
if (synchronizeDemoEmployeeRoster(scenario) !== 5) throw new Error("each store should receive five roster employees");
if (synchronizeDemoEmployeeRoster(scenario) !== 0) throw new Error("roster synchronization must be idempotent");
const roster = readTeamEmployeeRoster(storage);
const custom = roster.find((row) => row.id === preserved.id);
if (custom?.rate !== preserved.rate || custom?.storeId !== "s") throw new Error("saved employee migration lost data");
const stores = [{ value: "s", labelZh: "门店", labelEn: "Store" }, { value: "other", labelZh: "门店", labelEn: "Store" }];
for (const employee of employees) {
  const row = roster.find((item) => item.id === employee.employeeId);
  if (!row || !rosterEmployeeMatchesStores(row, stores, "s") || rosterEmployeeMatchesStores(row, stores, "other")) {
    throw new Error(`employee leaked into another store: ${employee.employeeId}`);
  }
}
console.log("demo team adapter: ok");
