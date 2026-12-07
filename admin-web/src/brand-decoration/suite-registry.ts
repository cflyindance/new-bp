import type { CatalogPageSuite, Channel } from './domain';
export type SuiteRow = { channel: Channel; id: string; active?: CatalogPageSuite; draft?: CatalogPageSuite; offline?: boolean;
    updated?: string; history?: { from: number; to: number; before?: string; after?: string; at: string; actor: string }[] };
const key = 'menusifu:brand-decoration:suites:v1';
export const readSuites = (): SuiteRow[] => typeof localStorage === 'undefined' ? [] : JSON.parse(localStorage.getItem(key) ?? '[]');
export const writeSuites = (rows: SuiteRow[]) => localStorage.setItem(key, JSON.stringify(rows));
