import { pages, type Channel } from './domain';

export interface TrialProduct {
    name: string;
    price: number;
    combo?: true;
}

interface TrialLine extends TrialProduct {
    id: string;
    quantity: number;
}

export interface OrderTrial {
    page: string;
    history: string[];
    dining?: '堂食' | '打包';
    service?: '柜台自取' | '送餐到桌';
    picks: Record<string, string>;
    inputs: Record<string, string>;
    cart: TrialLine[];
    product?: TrialProduct;
    total: number;
    tip?: number;
    paid?: boolean;
    method?: 'card' | 'scan' | 'cash';
    afterPaymentTip?: boolean;
    notice?: string;
}

const fixture: TrialProduct = { name: '招牌鸡腿饭', price: 28 };
const checkoutPages = new Set(['review', 'tableService', 'chooseTable', 'phoneInput', 'enterName', 'togoOption', 'payment',
    'tippingPanel', 'cardPayment', 'afterCreditCardPay', 'signature', 'paymentMember', 'finish']);

export function startOrderTrial(page: string): OrderTrial {
    const cart = checkoutPages.has(page) ? [{ ...fixture, id: '1', quantity: 1 }] : [];
    return {
        page, history: [], cart, total: cart.length ? fixture.price : 0,
        picks: {}, inputs: {},
        product: page === 'detail' ? fixture : page === 'combo' ? { name: '招牌双拼套餐', price: 42, combo: true } : undefined,
        ...(page === 'finish' ? { paid: true } : {})
    };
}

function readProduct(raw: unknown): TrialProduct | undefined {
    if (!raw || typeof raw !== 'object' || !('name' in raw) || !('price' in raw) || typeof raw.name !== 'string') return;
    const name = raw.name.trim().slice(0, 100);
    const price = typeof raw.price === 'number' ? raw.price : Number(String(raw.price).replace(/[^0-9.]/g, ''));
    if (!name || !/\d/.test(String(raw.price)) || !Number.isFinite(price) || price < 0 || price > 9999) return;
    return { name, price: Math.round(price * 100) / 100, ...('combo' in raw && raw.combo === true ? { combo: true } : {}) };
}

const previousPage: Record<string, string> = {
    home: 'home', screensaver: 'home', orderType: 'home', menu: 'home', detail: 'menu', combo: 'menu',
    review: 'menu', tableService: 'review', chooseTable: 'tableService', phoneInput: 'review',
    enterName: 'review', togoOption: 'review', payment: 'review', tippingPanel: 'payment',
    cardPayment: 'payment', afterCreditCardPay: 'cardPayment', signature: 'cardPayment',
    paymentMember: 'finish', finish: 'home', partySizeSelection: 'waitList', waitList: 'home',
    reward: 'menu', login: 'menu', connectionError: 'home'
};

function subtotal(cart: TrialLine[]) {
    return Math.round(cart.reduce((sum, line) => sum + line.price * line.quantity, 0) * 100) / 100;
}

function tipAmount(cart: TrialLine[], choice: string | undefined) {
    const percent = choice?.match(/([0-9.]+)%/);
    const fixed = choice?.match(/^\$([0-9.]+)$/);
    const amount = percent ? subtotal(cart) * Number(percent[1]) / 100 : fixed ? Number(fixed[1]) : 0;
    return Number.isFinite(amount) ? Math.round(Math.min(100, Math.max(0, amount)) * 100) / 100 : 0;
}

