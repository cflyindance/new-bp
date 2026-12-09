import type { MerchantOrgRegion } from './enterprise-merchant-types';

/** Iterative traversal keeps arbitrary business depth independent of the JS call stack. */
export function regionDescendants(regions: readonly MerchantOrgRegion[], id: string): Set<string> {
  const children = new Map<string, string[]>();
  for (const region of regions) {
    const parent = region.parentRegionId || '';
    children.set(parent, [...(children.get(parent) ?? []), region.regionId]);
  }
  const result = new Set<string>();
  const pending = [id];
  while (pending.length) {
    const next = pending.pop()!;
    if (result.has(next)) continue;
    result.add(next);
    pending.push(...(children.get(next) ?? []));
  }
  return result;
}

export function regionPath(regions: readonly MerchantOrgRegion[], id: string): string {
  const byId = new Map(regions.map(region => [region.regionId, region]));
  const names: string[] = [];
  const seen = new Set<string>();
  let current = byId.get(id);
  while (current && !seen.has(current.regionId)) {
    seen.add(current.regionId);
    names.push(current.name);
    current = byId.get(current.parentRegionId || '');
  }
  return names.reverse().join(' / ');
}

export function regionTreeRows(regions: readonly MerchantOrgRegion[]): Array<{ region: MerchantOrgRegion; depth: number }> {
  const byId = new Map(regions.map(region => [region.regionId, region]));
  const children = new Map<string, MerchantOrgRegion[]>();
  for (const region of regions) {
    const parent = byId.has(region.parentRegionId || '') ? region.parentRegionId! : '';
    children.set(parent, [...(children.get(parent) ?? []), region]);
  }
  const pending = (children.get('') ?? []).map(region => ({ region, depth: 0 })).reverse();
  const rows: Array<{ region: MerchantOrgRegion; depth: number }> = [];
  const seen = new Set<string>();
  while (pending.length) {
    const row = pending.pop()!;
    if (seen.has(row.region.regionId)) continue;
    seen.add(row.region.regionId);
    rows.push(row);
    pending.push(...(children.get(row.region.regionId) ?? []).map(region => ({ region, depth: row.depth + 1 })).reverse());
  }
  return rows;
}
