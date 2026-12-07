export type PriceType = 'free' | 'buyout' | 'term' | 'month' | 'quarter';
export interface SuitePrice {
    type: PriceType;
    cents: number;
    enabled: boolean;
    days?: number;
    months?: number;
}

export function standardSuitePrice(price: SuitePrice): SuitePrice {
    if (price.type === 'month' || price.type === 'quarter')
        return { type: 'term', cents: price.cents, enabled: price.enabled, months: price.type === 'month' ? 1 : 3 };
    return price;
}

export function suitePriceKey(price: SuitePrice) {
    const value = standardSuitePrice(price);
    return value.type === 'term' ? value.months !== undefined ? 'months:' + value.months : 'days:' + value.days : value.type;
}

export function suitePrices(suite: { priceUsdCents?: number; pricing?: SuitePrice[] }): SuitePrice[] {
    return suite.pricing?.map(standardSuitePrice) ?? (suite.priceUsdCents
        ? [{ type: 'buyout', enabled: true, cents: suite.priceUsdCents }]
        : [{ type: 'free', enabled: true, cents: 0 }]);
}

export function validateSuitePrices(prices: SuitePrice[]) {
    const enabled = prices.filter(price => price.enabled);
    if (enabled.length === 0) throw Error('请启用至少一种定价');
    if (enabled.length > 1 && enabled.some(price => price.type === 'free')) throw Error('免费与付费方案不能同时启用');
    const keys = new Set<string>();
    for (const item of enabled) {
        const price = standardSuitePrice(item);
        if (!Number.isInteger(price.cents) || price.cents < (price.type === 'free' ? 0 : 1) || price.cents > 9999900)
            throw Error('请输入有效的价格');
        if (price.type === 'term') {
            const months = price.months !== undefined;
            const count = months ? price.months : price.days;
            if ((months && price.days !== undefined) || count === undefined || !Number.isInteger(count) || count < 1 || count > (months ? 120 : 3650))
                throw Error('期限须为 1–3650 天或 1–120 个自然月');
        }
        const key = suitePriceKey(price);
        if (keys.has(key)) throw Error('请为相同期限只保留一个在售价格');
        keys.add(key);
    }
}

export function suitePriceLabel(item: SuitePrice) {
    const price = standardSuitePrice(item);
    if (price.type === 'free') return '免费';
    const unit = price.type === 'term' ? price.months !== undefined ? price.months + ' 个自然月' : price.days + ' 天' : '买断';
    return 'US$' + (price.cents / 100).toFixed(2) + '／' + unit;
}

export function suiteExpiresAt(item: SuitePrice, at: number): string | undefined {
    const price = standardSuitePrice(item);
    if (price.type === 'free' || price.type === 'buyout') return;
    const date = new Date(at);
    if (price.months === undefined) date.setUTCDate(date.getUTCDate() + price.days!);
    else {
        const day = date.getUTCDate();
        date.setUTCDate(1);
        date.setUTCMonth(date.getUTCMonth() + price.months);
        const last = new Date(date);
        last.setUTCMonth(last.getUTCMonth() + 1);
        last.setUTCDate(0);
        date.setUTCDate(Math.min(day, last.getUTCDate()));
    }
    return date.toISOString();
}
