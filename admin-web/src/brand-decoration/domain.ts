import type { KioskSuitePackage } from './kiosk-suite-package';
import { suiteExpiresAt, suitePriceKey, suitePrices, type SuitePrice } from './suite-pricing';
import { readSuites } from './suite-registry';
import { INDUSTRY_DESIGNS, SUITE_INDUSTRIES, type SuiteIndustry } from './industry-suites';
import { templateMatches, templateTarget, validHomeLayout, validHomeTemplate, type HomeLayout, type HomeTemplate } from './reference-template';
import { validatePageContent, type PageContent } from './page-content';
import { DEFAULT_PALETTE_ID, PALETTES, describePalette, resolveIndustryTemplatePalette, type PaletteId } from './palette';
import type { PlanRules } from './plans';
import type { DecorationSchedule } from './schedule';
import { MOTION_ACTIONS, MOTION_PRESETS, motionEffectLabel, type MotionAction, validateMotion, type SchemeMotion } from './motion';

export type Channel = 'kiosk' | 'emenu';
export type Theme = 'jade' | 'noir' | 'terra';
export const THEMES: Record<Theme, {
    name: string;
    color: string;
    note: string;
}> = {
    jade: { name: '松石雅宴', color: '#254e40', note: '温润留白，适合中餐与轻食' },
    noir: { name: '曜石金序', color: '#dbc18d', note: '深色与黄铜，适合精品餐饮' },
    terra: { name: '赤陶食集', color: '#ad432e', note: '暖色与自然质感，适合咖啡烘焙' },
};
export const PAGE_TEMPLATES: Record<Theme, { name: string; note: string }> = {
    jade: { name: '留白图文', note: '主图与内容分区，留出阅读空间' },
    noir: { name: '紧凑列表', note: '收紧间距，突出信息与操作顺序' },
    terra: { name: '大图卡片', note: '突出图片和卡片层次' },
};
export const BASE_LAYOUT_PRESETS = {
    soft: { name: '清爽圆角', note: 'iOS 灵感 · 圆角分组与集中操作', theme: 'jade', menuTheme: 'terra' },
    editorial: { name: '编辑画报', note: '非对称构图与留白分栏', theme: 'jade', menuTheme: 'noir' },
    gallery: { name: '沉浸大图', note: '主视觉先行，内容按卡片展开', theme: 'terra', menuTheme: 'jade' },
    express: { name: '快捷网格', note: '紧凑网格与高辨识度操作', theme: 'noir', menuTheme: 'terra' },
    atelier: { name: '精品雅序', note: '衬线标题、细边框与有序分区', theme: 'noir', menuTheme: 'jade' },
} as const satisfies Record<string, { name: string; note: string; theme: Theme; menuTheme: Theme }>;
const INDUSTRY_LAYOUT_PRESETS = {
    marquee: { name: '招牌全景', note: '通栏大图 · 招牌优先', theme: 'terra', menuTheme: 'terra' },
    counter: { name: '双栏柜台', note: '图文分区 · 侧边分类', theme: 'jade', menuTheme: 'jade' },
    cards: { name: '精选橱窗', note: '独立卡片 · 首件大图', theme: 'terra', menuTheme: 'jade' },
    board: { name: '菜单灯箱', note: '高密度网格 · 分类置顶', theme: 'noir', menuTheme: 'terra' },
    journal: { name: '风味刊物', note: '错位排版 · 编辑式长列表', theme: 'jade', menuTheme: 'noir' },
    expressline: { name: '一键快点', note: '操作提前 · 紧凑单列', theme: 'noir', menuTheme: 'noir' },
    plate: { name: '居中展台', note: '居中焦点 · 圆角分组', theme: 'jade', menuTheme: 'terra' },
    sectioned: { name: '分区上桌', note: '大类分区 · 摘要前置', theme: 'terra', menuTheme: 'noir' },
    ledger: { name: '手册索引', note: '右侧目录 · 细线清单', theme: 'noir', menuTheme: 'jade' },
    framed: { name: '私享画框', note: '细框主图 · 独立结账面板', theme: 'jade', menuTheme: 'jade' },
} as const satisfies Record<string, { name: string; note: string; theme: Theme; menuTheme: Theme }>;

