import { USAGE_SOURCES, usageStoreKey, type UsagePage, type UsageRow } from './usage-analysis-domain';

export const ASSET_TYPES = {
  suite: USAGE_SOURCES.suite,
  platform: USAGE_SOURCES.platform,
  ai: USAGE_SOURCES.ai,
  reference: USAGE_SOURCES.reference,
} as const;

type AssetType = keyof typeof ASSET_TYPES;

export interface AssetFilters {
  keyword: string;
  channel: string;
  source: string;
  pricing: string;
  brand: string;
  region: string;
}

export interface AssetStoreUsage {
  row: UsageRow;
  pages: UsagePage[];
}

export interface AssetUsage {
  name: string;
  source: AssetType;
  channel: UsageRow['channel'];
  pricing: NonNullable<UsagePage['pricing']>;
  stores: AssetStoreUsage[];
  brands: { brand: UsageRow['brand']; storeCount: number }[];
}

export function assetVersion(page: UsagePage) {
  return page.source === 'suite' ? page.suite?.version : page.templateVersion;
}

export function aggregateAssetUsage(rows: readonly UsageRow[], filters: AssetFilters): AssetUsage[] {
  type Group = { asset: UsagePage; source: AssetType; channel: UsageRow['channel']; stores: Map<string, AssetStoreUsage> };
  const groups = new Map<string, Group>();
  const keyword = filters.keyword.trim().toLocaleLowerCase();

  for (const row of rows) {
    if ((filters.channel && row.channel !== filters.channel)
      || (filters.brand && row.brand.id !== filters.brand)
      || (filters.region && row.store.region !== filters.region)) continue;

    for (const page of row.pages) {
      if (!page.release || !page.assetId || page.source === 'system' || page.source === 'custom'
        || (filters.source && page.source !== filters.source)
        || (filters.pricing && page.pricing !== filters.pricing)) continue;

      const key = JSON.stringify([row.channel, page.source, page.assetId]);
      let group = groups.get(key);
      if (!group) {
        group = { asset: page, source: page.source, channel: row.channel, stores: new Map() };
        groups.set(key, group);
      } else if ((assetVersion(page) ?? 0) > (assetVersion(group.asset) ?? 0)) {
        group.asset = page;
      }

      const storeKey = usageStoreKey(row);
      let store = group.stores.get(storeKey);
      if (!store) {
        store = { row, pages: [] };
        group.stores.set(storeKey, store);
      }
      store.pages.push(page);
    }
  }

  return [...groups.values()]
    .filter(({ asset }) => asset.template.toLocaleLowerCase().includes(keyword))
    .map(({ asset, source, channel, stores }): AssetUsage => {
      const brands = new Map<string, AssetUsage['brands'][number]>();
      for (const { row } of stores.values()) {
        const existing = brands.get(row.brand.id);
        if (existing) existing.storeCount++;
        else brands.set(row.brand.id, { brand: row.brand, storeCount: 1 });
      }
      return {
        name: asset.template,
        source,
        channel,
        pricing: asset.pricing ?? 'unknown',
        stores: [...stores.values()],
        brands: [...brands.values()].sort((a, b) => b.storeCount - a.storeCount || a.brand.name.localeCompare(b.brand.name, 'zh-CN')),
      };
    })
    .sort((a, b) => b.stores.length - a.stores.length || a.name.localeCompare(b.name, 'zh-CN') || a.channel.localeCompare(b.channel));
}
