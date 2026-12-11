import type { CatalogPageSuite, Channel } from './domain';
export type SuiteRow = { channel: Channel; id: string; active?: CatalogPageSuite; draft?: CatalogPageSuite; offline?: boolean;
    updated?: string; history?: { from: number; to: number; before?: string; after?: string; at: string; actor: string }[] };
const key = 'menusifu:brand-decoration:suites:v1';
// Existing shared catalog entries remain platform suites.
const suiteKey = (brand?: string) => brand ? key + ':brand:' + encodeURIComponent(brand) : key;
export const readSuites = (brand?: string): SuiteRow[] =>
    typeof localStorage === 'undefined' ? [] : JSON.parse(localStorage.getItem(suiteKey(brand)) ?? '[]');
export const writeSuites = (rows: SuiteRow[], brand?: string) => localStorage.setItem(suiteKey(brand), JSON.stringify(rows));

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