const SINGLE_PAGE_PRESETS = {
    stacked: { name: '叠层窗格', note: '图文叠层 · 独立操作带', theme: 'terra', menuTheme: 'noir' },
    spotlight: { name: '焦点橱台', note: '纵向焦点 · 反向分栏', theme: 'noir', menuTheme: 'jade' },
} as const satisfies Record<string, { name: string; note: string; theme: Theme; menuTheme: Theme }>;

const INDUSTRY_PAGE_PRESETS = { ...INDUSTRY_LAYOUT_PRESETS, ...SINGLE_PAGE_PRESETS };
export const LAYOUT_PRESETS = { ...BASE_LAYOUT_PRESETS, ...INDUSTRY_PAGE_PRESETS };

const INDUSTRY_PALETTE_SEEDS = {
    marquee: '#af442c', counter: '#485c71', cards: '#b47533', board: '#314a9b',
    journal: '#69452d', expressline: '#b93f50', plate: '#367557', sectioned: '#806541',
    ledger: '#4a515c', framed: '#553b67', stacked: '#986341', spotlight: '#246b75',
} as const satisfies Record<keyof typeof INDUSTRY_PAGE_PRESETS, string>;

export function pageTemplatePresets(industry?: SuiteIndustry): LayoutPreset[] {
    return Object.keys(industry ? INDUSTRY_PAGE_PRESETS : BASE_LAYOUT_PRESETS) as LayoutPreset[];
}

export function recommendedTemplatePalette(industry?: SuiteIndustry, preset?: LayoutPreset) {
    if (!industry || !preset || !Object.hasOwn(INDUSTRY_PALETTE_SEEDS, preset)) return undefined;
    return resolveIndustryTemplatePalette(INDUSTRY_DESIGNS[industry].accent,
        INDUSTRY_PALETTE_SEEDS[preset as keyof typeof INDUSTRY_PALETTE_SEEDS]);
}

export function pageTemplatePalette(style: Style) {
    if (style.mode !== 'custom' || style.templateColors !== 'template') return undefined;
    return recommendedTemplatePalette(style.industry, style.preset);
}

export type LayoutPreset = keyof typeof LAYOUT_PRESETS;
export type TemplateColors = 'template' | 'scheme';

export function presetTheme(preset: LayoutPreset, page: string): Theme {
    const layout = LAYOUT_PRESETS[preset];
    return page === 'menu' ? layout.menuTheme : layout.theme;
}

export function layoutName(style: Pick<Style, 'preset' | 'theme' | 'industry'>): string {
    const name = style.preset ? LAYOUT_PRESETS[style.preset].name : PAGE_TEMPLATES[style.theme].name;
    const industry = SUITE_INDUSTRIES.find(item => item.id === style.industry);
    return industry ? industry.label + ' · ' + name : name;
}

export const KIOSK_PAGES = [
    ['screensaver', '屏保／待机页'], ['home', '首页'], ['orderType', '用餐方式页'], ['menu', '菜单页'], ['detail', '商品详情'], ['combo', '套餐选择'], ['review', '购物车／订单确认'], ['payment', '支付方式页'], ['finish', '完成页'], ['waitList', '等位登记'], ['tableService', '取餐／送餐方式'], ['phoneInput', '手机号输入'], ['reward', '会员奖励'], ['enterName', '姓名输入'], ['partySizeSelection', '用餐人数'], ['togoOption', '打包选项'], ['chooseTable', '选择桌台'], ['tippingPanel', '小费选择'], ['cardPayment', '刷卡支付过程'], ['afterCreditCardPay', '付款后小费与签名'], ['signature', '独立签名'], ['login', '会员登录'], ['paymentMember', '支付后会员'], ['connectionError', '连接异常'],
] as const;
export const EMENU_PAGES = [['home', '首页'], ['menu', '菜单页'], ['detail', '商品详情'], ['review', '购物车'], ['payment', '支付方式页'], ['finish', '完成页'], ['login', '会员登录']] as const;
export const pages = (channel: Channel): ReadonlyArray<readonly [
    string,
    string
]> => channel === 'kiosk' ? KIOSK_PAGES : EMENU_PAGES;
export interface Style {
    mode: 'default' | 'custom';
    theme: Theme;
    preset?: LayoutPreset;
    industry?: SuiteIndustry;
    templateColors?: TemplateColors;
    fromSuite?: true;
    referenceTemplate?: HomeTemplate;
    referenceLayout?: HomeLayout;
}
export interface KioskSuiteHome {
    portrait?: string;
    landscape?: string;
    logo?: string;
    actionColor?: string;
}