export function advanceOrderTrial(order: OrderTrial, channel: Channel, action: unknown, data: {
    value?: unknown; group?: unknown; product?: unknown; quantity?: unknown;
}) {
    const page = order.page;
    const value = typeof data.value === 'string' ? data.value.trim().slice(0, 120) : '';
    const group = typeof data.group === 'string' ? data.group : '';
    const options = new Set(pages(channel).map(([id]) => String(id)));
    const next = (target: string, patch: Partial<OrderTrial> = {}): OrderTrial | undefined => options.has(target)
        ? { ...order, ...patch, notice: patch.notice, page: target, history: patch.history ?? [...order.history, page] } : undefined;
    const same = (patch: Partial<OrderTrial>): OrderTrial => ({ ...order, notice: undefined, ...patch });
    if (action === 'home') return startOrderTrial('home');
    if (action === 'back') {
        const target = order.history.at(-1) ?? previousPage[page];
        if (!(target && options.has(target))) return startOrderTrial('home');
        if (target === 'home') return startOrderTrial('home');
        return same({ page: target, history: order.history.slice(0, -1) });
    }
    if (action === 'start' && page === 'screensaver') return next('home');
    if (action === 'start' && page === 'home') return next(channel === 'kiosk' ? 'orderType' : 'menu');
    if (action === 'start' && page === 'orderType') {
        const dining = value === '打包' || order.picks.dining === '打包' ? '打包' : '堂食';
        return next('menu', { dining });
    }
    if (action === 'wait' && page === 'home') return next('waitList');
    if (action === 'login' && ['home', 'menu'].includes(page)) return next('login');
    if (action === 'detail' && page === 'menu') {
        const product = readProduct(data.product);
        return product && next(channel === 'kiosk' && product.combo ? 'combo' : 'detail', { product });
    }
    if (action === 'add' && ['menu', 'detail', 'combo'].includes(page)) {
        const product = readProduct(data.product) ?? order.product;
        if (!product) return;
        const count = typeof data.quantity === 'number' && Number.isInteger(data.quantity)
            ? Math.min(25, Math.max(1, data.quantity)) : 1;
        const match = order.cart.find(line => line.name === product.name && line.price === product.price);
        const cart = match
            ? order.cart.map(line => line.id === match.id ? { ...line, quantity: Math.min(25, line.quantity + count) } : line)
            : [...order.cart, { ...product, id: String(Math.max(0, ...order.cart.map(line => Number(line.id))) + 1), quantity: count }];
        const patch = { cart, total: subtotal(cart), notice: '已加入购物车' };
        return page === 'menu' ? same(patch) : next('menu', { ...patch, history: order.history.slice(0, -1) });
    }
    if (action === 'review' && page === 'menu') return order.cart.length ? next('review') : same({ notice: '请先选择餐品' });
    if (action === 'quantity' && page === 'review' && (group === 'more' || group === 'less')) {
        const cart = order.cart.map(line => line.id === value
            ? { ...line, quantity: Math.min(25, Math.max(0, line.quantity + (group === 'more' ? 1 : -1))) }
            : line).filter(line => line.quantity > 0);
        return same({ cart, total: subtotal(cart) });
    }
    if (action === 'pick' && ['dining', 'service', 'party', 'cutlery', 'table', 'tip', 'spec', 'main', 'side', 'drink'].includes(group) && value)
        return same({ picks: { ...order.picks, [group]: value } });

    const confirm = action === 'continue' || action === 'skip';
    if (confirm && page === 'review')
        return order.cart.length ? next(channel === 'emenu' ? 'payment' : order.dining === '打包' ? 'togoOption' : 'tableService') : same({ notice: '请先选择餐品' });
    if (confirm && page === 'tableService') {
        const service = value === '送餐到桌' || order.picks.service === '送餐到桌' ? '送餐到桌' : '柜台自取';
        return next(service === '送餐到桌' ? 'chooseTable' : 'phoneInput', { service });
    }
    if (action === 'skip' && page === 'chooseTable') return next('phoneInput');
    if (confirm && page === 'chooseTable')
        return value || order.picks.table ? next('phoneInput', { picks: { ...order.picks, table: value || order.picks.table } }) : same({ notice: '请选择桌台' });
    if (confirm && page === 'togoOption') return next('enterName');
    if (confirm && page === 'phoneInput') {
        if (action !== 'skip' && !/^\d{7,15}$/.test(value.replace(/[() -]/g, ''))) return same({ inputs: { ...order.inputs, phoneInput: value }, notice: '请输入有效的手机号' });
        return next('enterName', { inputs: { ...order.inputs, phoneInput: action === 'skip' ? '' : value } });
    }
    if (confirm && page === 'enterName') {
        if (action !== 'skip' && !value) return same({ notice: '请输入姓名' });
        return next('payment', { inputs: { ...order.inputs, enterName: action === 'skip' ? '' : value } });
    }
    if (confirm && page === 'login') {
        if (action === 'skip') return next('menu');
        if (value && !/^\d{7,15}$/.test(value.replace(/[() -]/g, ''))) return same({ notice: '请输入有效的手机号' });
        return next(channel === 'kiosk' ? 'reward' : 'menu');
    }
    if (confirm && page === 'reward') return next('menu');
    if (action === 'party' && page === 'waitList')
        return next('partySizeSelection', { inputs: { ...order.inputs, waitList: value } });
    if (confirm && page === 'partySizeSelection') {
        if (action === 'continue' && !order.picks.party) return same({ notice: '请选择用餐人数' });
        return order.history.at(-1) === 'waitList'
            ? next('waitList', { history: order.history.slice(0, -1) }) : next('menu');
    }
    if (confirm && page === 'waitList') {
        if (!/^\d{7,15}$/.test(value.replace(/[() -]/g, ''))) return same({ inputs: { ...order.inputs, waitList: value }, notice: '请输入有效的手机号' });
        return { ...startOrderTrial('home'), notice: '登记完成' };
    }
    if (action === 'method' && page === 'payment') {
        if (value !== 'card' && value !== 'card-later' && value !== 'scan' && value !== 'cash') return;
        const tender = { total: subtotal(order.cart), tip: undefined, paid: undefined,
            picks: { ...order.picks, tip: '' } };
        if (channel === 'emenu') return next('finish', { ...tender, paid: true, method: value === 'card-later' ? 'card' : value });
        if (value === 'card') return next('tippingPanel', { ...tender, method: 'card', afterPaymentTip: false });
        if (value === 'card-later') return next('cardPayment', { ...tender, method: 'card', afterPaymentTip: true });
        if (value === 'scan') return next('cardPayment', { ...tender, method: 'scan' });
        return next('finish', { ...tender, method: 'cash' });
    }
    if (confirm && page === 'payment') return advanceOrderTrial(order, channel, 'method', { value: order.method ?? 'card' });
    if (confirm && page === 'tippingPanel') {
        const tip = tipAmount(order.cart, order.picks.tip);
        return next('cardPayment', { method: order.method ?? 'card', tip, total: Math.round((subtotal(order.cart) + tip) * 100) / 100 });
    }
    if (action === 'payment-failed' && page === 'cardPayment') return next('connectionError', { notice: '支付未完成' });
    if ((confirm || action === 'paid') && page === 'cardPayment') {
        return next(order.method === 'scan' ? 'finish' : order.afterPaymentTip ? 'afterCreditCardPay' : 'signature', { paid: true });
    }
    if (confirm && page === 'afterCreditCardPay') {
        const tip = tipAmount(order.cart, order.picks.tip);
        return next('paymentMember', { paid: true, tip, total: Math.round((subtotal(order.cart) + tip) * 100) / 100 });
    }
    if (confirm && page === 'signature') return next('paymentMember', { paid: true });
    if (confirm && page === 'paymentMember') return next('finish', { paid: true });
    if (action === 'cash' && page === 'connectionError') return next('finish', { method: 'cash' });
    if (action === 'retry' && page === 'connectionError') return order.cart.length ? next('payment') : startOrderTrial('home');
    if (action === 'print' && page === 'finish') return same({ notice: '小票已打印（模拟）' });
}
