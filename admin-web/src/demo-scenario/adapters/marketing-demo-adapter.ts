import type { DemoScenario, DemoScenarioScope } from "../demo-scenario-types";

export function listDemoCampaignPerformance(scenario: DemoScenario, scope: DemoScenarioScope) {
  const stores = new Set(scope.storeIds);
  const brands = new Set(scope.brandIds);
  const campaigns = Object.values(scenario.campaigns).filter((campaign) =>
    (!brands.size || brands.has(campaign.brandId)) && campaign.storeIds.some((id) => stores.has(id)),
  );
  const totals = new Map(campaigns.map((campaign) => [campaign.campaignId, {
    redeemedOrderCount: 0, discountCostMinor: 0, attributedRevenueMinor: 0,
  }]));
  for (const order of Object.values(scenario.orders)) {
    if (!order.campaignId || !stores.has(order.storeId)) continue;
    const metrics = totals.get(order.campaignId);
    if (!metrics) continue;
    metrics.redeemedOrderCount += 1;
    metrics.discountCostMinor += order.discountMinor;
    metrics.attributedRevenueMinor += order.payableMinor;
  }
  return campaigns.map((campaign) => ({ ...campaign, ...totals.get(campaign.campaignId)! }));
}