export interface PageSuite {
    id: string;
    name: string;
    version: number;
    preset?: LayoutPreset;
    industry?: SuiteIndustry;
    layouts: Record<string, Theme>;
    kioskHome?: KioskSuiteHome;
    kioskPackage?: KioskSuitePackage;
}

export type SuitePageStyleImages = Record<string, Partial<Record<'portrait' | 'landscape', string>>>;

export interface CatalogPageSuite extends PageSuite {
    pageStyleImages?: SuitePageStyleImages;
    layoutOverrides?: string[];
    source?: 'merchant';
    cover?: string;
    priceUsdCents?: number;
    pricing?: SuitePrice[];
}

export interface SuitePurchase {
    channel: Channel;
    suiteId: string;
    purchasedAt: string;
    priceUsdCents: number;
    versionSnapshot?: CatalogPageSuite;
    purchaseId?: string;
    priceSnapshot?: SuitePrice;
    expiresAt?: string;
}

export function pageSuites(channel: Channel, industry?: SuiteIndustry): CatalogPageSuite[] {
    const make = (id: string, preset: LayoutPreset): PageSuite => ({
        id, name: LAYOUT_PRESETS[preset].name, version: 2, preset,
        layouts: Object.fromEntries(pages(channel).map(([page]) =>
            [page, presetTheme(preset, page)])),
    });
    if (industry) {
        const label = SUITE_INDUSTRIES.find(item => item.id === industry)!.label;
        return (Object.keys(INDUSTRY_LAYOUT_PRESETS) as LayoutPreset[]).map(preset => ({
            ...make(industry + '-' + preset, preset),
            industry,
            name: label + ' · ' + LAYOUT_PRESETS[preset].name,
        }));
    }
    return [
        make('soft-ios', 'soft'),
        make('brand-display', 'editorial'),
        make('simple-order', 'gallery'),
        make('quick-order', 'express'),
        { ...make('signature-collection', 'atelier'), priceUsdCents: 9900 },
    ];
}

export function availablePageSuites(data: DecorationData, channel: Channel, industry?: SuiteIndustry, brand?: string): CatalogPageSuite[] {
    const managed = readSuites().filter(item => item.channel === channel);
    const standard = pageSuites(channel, industry).filter(item => !managed.some(row => row.id === item.id));
    return [...standard, ...managed.flatMap(row => {
        const owned = activeSuitePurchase(data, channel, row.id);
        const version = owned?.versionSnapshot ?? row.active;
        return version && version.industry === industry && (!row.offline || owned) ? [version] : [];
    }), ...(brand ? readSuites(brand).flatMap(row =>
        row.channel === channel && !row.offline && row.active && row.active.industry === industry
            ? [{ ...row.active, source: 'merchant' as const, priceUsdCents: undefined, pricing: undefined }] : []) : [])];
}

function activeSuitePurchase(data: DecorationData, channel: Channel, suiteId: string, at = Date.now()) {
    return data.suitePurchases?.slice().reverse().find(item => item.channel === channel && item.suiteId === suiteId &&
        (!item.expiresAt || (Date.parse(item.purchasedAt) <= at && at < Date.parse(item.expiresAt))));
}

export function hasSuitePurchase(data: DecorationData, channel: Channel, suiteId: string): boolean {
    return !!activeSuitePurchase(data, channel, suiteId);
}

export function suiteAccessExpired(data: DecorationData, scheme: Scheme, at: number) {
    const expired = (id: string) => !!data.suitePurchases?.some(item => item.channel === scheme.channel && item.suiteId === id &&
        item.expiresAt && Date.parse(item.expiresAt) <= at) && !activeSuitePurchase(data, scheme.channel, id, at);
    if (scheme.pageSuite && expired(scheme.pageSuite.id)) return true;
    return Object.values(scheme.styles).some(style => {
        if (style.mode !== 'custom' || style.fromSuite) return false;
        const suite = paidSuiteForPreset(scheme.channel, style.preset);
        return !!suite && expired(suite.id);
    });
}

