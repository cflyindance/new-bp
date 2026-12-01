import { imageField, bindImageFields } from './media-fields';
import type { LoyaltyView } from './members';
const giftChannels = ['Online Order', 'POS', 'Kiosk', 'SDI', 'Emenu'];
import { allValues, button, checkbox, checked, choices, errorIn, esc, field, input, num, openDialog, select, table, value, type LoyaltyContext } from './ui';
export function createGiftSettingsView(ctx: LoyaltyContext): LoyaltyView {
  function edit() {
    const draft = structuredClone(ctx.state.giftSettings);
    const dialog = openDialog(ctx, '礼品卡设置', `<section class="loyalty-section"><h3>购卡渠道</h3>${choices('buyChannels', giftChannels, draft.buyChannels)}<h3>用卡渠道</h3>${choices('useChannels', giftChannels, draft.useChannels)}</section><section class="loyalty-section"><section data-gift-images><h3>Online Order 图片（最多6张）</h3><div data-gift-image-list></div></section><h3>固定面额（最多6个）</h3><div data-denominations></div>${button('添加面额', 'add-denomination')}<div class="loyalty-grid">${field('自定义最低金额（美元）*', input('customMin', String(draft.customMin), 'number', 'required min="0.01" step="0.01"'))}${field('自定义最高金额（美元）*', input('customMax', String(draft.customMax), 'number', 'required min="0.01" step="0.01"'))}</div></section><section class="loyalty-section"><h3>充值赠送</h3>${field('赠送方式', select('bonusMode', [['fixed', '固定金额'], ['percent', '按比例']], draft.bonusMode))}<div data-bonuses></div>${button('添加赠送规则', 'add-bonus')}${checkbox('allowBuyWithGiftCard', '允许使用礼品卡购买其他礼品卡', draft.allowBuyWithGiftCard)}</section>`, (data, form) => {
      readRows(); const customMin = num(data, 'customMin'), customMax = num(data, 'customMax');
      if (!Number.isFinite(customMin) || customMin <= 0 || !Number.isFinite(customMax) || customMax < customMin) { errorIn(form, '自定义最低金额必须大于0，最高金额不得低于最低金额。'); return false; }
      if (draft.denominations.some(n => !Number.isFinite(n) || n <= 0) || new Set(draft.denominations).size !== draft.denominations.length) { errorIn(form, '固定面额必须大于0且不能重复。'); return false; }
      const bonusMode = value(data, 'bonusMode') as typeof draft.bonusMode;
      if (draft.bonuses.some(b => !Number.isFinite(b.recharge) || b.recharge <= 0 || !Number.isFinite(b.gift) || b.gift <= 0 || bonusMode === 'percent' && b.gift > 100)) { errorIn(form, '充值和赠送值必须大于0；百分比不得超过100。'); return false; }
      draft.images = Array.from({ length: 6 }, (_, i) => value(data, 'giftImage-' + i)).filter(Boolean);
      Object.assign(draft, { customMin, customMax, bonusMode, buyChannels: allValues(data, 'buyChannels'), useChannels: allValues(data, 'useChannels'), allowBuyWithGiftCard: checked(data, 'allowBuyWithGiftCard') });
      return ctx.save(state => { state.giftSettings = draft; }, '礼品卡设置已保存。');
    }, true);
    function readRows() {
      draft.denominations = [...dialog.querySelectorAll<HTMLInputElement>('[data-denomination]')].map(el => Number(el.value));
      draft.bonuses = [...dialog.querySelectorAll<HTMLElement>('[data-bonus]')].map(el => ({ recharge: Number(el.querySelector<HTMLInputElement>('[name=recharge]')!.value), gift: Number(el.querySelector<HTMLInputElement>('[name=gift]')!.value) }));
    }
    function drawRows() {
      dialog.querySelector('[data-denominations]')!.innerHTML = draft.denominations.map((n, i) => `<div class="loyalty-row loyalty-repeat-row">${input('denomination', String(n), 'number', 'data-denomination min="0.01" step="0.01" aria-label="礼品卡固定面额"')}${button('移除', 'remove-denomination', `data-index="${i}"`)}</div>`).join('');
      dialog.querySelector('[data-bonuses]')!.innerHTML = draft.bonuses.map((b, i) => `<div class="loyalty-row loyalty-repeat-row" data-bonus>${field('充值金额', input('recharge', String(b.recharge), 'number', 'min="0.01" step="0.01"'))}${field('赠送金额／比例', input('gift', String(b.gift), 'number', 'min="0.01" step="0.01"'))}${button('移除', 'remove-bonus', `data-index="${i}"`)}</div>`).join('');
      dialog.querySelectorAll<HTMLElement>('[data-index]').forEach(el => el.addEventListener('click', () => { readRows(); const i = Number(el.dataset.index); if (el.dataset.loyaltyAction === 'remove-denomination') draft.denominations.splice(i, 1); else draft.bonuses.splice(i, 1); drawRows(); }));
      (dialog.querySelector('[data-loyalty-action=add-denomination]') as HTMLButtonElement).disabled = draft.denominations.length >= 6;
    }
    dialog.querySelector('[data-loyalty-action=add-denomination]')!.addEventListener('click', () => { readRows(); if (draft.denominations.length < 6) { draft.denominations.push(0); drawRows(); } });
    dialog.querySelector('[data-loyalty-action=add-bonus]')!.addEventListener('click', () => { readRows(); draft.bonuses.push({ recharge: 0, gift: 0 }); drawRows(); });
    function drawImages(images = draft.images || []) {
      dialog.querySelector('[data-gift-image-list]')!.innerHTML = Array.from({ length: 6 }, (_, i) => `<div data-gift-image-row>${imageField('giftImage-' + i, images[i] || '', '图片 ' + (i + 1), 2)}<div class="loyalty-row">${button('上移', 'image-up', `data-image-index="${i}" ${i === 0 ? 'disabled' : ''}`)}${button('下移', 'image-down', `data-image-index="${i}" ${i === 5 ? 'disabled' : ''}`)}</div></div>`).join('');
      bindImageFields(ctx, dialog.querySelector('[data-gift-image-list]')!);
      dialog.querySelectorAll<HTMLElement>('[data-image-index]').forEach(el => el.addEventListener('click', () => {
        if (dialog.querySelector('[data-uploading=true]')) { errorIn(dialog.querySelector('form')!, '图片正在上传，请稍候。'); return; }
        const data = new FormData(dialog.querySelector('form')!), current = Array.from({ length: 6 }, (_, i) => value(data, 'giftImage-' + i));
        const index = Number(el.dataset.imageIndex), target = index + (el.dataset.loyaltyAction === 'image-up' ? -1 : 1);
        if (target >= 0 && target < 6) { [current[index], current[target]] = [current[target], current[index]]; drawImages(current); }
      }));
    }
    const syncImages = () => { (dialog.querySelector('[data-gift-images]') as HTMLElement).hidden = ![...dialog.querySelectorAll<HTMLInputElement>('[name=buyChannels]:checked')].some(el => el.value === 'Online Order'); };
    dialog.querySelectorAll('[name=buyChannels]').forEach(el => el.addEventListener('change', syncImages));
    drawRows(); drawImages(); syncImages();
  }
  return {
    render() { const s = ctx.state.giftSettings; return `<section class="loyalty-panel"><div class="loyalty-toolbar"><h2>礼品卡</h2>${ctx.canEdit ? button('编辑礼品卡设置', 'edit', '', true) : ''}</div><div class="loyalty-grid">${field('购卡渠道', `<div>${esc(s.buyChannels.join('、') || '未配置')}</div>`)}${field('用卡渠道', `<div>${esc(s.useChannels.join('、') || '未配置')}</div>`)}${field('固定面额', `<div>${esc(s.denominations.map(n => '$' + n.toFixed(2)).join('、') || '未配置')}</div>`)}${field('自定义金额范围', `<div>$${s.customMin.toFixed(2)} — $${s.customMax.toFixed(2)}</div>`)}${field('允许礼品卡购卡', `<div>${s.allowBuyWithGiftCard ? '是' : '否'}</div>`)}</div><section class="loyalty-section"><h3>充值赠送</h3>${table(['充值金额', s.bonusMode === 'fixed' ? '赠送金额' : '赠送比例'], s.bonuses.map(b => ['$' + b.recharge.toFixed(2), s.bonusMode === 'fixed' ? '$' + b.gift.toFixed(2) : b.gift + '%']))}</section></section>`; },
    bind() { ctx.root.querySelector('[data-loyalty-action=edit]')?.addEventListener('click', edit); },
  };
}
