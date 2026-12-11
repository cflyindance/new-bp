import { platformSuiteOperationExamples } from './suite-operation-examples';
import type { CatalogPageSuite, Channel } from './domain';
export type SuiteRow = { channel: Channel; id: string; active?: CatalogPageSuite; draft?: CatalogPageSuite; offline?: boolean;
    updated?: string; history?: { from: number; to: number; before?: string; after?: string; at: string; actor: string }[] };
const key = 'menusifu:brand-decoration:suites:v1';
// Existing shared catalog entries remain platform suites.
const suiteKey = (brand?: string) => brand ? key + ':brand:' + encodeURIComponent(brand) : key;
export const SUITE_OPERATIONS = ['新增草稿', '保存草稿', '上架', '发布新版本', '重新上架', '下架', '定价', '删除'] as const;
export type SuiteOperation = typeof SUITE_OPERATIONS[number];
export type SuiteLogSnapshot = { name: string; status: string; version: string; price: string; industry: string };
export type SuiteOperationRecord = {
    id: string; at: string; actor: string; suiteId: string; channel: Channel; operation: SuiteOperation;
    before?: SuiteLogSnapshot; after?: SuiteLogSnapshot;
};
type SuiteCatalog = { rows: SuiteRow[]; operations: SuiteOperationRecord[] };

function readCatalog(brand?: string): SuiteCatalog {
    if (typeof localStorage === 'undefined') return { rows: [], operations: [] };
    const value: SuiteCatalog | SuiteRow[] = JSON.parse(localStorage.getItem(suiteKey(brand)) ?? '[]');
    if (Array.isArray(value)) return { rows: value, operations: [] };
    if (!Array.isArray(value?.rows) || !Array.isArray(value.operations)) throw Error('无法读取套件目录');
    return value;
}

export const readSuites = (brand?: string): SuiteRow[] => readCatalog(brand).rows;
export function readSuiteOperations(): SuiteOperationRecord[] {
    const catalog = readCatalog();
    if (typeof localStorage === 'undefined') return catalog.operations;
    const examples = platformSuiteOperationExamples();
    const existing = new Set(catalog.operations.map(record => record.id));
    const missing = examples.filter(record => !existing.has(record.id));
    if (!missing.length) return catalog.operations;

    const operations = [...catalog.operations, ...missing]
        .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
    localStorage.setItem(suiteKey(), JSON.stringify({ rows: catalog.rows, operations }));
    return operations;
}

export function writeSuites(rows: SuiteRow[], brand?: string, operation?: SuiteOperationRecord): void {
    const operations = readCatalog(brand).operations;
    if (operation) operations.unshift(operation);
    localStorage.setItem(suiteKey(brand), JSON.stringify(operations.length ? { rows, operations } : rows));
}

export function initializePlatformSuiteScenarios(examples: () => SuiteRow[]): SuiteRow[] {
    const saved = readSuites();
    const marker = key + ':list-scenarios:v1';
    if (localStorage.getItem(marker) === '1') return saved;
    const missing = examples().filter(example => !saved.some(row => row.channel === example.channel && row.id === example.id));
    const next = [...saved, ...missing];
    try {
        if (missing.length) writeSuites(next);
        localStorage.setItem(marker, '1');
    } catch {
        return readSuites();
    }
    return next;
}
