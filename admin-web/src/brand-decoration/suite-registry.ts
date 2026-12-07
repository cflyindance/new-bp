import type { CatalogPageSuite, Channel } from './domain';
export type SuiteRow = { channel: Channel; id: string; active?: CatalogPageSuite; draft?: CatalogPageSuite; offline?: boolean;
    updated?: string; history?: { from: number; to: number; before?: string; after?: string; at: string; actor: string }[] };
const key = 'menusifu:brand-decoration:suites:v1';
// Existing shared catalog entries remain platform suites.
const suiteKey = (brand?: string) => brand ? key + ':brand:' + encodeURIComponent(brand) : key;
export const readSuites = (brand?: string): SuiteRow[] =>
    typeof localStorage === 'undefined' ? [] : JSON.parse(localStorage.getItem(suiteKey(brand)) ?? '[]');
export const writeSuites = (rows: SuiteRow[], brand?: string) => localStorage.setItem(suiteKey(brand), JSON.stringify(rows));
