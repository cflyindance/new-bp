import { pageContentGroup, pageElements } from './page-content';
import type { Channel } from './domain';

const LEGACY_MOTION_PAGES = ['home', 'orderType', 'menu', 'detail'];
const CRITICAL_PAGES = new Set(['cardPayment', 'afterCreditCardPay', 'finish', 'connectionError']);

export const MOTION_PRESETS = { system: '系统默认', standard: '标准', gentle: '轻柔', crisp: '利落' } as const;
export const MOTION_EFFECTS = { none: '无动画', fade: '淡入淡出', rise: '轻移显现', slide: '横向滑入' } as const;
export const MOTION_FEEDBACK = { none: '无动画', press: '按压反馈' } as const;
export const MOTION_SPEEDS = { fast: '快', normal: '标准', slow: '慢' } as const;
export const MOTION_ORDER = { together: '同时入场', stagger: '依次入场' } as const;
export const MOTION_DURATION_LIMITS = { min: 50, max: 1000 } as const;
const MOTION_SPEED_MS = { fast: 130, normal: 185, slow: 245 } as const;

const pageEffects = { none: '无动画', fade: '淡入淡出', slide: '横向滑动' } as const;
const contentEffects = { none: '无动画', fade: '淡入', rise: '轻移显现' } as const;
const dialogEffects = { none: '无动画', fade: '淡入淡出', rise: '轻移显现' } as const;
const drawerEffects = { none: '无动画', fade: '淡入淡出', edge: '沿边缘滑动' } as const;
export const MOTION_ACTIONS = {
    enter: { label: '进入页面', effects: pageEffects },
    back: { label: '返回本页', effects: pageEffects },
    content: { label: '入场效果', effects: contentEffects },
    dialogOpen: { label: '打开弹框', effects: dialogEffects },
    dialogClose: { label: '关闭弹框', effects: dialogEffects },
    drawerOpen: { label: '打开抽屉', effects: drawerEffects },
    drawerClose: { label: '关闭抽屉', effects: drawerEffects },
    feedback: { label: '点击反馈', effects: MOTION_FEEDBACK },
} as const;
export const MOTION_SCENES = [
    { id: 'page', label: '页面切换', actions: ['enter', 'back'] },
    { id: 'content', label: '内容入场', actions: ['content'] },
    { id: 'dialog', label: '弹框开合', actions: ['dialogOpen', 'dialogClose'] },
    { id: 'drawer', label: '抽屉开合', actions: ['drawerOpen', 'drawerClose'] },
    { id: 'feedback', label: '操作反馈', actions: ['feedback'] },
] as const;
export type MotionScene = typeof MOTION_SCENES[number]['id'];
export type MotionAction = keyof typeof MOTION_ACTIONS;
export type MotionEvent = MotionAction | 'element';
type MotionDurations = Partial<Record<MotionAction, number>>;
type Effect = keyof typeof MOTION_EFFECTS;
type Feedback = keyof typeof MOTION_FEEDBACK;
type Preset = keyof typeof MOTION_PRESETS;
type Speed = keyof typeof MOTION_SPEEDS;
type Order = keyof typeof MOTION_ORDER;

export type SceneMotion = {
    [Key in MotionAction]?: keyof typeof MOTION_ACTIONS[Key]['effects'];
};

export interface PageMotion {
    scenes?: SceneMotion;
    // Previous drafts saved page and detail actions directly on the page.
    enter?: Effect;
    back?: Effect;
    open?: Effect;
    close?: Effect;
    feedback?: Feedback;
    speed?: Speed;
    order?: Order;
    elements?: Record<string, Effect>;
}

export interface SchemeMotion {
    preset?: Preset;
    scenes?: SceneMotion;
    durationMs?: MotionDurations;
    pages?: Record<string, PageMotion>;
}

type ResolvedMotion = Record<MotionAction, Effect | Feedback | 'edge'> & {
    speed: Speed;
    durationMs?: MotionDurations;
    order: Order;
    elements: Record<string, Effect | undefined>;
};