export function purchasePageSuite(data: DecorationData, channel: Channel, suiteId: string, quoted?: SuitePrice, at = Date.now()) {
    const managed = readSuites().find(row => row.channel === channel && row.id === suiteId);
    const suite = managed ? (managed.offline ? undefined : managed.active) : pageSuites(channel).find(item => item.id === suiteId);
    if (!suite?.priceUsdCents) throw Error('该套件无需购买或已停售');
    if (activeSuitePurchase(data, channel, suiteId, at)) return;
    const options = suitePrices(suite).filter(price => price.enabled && price.type !== 'free');
    const price = quoted ? options.find(item => suitePriceKey(item) === suitePriceKey(quoted) && item.cents === quoted.cents) : options[0];
    if (!price) throw Error('定价已更新，请重新打开购买窗口');
    (data.suitePurchases ??= []).push({
        purchaseId: crypto.randomUUID(), channel, suiteId, purchasedAt: new Date(at).toISOString(),
        priceUsdCents: price.cents, priceSnapshot: copy(price), expiresAt: suiteExpiresAt(price, at),
        versionSnapshot: copy({ ...suite, cover: undefined }),
    });
}

export function requirePageSuitePurchase(data: DecorationData, channel: Channel, suite?: PageSuite) {
    const managed = suite && readSuites().find(row => row.channel === channel && row.id === suite.id);
    const catalogItem = managed ? managed.active : suite && pageSuites(channel).find(item => item.id === suite.id);
    if (catalogItem?.priceUsdCents && !hasSuitePurchase(data, channel, catalogItem.id))
        throw Error('请先购买「' + catalogItem.name + '」套件');
}

export function paidSuiteForPreset(channel: Channel, preset?: LayoutPreset) {
    const base = preset && pageSuites(channel).find(item => item.priceUsdCents && item.preset === preset);
    if (!base) return undefined;
    const managed = readSuites().find(item => item.channel === channel && item.id === base.id);
    const current = managed?.active ?? base;
    return current.priceUsdCents ? current : undefined;
}

export function requireSchemeSuitePurchase(data: DecorationData, scheme: Scheme) {
    requirePageSuitePurchase(data, scheme.channel, scheme.pageSuite);
    for (const style of Object.values(scheme.styles)) {
        if (style.mode === 'custom' && !style.fromSuite)
            requirePageSuitePurchase(data, scheme.channel, paidSuiteForPreset(scheme.channel, style.preset));
    }
}

export function suitePageStyle(s: Scheme, page: string): Style {
    return s.pageSuite
        ? { mode: 'custom', theme: s.pageSuite.layouts[page], preset: s.pageSuite.preset, ...(s.pageSuite.industry ? { industry: s.pageSuite.industry } : {}), fromSuite: true }
        : { mode: 'default', theme: 'jade' };
}

export function applyPageSuite(s: Scheme, suite: PageSuite | undefined, resetOverrides: boolean) {
    const previous = s.pageSuite;
    if (suite) s.pageSuite = copy({ id: suite.id, name: suite.name, version: suite.version, preset: suite.preset, industry: suite.industry, layouts: suite.layouts, ...(s.channel === 'kiosk' && suite.kioskHome ? { kioskHome: suite.kioskHome } : {}),
        ...(s.channel === 'kiosk' && suite.kioskPackage ? { kioskPackage: suite.kioskPackage } : {}) });
    else delete s.pageSuite;

    for (const [page] of pages(s.channel)) {
        if (!previous || resetOverrides || s.styles[page].fromSuite || s.styles[page].mode === 'default')
            s.styles[page] = suitePageStyle(s, page);
    }
}

export const SHARED_HEADER_STYLES = { layout: '系统布局', custom: '自定义布局' } as const;
export type SharedHeaderStyle = keyof typeof SHARED_HEADER_STYLES;
export function sharedHeaderLayout(style: Scheme['sharedHeader']): SharedHeaderStyle {
    return style === 'brand' || style === 'custom' ? 'custom' : 'layout';
}

