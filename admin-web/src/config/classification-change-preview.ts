import type { BrandMenuGroupNode } from "./brand-menu-structure-picker-ui";
import type { ChangeDetailRow, DeploymentConfigChange } from "./deployment-types";

const menuNames = new Map<string, string>();
const scheduleNames = new Map<string, string>();
export function registerClassificationPreviewScheduleNames(schedules: Array<{id: string; name: string}>): void {
  schedules.forEach(schedule => scheduleNames.set(schedule.id, schedule.name));
}
export function registerClassificationPreviewMenuNames(trees: Record<string, BrandMenuGroupNode[]>): void {
  for (const [line, groups] of Object.entries(trees)) for (const group of groups) {
    menuNames.set(`${line}:g:${group.id}`, group.name);
    for (const category of group.categories) {
      menuNames.set(`${line}:c:${group.id}:${category.id}`, `${group.name} / ${category.name}`);
      for (const dish of category.dishes) menuNames.set(`${line}:d:${group.id}:${category.id}:${dish.id}`, `${group.name} / ${category.name} / ${dish.name}`);
    }
  }
}

const BASE = "/operations/queue-call/classification-settings";
const CATEGORIES = "foh-classification-categories";
const STATE = "foh-classification-settings:v1";
type ObjectValue = Record<string, unknown>;
type StoredField = { before: string | null; draft?: string };
const object = (value: unknown): ObjectValue => value && typeof value === "object" && !Array.isArray(value) ? value as ObjectValue : {};
const array = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const parse = (raw: string | null | undefined): unknown => { try { return raw ? JSON.parse(raw) : undefined; } catch { return undefined; } };
const equal = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const text = (value: unknown) => value === undefined || value === null || value === "" ? "未设置" : typeof value === "object" ? JSON.stringify(value) : String(value);

