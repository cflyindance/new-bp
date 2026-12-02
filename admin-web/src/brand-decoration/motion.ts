import { pageElements } from './page-content';
import type { Channel } from './domain';

export const MOTION_PAGES = ['home', 'orderType', 'menu', 'detail'] as const;
export const MOTION_PRESETS = { system: '系统默认', gentle: '轻柔', crisp: '利落' } as const;
export const MOTION_EFFECTS = { none: '无动画', fade: '淡入淡出', rise: '轻移显现', slide: '横向滑入' } as const;
export const MOTION_FEEDBACK = { none: '无动画', press: '按压反馈' } as const;
export const MOTION_SPEEDS = { fast: '快', normal: '标准', slow: '慢' } as const;
export const MOTION_ORDER = { together: '同时入场', stagger: '依次入场' } as const;

type Effect = keyof typeof MOTION_EFFECTS;
type Feedback = keyof typeof MOTION_FEEDBACK;
type Preset = keyof typeof MOTION_PRESETS;
type Speed = keyof typeof MOTION_SPEEDS;
type Order = keyof typeof MOTION_ORDER;

export interface PageMotion {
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
    pages?: Record<string, PageMotion>;
}

export const isMotionPage = (page: string) => MOTION_PAGES.some(id => id === page);
export function motionTargets(channel: Channel, page: string, custom: boolean) {
    const items = pageElements(channel, page).flatMap(field => {
        const selector = custom ? field.custom : field.native;
        return selector && field.kind !== 'hidden'
            ? [{ id: field.id, label: field.label, selector, original: custom ? undefined : field.nativeOriginal }]
            : [];
    });
    if (page === 'menu') {
        items.unshift({ id: 'motionProducts', label: '商品卡片组', selector: channel === 'emenu' ? '.em .food' :
            custom ? '.pt-product' : '.itemCard___w7w8x', original: undefined });
    }
    return items;
}

const profiles: Record<Preset, Required<Omit<PageMotion, 'elements'>>> = {
    system: { enter: 'none', back: 'none', open: 'none', close: 'none', feedback: 'none', speed: 'normal', order: 'together' },
    gentle: { enter: 'fade', back: 'none', open: 'rise', close: 'fade', feedback: 'press', speed: 'normal', order: 'stagger' },
    crisp: { enter: 'fade', back: 'none', open: 'slide', close: 'fade', feedback: 'press', speed: 'fast', order: 'together' }
};

export function resolvePageMotion(motion: SchemeMotion | undefined, page: string): Required<Omit<PageMotion, 'elements'>> & { elements: Record<string, Effect | undefined> } {
    const preset = motion?.preset ?? 'system';
    const current = motion?.pages?.[page];
    return {
        ...profiles[isMotionPage(page) ? preset : 'system'],
        ...current,
        elements: {
            ...(page === 'menu' && preset !== 'system' ? { motionProducts: 'fade' as const } : {}),
            ...current?.elements
        }
    };
}

const object = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value);
function optionalChoice(choices: object, value: unknown) {
    return value === undefined || (typeof value === 'string' && Object.hasOwn(choices, value));
}

export function validateMotion(channel: Channel, motion: unknown) {
    if (!object(motion) || !optionalChoice(MOTION_PRESETS, motion.preset)) return false;
    if (motion.pages === undefined) return true;
    if (!object(motion.pages)) return false;
    return Object.entries(motion.pages).every(([page, settings]) => {
        if (!isMotionPage(page) || (page === 'orderType' && channel !== 'kiosk') || !object(settings)) return false;
        if (!optionalChoice(MOTION_EFFECTS, settings.enter) || !optionalChoice(MOTION_EFFECTS, settings.back) ||
            !optionalChoice(MOTION_EFFECTS, settings.open) || !optionalChoice(MOTION_EFFECTS, settings.close) ||
            !optionalChoice(MOTION_FEEDBACK, settings.feedback) || !optionalChoice(MOTION_SPEEDS, settings.speed) ||
            !optionalChoice(MOTION_ORDER, settings.order)) return false;
        if (settings.elements === undefined) return true;
        if (!object(settings.elements)) return false;
        const available = new Set([true, false].flatMap(custom => motionTargets(channel, page, custom).map(item => item.id)));
        return Object.entries(settings.elements).every(([id, effect]) =>
            available.has(id) && typeof effect === 'string' && Object.hasOwn(MOTION_EFFECTS, effect));
    });
}
