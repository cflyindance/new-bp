import {
  applyPageSuite, copy, newScheme, pages, pageSuites, presetTheme, type Channel, type LayoutPreset, type Scheme,
} from './domain';
import { validatePlanRules, type PlanRules } from './plans';
import type { HomeTemplate } from './reference-template';
import type { UsageBrand, UsageStore } from './usage-analysis-domain';

const DAY = 86_400_000;
const GALLERY = 'simple-order';
const SIGNATURE = 'signature-collection';

const store = (mid: string, name: string, region: string, channels: readonly Channel[]): UsageStore =>
  ({ id: mid, mid, name, region, channels, timezone: 'America/Los_Angeles' });

function makeBrand(id: string, name: string, merchant: string, stores: UsageStore[]): UsageBrand {
  return { id, name, merchant, stores, decoration: { schema: 1, revision: 0, schemes: [], releases: [] } };
}

function addPlan(
  brand: UsageBrand, channel: Channel, name: string, targets: readonly UsageStore[], now: number,
  configure: (scheme: Scheme) => void, activity?: { from: number; to: number; pages: string[] },
) {
  const data = brand.decoration;
  const version = data.releases.filter(release => release.snapshot.channel === channel).length + 1;
  const id = brand.id + '-' + channel + '-' + version;
  const createdAt = new Date(now - 7 * DAY + version * 1_000).toISOString();
  const rules: PlanRules = {
    kind: activity ? 'activity' : 'default',
    storeIds: targets.map(store => store.id),
    timezone: targets[0].timezone,
    pageIds: activity?.pages ?? pages(channel).map(([id]) => id),
    ...(activity ? { starts: now + activity.from * DAY, ends: now + activity.to * DAY } : {}),
  };
  validatePlanRules(rules, channel, [...brand.stores]);
  const scheme = { ...newScheme(channel, name, brand.name), id, rules, updatedAt: createdAt };
  configure(scheme);
  data.schemes.unshift(scheme);
  data.releases.unshift({
    id: id + '-published', version, createdAt, actor: '品牌运营',
    scopeName: targets.map(store => store.name).join('、'), snapshot: copy(scheme), rules: copy(rules),
  });
}

function useSuite(scheme: Scheme, id: string) {
  const suite = pageSuites(scheme.channel).find(item => item.id === id);
  if (!suite) throw new Error('装修套件不存在');
  applyPageSuite(scheme, suite, true);
}

function useSinglePage(scheme: Scheme, page: string, preset: LayoutPreset) {
  scheme.styles[page] = { mode: 'custom', theme: presetTheme(preset, page), preset };
}

function useGeneratedTemplate(scheme: Scheme, id: string, name: string) {
  const template: HomeTemplate = {
    id, name, version: 1, target: { channel: scheme.channel, page: 'home' },
    layout: { imageFirst: true, align: 'center', imageShare: 52, radius: 16 },
  };
  scheme.styles.home = { mode: 'custom', theme: 'terra', referenceTemplate: template };
}

function grantSuite(brand: UsageBrand, channel: Channel, now: number) {
  const suite = pageSuites(channel).find(item => item.id === SIGNATURE);
  if (!suite?.priceUsdCents) throw new Error('收费套件不存在');
  (brand.decoration.suitePurchases ??= []).push({
    channel, suiteId: suite.id, priceUsdCents: suite.priceUsdCents,
    purchasedAt: new Date(now - 15 * DAY).toISOString(),
  });
}

export function decorationUsageDemo(now: number): UsageBrand[] {
  const both = ['kiosk', 'emenu'] as const;
  const kiosk = ['kiosk'] as const;
  const emenu = ['emenu'] as const;
  const bay = '湾区', la = '洛杉矶', sd = '圣迭戈';
  const oak = store('850001', '市中心店', bay, both);
  const hill = store('850002', '山景店', bay, both);
  const grove = store('850003', '湖畔店', la, kiosk);
  const tea = store('850004', '河滨店', la, emenu);
  const coast = store('850005', '海港店', sd, both);
  const market = store('850006', '社区店', sd, kiosk);
  const food = store('850007', '乐园店', la, both);
  const station = store('850008', '车站店', la, kiosk);
  const pier = store('850009', '码头店', sd, emenu);
  const downtown = store('850010', '老街店', bay, both);
  const shanlan = makeBrand('shanlan', '山岚茶事', '山岚餐饮集团', [oak, hill, grove, tea]);
  const coastal = makeBrand('coastal', '海岸轻食', '海岸餐饮', [coast, market, pier]);
  const harvest = makeBrand('harvest', '丰禾面馆', '丰禾餐饮', [food, station]);
  const north = makeBrand('north', '北巷咖啡', '北巷咖啡', [downtown]);

  const aiId = 'd1749036-ae80-4aba-a918-14b34f491122';
  shanlan.aiTemplateIds = new Set([aiId]);
  grantSuite(shanlan, 'kiosk', now);
  addPlan(shanlan, 'kiosk', '山岚 · 品牌日常', [oak, hill], now, scheme => useSuite(scheme, SIGNATURE));
  addPlan(shanlan, 'kiosk', '桂花季 · 迎宾首页', [oak], now, scheme => {
    useGeneratedTemplate(scheme, aiId, '桂花季首页');
  }, { from: -2, to: 5, pages: ['home'] });
  addPlan(shanlan, 'emenu', '山岚 · 四季菜单', [oak, hill, tea], now, scheme => useSuite(scheme, 'brand-display'));

  grantSuite(coastal, 'emenu', now);
  addPlan(coastal, 'kiosk', '海岸 · 日常点餐', [coast, market], now, scheme => {
    useSuite(scheme, GALLERY);
    useSinglePage(scheme, 'review', 'express');
  });
  addPlan(coastal, 'emenu', '海岸 · 门店菜单', [coast, pier], now, scheme => {
    useGeneratedTemplate(scheme, 'f89ec243-008f-4c84-be58-16e1e32c421e', '蔚蓝迎宾');
    useSinglePage(scheme, 'menu', 'atelier');
  });

  grantSuite(harvest, 'kiosk', now);
  addPlan(harvest, 'kiosk', '丰禾 · 快速点餐', [food], now, scheme => useSuite(scheme, 'quick-order'));
  addPlan(harvest, 'kiosk', '丰禾 · 菜单上新', [food], now, scheme => useSuite(scheme, GALLERY),
    { from: -1, to: 7, pages: ['menu'] });
  addPlan(harvest, 'kiosk', '丰禾 · 周末推荐', [station], now,
    scheme => useSinglePage(scheme, 'home', 'soft'), { from: 2, to: 4, pages: ['home'] });
  addPlan(harvest, 'emenu', '丰禾 · 门店首页', [food], now, scheme => {
    scheme.styles.home = { mode: 'custom', theme: 'jade' };
  });

  return [shanlan, coastal, harvest, north];
}