const staticMotion: ResolvedMotion = {
    enter: 'none', back: 'none', content: 'none', dialogOpen: 'none', dialogClose: 'none',
    drawerOpen: 'none', drawerClose: 'none', feedback: 'none', speed: 'normal', order: 'together', elements: {},
};
const standard: ResolvedMotion = {
    ...staticMotion, enter: 'fade', back: 'fade', content: 'fade', dialogOpen: 'fade', dialogClose: 'fade',
    drawerOpen: 'edge', drawerClose: 'edge', feedback: 'press',
};
const profiles: Record<Preset, ResolvedMotion> = {
    system: staticMotion,
    standard,
    gentle: { ...standard, content: 'rise', dialogOpen: 'rise', order: 'stagger' },
    crisp: { ...standard, content: 'fade', speed: 'fast' },
};

export function resolveSchemeMotion(motion?: SchemeMotion) {
    return { ...profiles[motion?.preset ?? 'system'], ...motion?.scenes, durationMs: motion?.durationMs };
}

export function motionDurationMs(settings: Pick<ResolvedMotion, 'speed' | 'durationMs'>, action: MotionAction) {
    const custom = settings.durationMs?.[action];
    if (custom !== undefined) return custom;
    if (action === 'feedback') return 115;
    const speed = MOTION_SPEED_MS[settings.speed];
    return action === 'dialogClose' || action === 'drawerClose' ? Math.round(speed * .75) : speed;
}

export function resolveMotionDurations(settings: ResolvedMotion): Record<MotionAction, number> {
    const actions = Object.keys(MOTION_ACTIONS) as MotionAction[];
    return Object.fromEntries(actions.map(action => [action, motionDurationMs(settings, action)])) as Record<MotionAction, number>;
}

export function validMotionDuration(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) &&
        value >= MOTION_DURATION_LIMITS.min && value <= MOTION_DURATION_LIMITS.max;
}

function usesMotionScenes(motion: SchemeMotion | undefined) {
    return motion?.scenes !== undefined || motion?.preset === 'standard';
}

export function resolvePageMotion(motion: SchemeMotion | undefined, page: string, surface?: 'dialog' | 'drawer'): ResolvedMotion {
    const preset = motion?.preset ?? 'system';
    const modern = usesMotionScenes(motion);
    const legacyPage = LEGACY_MOTION_PAGES.includes(page);
    const base = modern ? resolveSchemeMotion(motion) : { ...staticMotion };
    if (!modern && legacyPage && (preset === 'gentle' || preset === 'crisp')) {
        Object.assign(base, { enter: 'fade', dialogOpen: preset === 'gentle' ? 'rise' : 'slide',
            dialogClose: 'fade', feedback: 'press', speed: profiles[preset].speed, order: profiles[preset].order });
    }
    const current = motion?.pages?.[page];
    const legacyDetail = page === 'detail' ? { enter: current?.open, back: current?.close } : {};
    const resolved = {
        ...base,
        enter: legacyDetail.enter ?? current?.enter ?? base.enter,
        back: legacyDetail.back ?? current?.back ?? base.back,
        dialogOpen: current?.open ?? base.dialogOpen,
        dialogClose: current?.close ?? base.dialogClose,
        feedback: current?.feedback ?? base.feedback,
        speed: current?.speed ?? base.speed,
        durationMs: motion?.durationMs,
        order: current?.order ?? base.order,
        ...current?.scenes,
        elements: {
            ...(!modern && page === 'menu' && preset !== 'system' ? { motionProducts: 'fade' as const } : {}),
            ...current?.elements,
        },
    };
    if (!surface && page === 'detail' && !modern && !current?.open && !current?.scenes?.enter)
        resolved.enter = base.dialogOpen;
    return CRITICAL_PAGES.has(page)
        ? { ...resolved, enter: 'none', back: 'none', content: 'none', elements: {} }
        : resolved;
}