export interface Scheme {
    motion?: SchemeMotion;
    sharedHeader?: SharedHeaderStyle | 'light' | 'brand';
    sharedHeaderAppearance?: { background?: string; divider?: true };
    pageContent?: PageContent;
    pageSuite?: PageSuite;
    paletteId?: PaletteId;
    draftStep?: 'rules' | 'editor' | 'stores' | 'period' | 'review';
    rules?: PlanRules;
    id: string;
    name: string;
    channel: Channel;
    brandName: string;
    primary: string;
    updatedAt: string;
    styles: Record<string, Style>;
}
export interface Release {
    offShelf?: true;
    storeScopeOnly?: true;
    rules?: PlanRules;
    id: string;
    version: number;
    createdAt: string;
    actor: string;
    scopeName: string;
    snapshot: Scheme;
}
export interface DecorationData {
    homeTemplates?: HomeTemplate[];
    suitePurchases?: SuitePurchase[];
    schedule?: DecorationSchedule;
    schema: 1;
    revision: number;
    schemes: Scheme[];
    releases: Release[];
}
export const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
export function newScheme(channel: Channel, name: string, brandName: string): Scheme {
    return { id: crypto.randomUUID(), name, channel, brandName: brandName.slice(0, 20), primary: PALETTES[DEFAULT_PALETTE_ID].primary, paletteId: DEFAULT_PALETTE_ID, updatedAt: new Date().toISOString(), styles: Object.fromEntries(pages(channel).map(([id]) => [id, { mode: 'default', theme: 'jade' }])) };
}
function validPresetIndustry(preset?: LayoutPreset, industry?: SuiteIndustry, forSuite = false) {
    if (industry !== undefined) return Object.hasOwn(INDUSTRY_DESIGNS, industry) && !!preset && Object.hasOwn(forSuite ? INDUSTRY_LAYOUT_PRESETS : INDUSTRY_PAGE_PRESETS, preset);
    return preset === undefined || Object.hasOwn(BASE_LAYOUT_PRESETS, preset);
}

