import {
  layoutName, pages, pageSuites, type CatalogPageSuite, type Channel, type DecorationData, type Release,
} from './domain';
import { planAt, type PlanStore } from './plans';
import { SUITE_INDUSTRIES } from './industry-suites';

export const USAGE_CHANNELS = { kiosk: 'Kiosk', emenu: 'eMenu' } as const;
export const USAGE_SOURCES = {
  system: '系统默认',
  suite: '整套套件',
  platform: '平台单页模板',
  custom: '商家自建',
  reference: '参考图生成',
  ai: 'AI 生成',
} as const;
export const USAGE_PRICING = { free: '免费', paid: '收费', unknown: '未知' } as const;

type Source = keyof typeof USAGE_SOURCES;
type Pricing = keyof typeof USAGE_PRICING;
type UsedSuite = { id: string; name: string; version: number; authorized: boolean | null };

export interface UsageStore extends PlanStore {
  mid: string;
  region: string;
  channels: readonly Channel[];
}

export interface UsageBrand {
  id: string;
  name: string;
  merchant: string;
  stores: readonly UsageStore[];
  decoration: DecorationData;
  aiTemplateIds?: ReadonlySet<string>;
}

export interface UsagePage {
  id: string;
  label: string;
  release?: Release;
  source: Source;
  template: string;
  assetId?: string;
  templateVersion?: number;
  suite?: UsedSuite;
  pricing?: Pricing;
}

export interface UsageRow {
  brand: Pick<UsageBrand, 'id' | 'name' | 'merchant'>;
  store: UsageStore;
  channel: Channel;
  daily?: Release;
  activity?: Release;
  pages: UsagePage[];
  entitlements: string[];
}

const suiteCatalog = (channel: Channel): Map<string, CatalogPageSuite> =>
  new Map([...pageSuites(channel), ...SUITE_INDUSTRIES.flatMap(industry => pageSuites(channel, industry.id))]
    .map(suite => [suite.id, suite]));

export function buildUsageRows(brands: readonly UsageBrand[], at: number): UsageRow[] {
  const catalogs = { kiosk: suiteCatalog('kiosk'), emenu: suiteCatalog('emenu') };
  return brands.flatMap(brand => brand.stores.flatMap(store => store.channels.map(channel => {
    const { fallback: daily, active: activity } = planAt(brand.decoration, store.id, channel, at);
    const catalog = catalogs[channel];
    const paidPresets = [...catalog.values()].filter(suite => suite.priceUsdCents);
    const usedPages = pages(channel).map(([id, label]): UsagePage => {
      const release = activity?.rules.pageIds.includes(id) ? activity : daily;
      const style = release?.snapshot.styles[id];
      if (!style || style.mode === 'default') {
        return { id, label, release, source: 'system', template: '系统默认' };
      }
      if (style.referenceTemplate || style.referenceLayout) {
        const template = style.referenceTemplate;
        const fromAI = template && brand.aiTemplateIds?.has(template.id);
        return {
          id, label, release, source: fromAI ? 'ai' : 'reference',
          template: template?.name ?? '参考图布局', assetId: template?.id,
          templateVersion: template?.version, pricing: fromAI ? 'unknown' : 'free',
        };
      }
      const baseSuite = style.fromSuite ? release?.snapshot.pageSuite : undefined;
      const paidSinglePage = paidPresets.find(suite => suite.preset === style.preset);
      const usedSuite = baseSuite ?? paidSinglePage;
      const suiteItem = usedSuite && catalog.get(usedSuite.id);
      const pricing = suiteItem?.priceUsdCents ? 'paid' : usedSuite && !suiteItem ? 'unknown' : 'free';
      return {
        id, label, release, pricing,
        source: baseSuite ? 'suite' : style.preset ? 'platform' : 'custom',
        template: baseSuite?.name ?? (style.preset ? layoutName(style) : '自定义布局'),
        assetId: baseSuite?.id ?? (style.preset ? JSON.stringify([style.industry ?? null, style.preset]) : undefined),
        suite: usedSuite && {
          id: usedSuite.id, name: usedSuite.name, version: usedSuite.version,
          authorized: pricing === 'paid'
            ? !!brand.decoration.suitePurchases?.some(item => item.channel === channel && item.suiteId === usedSuite.id)
            : null,
        },
      };
    });
    const entitlements = (brand.decoration.suitePurchases ?? [])
      .filter(item => item.channel === channel)
      .map(item => catalog.get(item.suiteId)?.name ?? item.suiteId);
    return { brand: { id: brand.id, name: brand.name, merchant: brand.merchant }, store, channel, daily, activity, pages: usedPages, entitlements };
  })));
}

export const rowCovered = (row: UsageRow): boolean => row.pages.some(page => !!page.release);

export interface UsageFilters {
  keyword: string;
  region: string;
  brand: string;
  channel: string;
  scheme: string;
  suite: string;
  source: string;
  pricing: string;
  coverage: string;
}

const includesKeyword = (value: string, keyword: string): boolean =>
  value.toLocaleLowerCase().includes(keyword);

export function usageSchemeKey(row: UsageRow, release: Release): string {
  return [row.brand.id, row.channel, release.snapshot.id].join('/');
}

function matchesAssets(row: UsageRow, page: UsagePage, filters: UsageFilters): boolean {
  return (!filters.scheme || !!page.release && usageSchemeKey(row, page.release) === filters.scheme) &&
    (!filters.suite || page.suite?.id === filters.suite) &&
    (!filters.source || page.source === filters.source) &&
    (!filters.pricing || page.pricing === filters.pricing);
}

export function selectUsage(rows: readonly UsageRow[], filters: UsageFilters) {
  const keyword = filters.keyword.trim().toLocaleLowerCase();
  const eligible = rows.filter(row =>
    (!filters.brand || row.brand.id === filters.brand) &&
    (!filters.region || row.store.region === filters.region) &&
    (!filters.channel || row.channel === filters.channel) &&
    (!keyword || [row.store.name, row.store.mid, row.brand.name, row.brand.merchant]
      .some(value => includesKeyword(value, keyword))));
  const matched = eligible.filter(row => {
    if (filters.coverage && rowCovered(row) !== (filters.coverage === 'covered')) return false;
    return row.pages.some(page => matchesAssets(row, page, filters));
  });
  return { eligible, matched };
}

const uniqueCount = (rows: readonly UsageRow[], key: (row: UsageRow) => string) => new Set(rows.map(key)).size;
export const usageStoreKey = (row: UsageRow) => JSON.stringify([row.brand.id, row.store.id]);

export function summarizeUsage(eligible: readonly UsageRow[], matched: readonly UsageRow[], filters: UsageFilters) {
  const withPage = (predicate: (page: UsagePage) => boolean) =>
    matched.filter(row => row.pages.some(page => matchesAssets(row, page, filters) && predicate(page)));
  const covered = withPage(page => !!page.release);
  return {
    brands: uniqueCount(covered, row => row.brand.id),
    stores: uniqueCount(covered, usageStoreKey),
    paid: uniqueCount(withPage(page => page.pricing === 'paid'), usageStoreKey),
    ai: uniqueCount(withPage(page => page.source === 'ai'), usageStoreKey),
    reference: uniqueCount(withPage(page => page.source === 'reference'), usageStoreKey),
    coverage: (Object.keys(USAGE_CHANNELS) as Channel[]).map(channel => ({
      channel,
      numerator: uniqueCount(covered.filter(row => row.channel === channel), usageStoreKey),
      denominator: uniqueCount(eligible.filter(row => row.channel === channel), usageStoreKey),
    })),
  };
}