/** Read-only display adapter for the current classification save confirmation. Original records are never modified. */
export function classificationChangesForPreview(
  pageKey: string,
  changes: DeploymentConfigChange[],
  read: (field: string) => StoredField,
): DeploymentConfigChange[] {
  if (pageKey !== BASE) return changes;
  const categoriesField = read(CATEGORIES), stateField = read(STATE);
  if ([categoriesField.before, categoriesField.draft, stateField.before, stateField.draft].some(raw => raw && parse(raw) === undefined)) return changes;
  const beforeState = object(parse(stateField.before));
  const afterState = object(parse(stateField.draft ?? stateField.before));
  const beforeCategories = array(parse(categoriesField.before) ?? beforeState.categories).map(object);
  const afterCategories = array(parse(categoriesField.draft ?? categoriesField.before) ?? afterState.categories).map(object);
  const names = new Map([...beforeCategories, ...afterCategories].map(row => [String(row.id), String(row.name ?? row.id)]));
  const schedules = new Map([...scheduleNames, ...array(parse(read("418-business-hour-schedules").before)).map(object).map(row => [String(row.id), String(row.name ?? row.id)] as [string, string])]);
  const channelNames: Record<string, string> = { kiosk: "Kiosk", emenu: "eMenu", sdi: "SDI", pos: "POS" };
  const list = (value: unknown, labels?: Map<string, string> | Record<string, string>) => {
    const values = array(value).map(item => { const key = String(item); return labels instanceof Map ? labels.get(key) ?? key : labels?.[key] ?? key; });
    return values.length ? values.join("、") : "未配置";
  };
  const menu = (value: unknown) => Object.entries(object(value)).map(([line, selection]) => {
    const keys = array(selection).map(String);
    const count = new Set(keys.filter(key => key.startsWith("d:"))).size;
    const selected = keys.filter(key => key.startsWith("d:"));
    const scope = [...new Set(selected.length ? selected : keys)].sort().map(key => menuNames.get(`${line}:${key}`) ?? key).join("、");
    return keys.length ? `${channelNames[line] ?? line}：${count ? `${count} 道菜` : "已配置商品范围"}（${scope}）` : "";
  }).filter(Boolean).join("；") || "未配置";
  return changes.flatMap(change => {
    if (![CATEGORIES, STATE].includes(change.fieldKey ?? "")) return [change];
    const rows: ChangeDetailRow[] = [];
    const add = (key: string, label: string, before: unknown, after: unknown, format = text) => {
      if (!equal(before, after)) rows.push({ key, label, before: format(before), after: format(after) });
    };
    if (change.fieldKey === CATEGORIES) {
      const before = new Map(beforeCategories.map(row => [String(row.id), row]));
      const after = new Map(afterCategories.map(row => [String(row.id), row]));
      for (const id of new Set([...before.keys(), ...after.keys()])) {
        const b = before.get(id), a = after.get(id), name = names.get(id) ?? id;
        if (!b || !a) add(`${id}.presence`, `${name} · 分类`, b ? "已有分类" : undefined, a ? "新增分类" : undefined);
        const fields: Array<[string, string, ((value: unknown) => string)?]> = [
          ["name", "名称"], ["imageDataUrl", "分类图片", value => value ? "已设置图片" : "未设置"],
          ["displayChannels", "展示渠道", value => list(value, channelNames)], ["scheduleIds", "供应时段", value => list(value, schedules)],
        ];
        for (const [field, label, format] of fields) {
          if (field === "imageDataUrl" && b?.[field] && a?.[field] && !equal(b[field], a[field])) {
            rows.push({ key: `${id}.${field}`, label: `${name} · ${label}`, before: "原图片", after: "新图片" });
          } else add(`${id}.${field}`, `${name} · ${label}`, b?.[field], a?.[field], format);
        }
        for (const key of new Set([...Object.keys(b ?? {}), ...Object.keys(a ?? {})])) {
          if (!["id", ...fields.map(field => field[0])].includes(key)) add(`${id}.${key}`, `${name} · ${key}`, b?.[key], a?.[key]);
        }
      }
    } else {
      const beforeMenus = object(beforeState.menuByCategory), afterMenus = object(afterState.menuByCategory);
      for (const id of new Set([...Object.keys(beforeMenus), ...Object.keys(afterMenus)])) {
        const b = object(beforeMenus[id]), a = object(afterMenus[id]), name = names.get(id) ?? id;
        add(`${id}.orderable`, `${name} · 可下单菜单`, menu(b.orderableStructureByLine), menu(a.orderableStructureByLine));
        add(`${id}.viewOnlyMode`, `${name} · 仅查看配置方式`, b.viewOnlyMode ?? "category", a.viewOnlyMode ?? "category", value => value === "dish" ? "按菜配置" : "按分类配置");
        add(`${id}.viewOnlyCategoryIds`, `${name} · 仅查看分类`, list(b.viewOnlyCategoryIds, names), list(a.viewOnlyCategoryIds, names));
        add(`${id}.viewOnlyMenu`, `${name} · 仅查看菜品`, menu(b.viewOnlyStructureByLine), menu(a.viewOnlyStructureByLine));
        for (const key of new Set([...Object.keys(b), ...Object.keys(a)])) {
          if (!["displayName", "orderableStructureByLine", "viewOnlyMode", "viewOnlyCategoryIds", "viewOnlyStructureByLine"].includes(key)) add(`${id}.${key}`, `${name} · ${key}`, b[key], a[key]);
        }
      }
      for (const key of new Set([...Object.keys(beforeState), ...Object.keys(afterState)])) {
        if (!["categories", "menuByCategory"].includes(key) && !(key === "hoursNote" && !beforeState[key] && !afterState[key])) add(key, key === "hoursNote" ? "时段备注" : key, beforeState[key], afterState[key]);
      }
    }
    if (!rows.length) return [];
    const label = change.fieldKey === CATEGORIES ? "分类资料" : "分类菜单";
    return [{ ...change, label, details: rows, entities: undefined, changeKind: "setting" as const,
      before: rows.map(row => row.before).join("；"), after: rows.map(row => row.after).join("；") }];
  });
}