export function validateScheme(s: Scheme): void {
    if (!s || !['kiosk', 'emenu'].includes(s.channel) || typeof s.id !== 'string' || !s.id || typeof s.name !== 'string' || !s.name.trim() || s.name.length > 40 || typeof s.brandName !== 'string' || !s.brandName.trim() || s.brandName.length > 20 || !/^#[\da-f]{6}$/i.test(s.primary))
        throw Error('方案名称需为 1–40 字，品牌名称需为 1–20 字，主色需为有效颜色');
    // Older drafts and release snapshots stored the former system preset alongside its ID.
    const legacySystemPrimary = s.paletteId === DEFAULT_PALETTE_ID && s.primary === '#0958d9';
    if (!legacySystemPrimary && s.paletteId !== undefined && s.paletteId !== 'custom' &&
        (!Object.hasOwn(PALETTES, s.paletteId) || s.primary !== PALETTES[s.paletteId].primary))
        throw Error('方案主题色无效');
    if (s.sharedHeader !== undefined && !['layout', 'custom', 'light', 'brand'].includes(s.sharedHeader))
        throw Error('共用组件顶部样式无效');
    const appearance = s.sharedHeaderAppearance;
    if (appearance !== undefined && (!appearance || typeof appearance !== 'object' || Array.isArray(appearance) ||
        (appearance.background !== undefined && (typeof appearance.background !== 'string' || !/^#[0-9a-f]{6}$/i.test(appearance.background))) ||
        (appearance.divider !== undefined && appearance.divider !== true)))
        throw Error('顶部导航属性无效');
    if (s.pageContent !== undefined && !validatePageContent(s.channel, s.pageContent))
        throw Error('页面内容配置无效');
    if (s.motion !== undefined && !validateMotion(s.channel, s.motion))
        throw Error('动效配置无效');
    if (!s.styles || Object.keys(s.styles).length !== pages(s.channel).length)
        throw Error('页面配置不完整');
    const suite = s.pageSuite;
    if (suite !== undefined && (!suite || typeof suite.id !== 'string' || typeof suite.name !== 'string' ||
        !validPresetIndustry(suite.preset, suite.industry, true) || !Number.isInteger(suite.version) || suite.version < 1 || !suite.layouts ||
        Object.keys(suite.layouts).length !== pages(s.channel).length ||
        (suite.kioskPackage !== undefined && (s.channel !== 'kiosk' || suite.kioskPackage?.schemaVersion !== 1))))
        throw Error('页面套件无效');
    for (const [id] of pages(s.channel)) {
        const style = s.styles[id];
        if (!style || !['default', 'custom'].includes(style.mode) || !Object.hasOwn(THEMES, style.theme))
            throw Error('页面样式无效');
        if (!validPresetIndustry(style.preset, style.industry) ||
            (suite && !Object.hasOwn(THEMES, suite.layouts[id])) ||
            (style.fromSuite !== undefined && (style.fromSuite !== true || !suite ||
                style.mode !== 'custom' || style.theme !== suite.layouts[id] || style.preset !== suite.preset || style.industry !== suite.industry || style.referenceTemplate || style.referenceLayout)))
            throw Error('页面套件布局无效');
        if (style.templateColors !== undefined && (!style.industry || style.fromSuite || style.referenceLayout ||
            style.referenceTemplate || !['template', 'scheme'].includes(style.templateColors)))
            throw Error('单页模板配色无效');
        if (style.referenceTemplate !== undefined &&
            (!validHomeTemplate(style.referenceTemplate) || !templateMatches(style.referenceTemplate, s.channel, id)))
            throw Error('参考图模板无效');
        if (style.referenceLayout !== undefined &&
            (s.channel !== 'kiosk' || id !== 'home' || style.referenceTemplate !== undefined || !validHomeLayout(style.referenceLayout)))
            throw Error('参考图布局无效');
    }
}
export function validateData(data: DecorationData): void {
    if (!data || data.schema !== 1 || !Number.isInteger(data.revision) || !Array.isArray(data.schemes) || !Array.isArray(data.releases))
        throw Error('装修数据无法读取，请保留当前数据并联系管理员');
    if (data.suitePurchases !== undefined) {
        if (!Array.isArray(data.suitePurchases) || !data.suitePurchases.every(item => item &&
            ['kiosk', 'emenu'].includes(item.channel) && typeof item.suiteId === 'string' && !!item.suiteId &&
            Number.isFinite(Date.parse(item.purchasedAt)) && Number.isInteger(item.priceUsdCents) && item.priceUsdCents > 0 &&
            (item.expiresAt === undefined || Date.parse(item.expiresAt) > Date.parse(item.purchasedAt))))
            throw Error('套件购买记录无效');
        const keys = data.suitePurchases.map(item => item.purchaseId ?? item.channel + ':' + item.suiteId);
        if (new Set(keys).size !== keys.length) throw Error('套件购买记录重复');
    }
    if (data.homeTemplates !== undefined) {
        if (!Array.isArray(data.homeTemplates) || !data.homeTemplates.every(validHomeTemplate) ||
            new Set(data.homeTemplates.map(item => item.id)).size !== data.homeTemplates.length)
            throw Error('我的模板数据无效');
        const counts = new Map<string, number>();
        for (const template of data.homeTemplates) {
            const { channel, page } = templateTarget(template);
            const key = channel + ':' + page;
            const count = (counts.get(key) ?? 0) + 1;
            if (!pages(channel).some(([id]) => id === page) || count > 50)
                throw Error('我的模板数据无效');
            counts.set(key, count);
        }
    }
    const ids = new Set<string>();
    for (const scheme of data.schemes) {
        validateScheme(scheme);
        if (ids.has(scheme.id))
            throw Error('方案编号重复');
        ids.add(scheme.id);
    }
    for (const release of data.releases) {
        if (!release || !Number.isInteger(release.version) || release.version < 1 || typeof release.id !== 'string' || typeof release.actor !== 'string' || typeof release.scopeName !== 'string' || typeof release.createdAt !== 'string' || !Number.isFinite(Date.parse(release.createdAt)))
            throw Error('版本记录无效');
        validateScheme(release.snapshot);
    }
}
export function changes(before: Scheme | undefined, after: Scheme): Array<{
    label: string;
    before: string;
    after: string;
}> {
    const output: Array<{
        label: string;
        before: string;
        after: string;
    }> = [];
    for (const [key, label] of [['name', '方案名称'], ['brandName', '品牌名称']] as const) {
        if (before?.[key] !== after[key])
            output.push({ label, before: before?.[key] ?? '未发布', after: after[key] });
    }
    if (before?.pageSuite?.id !== after.pageSuite?.id || before?.pageSuite?.version !== after.pageSuite?.version)
        output.push({ label: '页面套件', before: before?.pageSuite?.name ?? '系统布局', after: after.pageSuite?.name ?? '系统布局' });
    const header = SHARED_HEADER_STYLES[sharedHeaderLayout(after.sharedHeader)];
    const previousHeader = before ? SHARED_HEADER_STYLES[sharedHeaderLayout(before.sharedHeader)] : '未发布';
    if (header !== previousHeader) output.push({ label: '页面顶部', before: previousHeader, after: header });
    const previousAppearance = before?.sharedHeaderAppearance;
    const appearance = after.sharedHeaderAppearance;
    if (appearance?.background !== previousAppearance?.background)
        output.push({ label: '顶栏背景色', before: previousAppearance?.background ?? '跟随方案主题', after: appearance?.background ?? '跟随方案主题' });
    if (appearance?.divider !== previousAppearance?.divider)
        output.push({ label: '顶栏分隔线', before: previousAppearance?.divider ? '显示' : '隐藏', after: appearance?.divider ? '显示' : '隐藏' });
    const palette = describePalette(after.paletteId, after.primary);
    const previousPalette = before ? describePalette(before.paletteId, before.primary) : '未发布';
    if (palette !== previousPalette) output.push({ label: '方案主题色', before: previousPalette, after: palette });
    const previousMotion = before?.motion?.preset ?? 'system';
    const nextMotion = after.motion?.preset ?? 'system';
    if (previousMotion !== nextMotion) output.push({ label: '方案动效', before: MOTION_PRESETS[previousMotion], after: MOTION_PRESETS[nextMotion] });
    for (const action of Object.keys(MOTION_ACTIONS) as MotionAction[]) {
        const previous = before?.motion?.scenes?.[action];
        const current = after.motion?.scenes?.[action];
        const label = '场景动效 · ' + MOTION_ACTIONS[action].label;
        if (previous !== current) output.push({ label,
            before: previous ? motionEffectLabel(action, previous) : '跟随预设',
            after: current ? motionEffectLabel(action, current) : '跟随预设' });
        const beforeMs = before?.motion?.durationMs?.[action];
        const afterMs = after.motion?.durationMs?.[action];
        if (beforeMs !== afterMs) output.push({ label: label + '时长',
            before: beforeMs === undefined ? '默认时长' : beforeMs + ' ms',
            after: afterMs === undefined ? '默认时长' : afterMs + ' ms' });
    }
    const text = (s: Style | undefined) => s ? (s.mode === 'default' ? '项目默认' : (s.referenceTemplate?.name ?? (s.referenceLayout ? '参考图布局' : layoutName(s)))) : '未发布';
    for (const [id, label] of pages(after.channel)) {
        const prev = before?.styles[id], next = after.styles[id];
        const was = before?.motion?.pages?.[id];
        const now = after.motion?.pages?.[id];
        if (JSON.stringify(was) !== JSON.stringify(now))
            output.push({ label: label + ' · 动效', before: was ? '自定义动效' : '跟随方案', after: now ? '自定义动效' : '跟随方案' });
        const previousColor = prev && pageTemplatePalette(prev)?.primary;
        const currentColor = pageTemplatePalette(next)?.primary;
        if (previousColor !== currentColor)
            output.push({ label: label + ' · 配色', before: previousColor ?? '跟随方案主题', after: currentColor ?? '跟随方案主题' });
        const previousContent = before?.pageContent?.[id] ?? {};
        const content = after.pageContent?.[id] ?? {};
        const fields = new Set([...Object.keys(previousContent), ...Object.keys(content)]);
        if ([...fields].some(key => previousContent[key] !== content[key]))
            output.push({ label: label + ' · 页面内容', before: Object.keys(previousContent).length ? '已配置' : '默认内容', after: Object.keys(content).length ? '已配置' : '默认内容' });
        if (text(prev) !== text(next) || (prev?.mode === 'custom' && next.mode === 'custom' && JSON.stringify(prev.referenceLayout) !== JSON.stringify(next.referenceLayout)))
            output.push({ label, before: text(prev), after: text(next) });
    }
    return output;
}
export function publish(data: DecorationData, id: string, actor: string, scopeName: string): Release {
    const scheme = data.schemes.find(s => s.id === id);
    if (!scheme)
        throw Error('方案不存在');
    validateScheme(scheme);
    requireSchemeSuitePurchase(data, scheme);
    const previous = data.releases.find(r => r.snapshot.channel === scheme.channel);
    if (!changes(previous?.snapshot, scheme).length)
        throw Error('与当前演示版本一致，无需重复发布');
    const release = { id: crypto.randomUUID(), version: (previous?.version ?? 0) + 1, createdAt: new Date().toISOString(), actor, scopeName, snapshot: copy(scheme) };
    data.releases.unshift(release);
    return release;
}
