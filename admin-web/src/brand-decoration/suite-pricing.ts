export const PRICE_TYPES = { free: '免费', buyout: '买断', month: '订阅 · 月付', quarter: '订阅 · 季付', term: '固定有效期' } as const;
export type PriceType = keyof typeof PRICE_TYPES;
export interface SuitePrice {
    type: PriceType;
    cents: number;
    enabled: boolean;
    days?: number;
}

export function suitePrices(suite: { priceUsdCents?: number; pricing?: SuitePrice[] }): SuitePrice[] {
    return suite.pricing ?? (suite.priceUsdCents
        ? [{ type: 'buyout', enabled: true, cents: suite.priceUsdCents }]
        : [{ type: 'free', enabled: true, cents: 0 }]);
}

export function validateSuitePrices(prices: SuitePrice[]) {
    const enabled = prices.filter(price => price.enabled);
    if (enabled.length === 0) throw Error('请启用至少一种定价');
    if (enabled.length > 1 && enabled.some(price => price.type === 'free')) throw Error('免费与付费方案不能同时启用');
    for (const price of enabled) {
        if (!Number.isInteger(price.cents) || price.cents < (price.type === 'free' ? 0 : 1) || price.cents > 9999900)
            throw Error('请输入有效的价格');
        if (price.type === 'term' && (!Number.isInteger(price.days) || price.days! < 1 || price.days! > 3650))
            throw Error('有效期须为 1–3650 天');
    }
}

export function suitePriceLabel(price: SuitePrice) {
    if (price.type === 'free') return '免费';
    const unit = price.type === 'month' ? '月' : price.type === 'quarter' ? '季' : price.type === 'term' ? price.days + ' 天' : '买断';
    return 'US$' + (price.cents / 100).toFixed(2) + '／' + unit;
}

export function suiteExpiresAt(price: SuitePrice, at: number): string | undefined {
    if (price.type === 'free' || price.type === 'buyout') return;
    const date = new Date(at);
    if (price.type === 'term') date.setUTCDate(date.getUTCDate() + price.days!);
    else {
        const day = date.getUTCDate();
        date.setUTCDate(1);
        date.setUTCMonth(date.getUTCMonth() + (price.type === 'month' ? 1 : 3));
        const last = new Date(date);
        last.setUTCMonth(last.getUTCMonth() + 1);
        last.setUTCDate(0);
        date.setUTCDate(Math.min(day, last.getUTCDate()));
    }
    return date.toISOString();
}