export function motionTargets(channel: Channel, page: string, custom: boolean) {
    const items = pageElements(channel, page).flatMap(field => {
        const selector = custom ? field.custom : field.native;
        const group = pageContentGroup(field, !custom);
        return selector && field.kind !== 'hidden' && field.attribute !== 'placeholder'
            ? [{ id: field.id, label: !custom && field.nativeLabel ? field.nativeLabel : field.label,
                selector, original: custom ? undefined : field.nativeOriginal, entry: group === 'copy' || group === 'image' }]
            : [];
    });
    if (page === 'menu') {
        items.unshift({ id: 'motionProducts', label: '商品卡片组', selector: channel === 'emenu' ? '.em .food' :
            custom ? '.pt-product' : '.itemCard___w7w8x', original: undefined, entry: true });
    }
    return items;
}

export function pageMotionSurface(channel: Channel, page: string, custom: boolean): 'dialog' | undefined {
    return channel === 'kiosk' && (['detail', 'combo'].includes(page) || (custom && page === 'login')) ? 'dialog' : undefined;
}

export function pageMotionScenes(channel: Channel, page: string, custom: boolean): MotionScene[] {
    if (CRITICAL_PAGES.has(page)) return page === 'cardPayment' ? [] : ['feedback'];
    const surface = pageMotionSurface(channel, page, custom);
    const scenes: MotionScene[] = surface ? [surface] : ['page'];
    if (motionTargets(channel, page, custom).length) scenes.push('content');
    if (channel === 'kiosk' && !custom && page === 'review') scenes.push('dialog', 'drawer');
    if (page !== 'screensaver') scenes.push('feedback');
    return scenes;
}

export function motionEffectLabel(action: MotionAction, effect: string) {
    const effects: Record<string, string> = MOTION_ACTIONS[action].effects;
    return effects[effect] ?? MOTION_EFFECTS[effect as Effect] ?? '无动画';
}

const object = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value);
function optionalChoice(choices: object, value: unknown) {
    return value === undefined || (typeof value === 'string' && Object.hasOwn(choices, value));
}

export function isMotionAction(key: unknown): key is MotionAction {
    return typeof key === 'string' && Object.hasOwn(MOTION_ACTIONS, key);
}

function validScenes(scenes: unknown) {
    return scenes === undefined || (object(scenes) && Object.entries(scenes).every(([key, value]) =>
        isMotionAction(key) && typeof value === 'string' && Object.hasOwn(MOTION_ACTIONS[key].effects, value)));
}

export function validateMotion(channel: Channel, motion: unknown) {
    if (!object(motion) || !optionalChoice(MOTION_PRESETS, motion.preset) || !validScenes(motion.scenes)) return false;
    if (motion.durationMs !== undefined && (!object(motion.durationMs) ||
        !Object.entries(motion.durationMs).every(([action, value]) => isMotionAction(action) && validMotionDuration(value)))) return false;
    if (motion.pages === undefined) return true;
    if (!object(motion.pages)) return false;
    return Object.entries(motion.pages).every(([page, settings]) => {
        const fields = pageElements(channel, page);
        if (!fields.length || !object(settings) || !validScenes(settings.scenes)) return false;
        if (!optionalChoice(MOTION_EFFECTS, settings.enter) || !optionalChoice(MOTION_EFFECTS, settings.back) ||
            !optionalChoice(MOTION_EFFECTS, settings.open) || !optionalChoice(MOTION_EFFECTS, settings.close) ||
            !optionalChoice(MOTION_FEEDBACK, settings.feedback) || !optionalChoice(MOTION_SPEEDS, settings.speed) ||
            !optionalChoice(MOTION_ORDER, settings.order)) return false;
        if (settings.elements === undefined) return true;
        if (!object(settings.elements)) return false;
        // Legacy drafts can include an input placeholder that no longer enters as a separate text element.
        const available = new Set(fields.filter(field => field.kind !== 'hidden' && (field.custom || field.native)).map(field => field.id));
        if (page === 'menu') available.add('motionProducts');
        return Object.entries(settings.elements).every(([id, effect]) =>
            available.has(id) && typeof effect === 'string' && Object.hasOwn(MOTION_EFFECTS, effect));
    });
}
