import { mergeStoreScope } from './ui';
import { imageField, bindImageFields } from './media-fields';
import { bindBrandMenuStructurePicker, emptyBrandMenuStructureByLine, readBrandMenuStructureByLineFromPicker, renderBrandMenuStructurePickerHtml, selectedBrandMenuDishesByLine } from '../config/brand-menu-structure-picker-ui';
import { channels, couponTypes, newId, now, orderTypes, payments, validateCoupon, type CouponTemplate } from './domain';
import type { LoyaltyView } from './members';
import { allValues, button, checkbox, checked, choices, dateKey, dateText, errorIn, esc, field, input, lifecycleBadge, num, openDialog, select, statusLabel, setCurrentStep, stepSummary, table, textarea, value, type LoyaltyContext } from './ui';

function freshTemplate(ctx: LoyaltyContext): CouponTemplate {
  return { id: newId(), name: '', description: '', type: 'discount', status: 'draft', threshold: 0, value: 10, cap: null, buy: 2, quantity: 1, products: [], productMode: 'all', expiry: 'permanent', start: '', end: '', days: 30, delay: 0, cycle: 'daily', cycleDays: [], allDay: true, from: '', to: '', storeIds: ctx.stores.map(s => s.id), channels: [...channels], orderTypes: [...orderTypes], payments: [...payments], stackMemberPrice: true, createdAt: now(), updatedAt: now(), productSelection: emptyBrandMenuStructureByLine(), specialPrices: {} };
}
export function couponEditor(ctx: LoyaltyContext, original?: CouponTemplate): void {
  const draft = original ? structuredClone(original) : freshTemplate(ctx);
  let step = 0, submit = false;
  const dialog = openDialog(ctx, original ? '编辑券模板' : '创建券模板', `${stepSummary(['券信息与规则', '有效期与门店', '渠道与叠加'])}<section data-coupon-step="0" class="loyalty-section"><div class="loyalty-grid">${field('券名称 *', input('name', draft.name, 'text', 'maxlength="100"'))}${field('券类型', select('type', Object.entries(couponTypes), draft.type, original ? 'disabled' : ''))}</div>${field('描述', textarea('description', draft.description, 4000))}${imageField('imageUrl', draft.imageUrl || '', '优惠券图片', 1)}<div data-coupon-rules></div></section><section data-coupon-step="1" class="loyalty-section" hidden><div class="loyalty-grid">${field('有效期', select('expiry', [['permanent', '永久有效'], ['fixed', '固定有效期'], ['grant', '领取后生效'], ['delayed', '领取后延迟生效']], draft.expiry))}${field('开始日期', input('start', draft.start, 'date'))}${field('结束日期', input('end', draft.end, 'date'))}${field('有效天数', input('days', String(draft.days), 'number', 'min="1" step="1"'))}${field('延迟生效天数', input('delay', String(draft.delay), 'number', 'min="0" step="1"'))}${field('有效周期', select('cycle', [['daily', '每天'], ['weekly', '每周'], ['monthly', '每月']], draft.cycle))}</div><div data-cycle-days></div>${checkbox('allDay', '全天有效', draft.allDay)}<div class="loyalty-grid">${field('开始时间', input('from', draft.from, 'time'))}${field('结束时间', input('to', draft.to, 'time'))}</div><h3>适用门店 *</h3><div class="loyalty-choices">${ctx.stores.map(s => checkbox('storeIds', s.name, draft.storeIds.includes(s.id), s.id)).join('')}</div></section><section data-coupon-step="2" class="loyalty-section" hidden><h3>适用渠道 *</h3>${choices('channels', channels, draft.channels)}<h3>订单类型 *</h3>${choices('orderTypes', orderTypes, draft.orderTypes)}<h3>支付方式 *</h3>${choices('payments', payments, draft.payments)}<h3>优惠叠加</h3>${checkbox('stackMemberPrice', '可与会员价共用', draft.stackMemberPrice)}</section><div class="loyalty-step-actions"><div>${button('上一步', 'previous', 'hidden')}${button('下一步', 'next')}</div>${button('提交', 'publish', 'hidden', true)}</div>`, (data, form) => {
    readRules();
    Object.assign(draft, { name: value(data, 'name'), description: value(data, 'description'), imageUrl: value(data, 'imageUrl'), expiry: value(data, 'expiry'), start: value(data, 'start'), end: value(data, 'end'), days: num(data, 'days'), delay: num(data, 'delay'), cycle: value(data, 'cycle'), cycleDays: allValues(data, 'cycleDays'), allDay: checked(data, 'allDay'), from: value(data, 'from'), to: value(data, 'to'), storeIds: mergeStoreScope(ctx, draft.storeIds, allValues(data, 'storeIds')), channels: allValues(data, 'channels'), orderTypes: allValues(data, 'orderTypes'), payments: allValues(data, 'payments'), stackMemberPrice: checked(data, 'stackMemberPrice'), updatedAt: now() });
    const error = validateCoupon(draft); if (error) { errorIn(form, error); return false; }
    if (draft.storeIds.some(id => !ctx.stores.some(s => s.id === id) && !original?.storeIds.includes(id))) { errorIn(form, '存在当前范围外的门店。'); return false; }
    if (submit) draft.status = 'active';
    return ctx.save(state => { const i = state.templates.findIndex(t => t.id === draft.id); if (i < 0) state.templates.push(draft); else state.templates[i] = draft; }, submit ? '券模板已提交，可用于配置权益。' : '券模板草稿已保存。');
  }, true);
  const form = dialog.querySelector('form')!; form.noValidate = true;
  const save = dialog.querySelector<HTMLButtonElement>('button[type=submit]')!; save.textContent = original?.status === 'active' ? '保存' : '保存草稿';
  function readSpecialPrices() {
    selectedBrandMenuDishesByLine(draft.productSelection).forEach(p => { const id = p.lineId + ':' + p.dishId; const price = form.elements.namedItem('price-' + id) as HTMLInputElement | null, quantity = form.elements.namedItem('quantity-' + id) as HTMLInputElement | null; if (price) draft.specialPrices[id] = { price: price.value === '' ? NaN : Number(price.value), quantity: Number(quantity?.value ?? 1) }; });
  }
  function readRules() {
    const data = new FormData(form);
    if (!dialog.querySelector('[name=threshold]')) return;
    readSpecialPrices();
    draft.threshold = num(data, 'threshold'); draft.value = num(data, 'value'); draft.cap = value(data, 'cap') ? num(data, 'cap') : null; draft.buy = num(data, 'buy'); draft.quantity = num(data, 'quantity'); draft.productMode = draft.type === 'special' ? 'include' : value(data, 'productMode') as CouponTemplate['productMode'];
    const picker = dialog.querySelector<HTMLElement>('[data-brand-menu-structure-picker]');
    if (picker) draft.productSelection = readBrandMenuStructureByLineFromPicker(picker);
    draft.products = selectedBrandMenuDishesByLine(draft.productSelection).map(p => p.lineId + ':' + p.dishId);
  }
  function specialTable() {
    const selected = selectedBrandMenuDishesByLine(draft.productSelection);
    return table(['产线', '商品', '特价（美元）', '数量'], selected.map(p => { const id = p.lineId + ':' + p.dishId, rule = draft.specialPrices[id]; return [esc(p.lineName), esc(p.dishName), input('price-' + id, rule && Number.isFinite(rule.price) ? String(rule.price) : '', 'number', 'min="0" step="0.01" aria-label="特价"'), input('quantity-' + id, String(rule?.quantity ?? 1), 'number', 'min="1" step="1" aria-label="特价商品数量"')]; }));
  }
  function paintRules() {
    const discount = draft.type === 'discount' || draft.type === 'mn';
    dialog.querySelector('[data-coupon-rules]')!.innerHTML = `<section class="loyalty-section"><h3>优惠规则</h3><div class="loyalty-grid">${field('最低消费金额', input('threshold', String(draft.threshold), 'number', 'min="0" step="0.01"'))}${draft.type !== 'special' && draft.type !== 'gift' ? field(discount ? '减免比例（% off）*' : '优惠金额（美元）*', input('value', String(draft.value), 'number', `min="0.01" ${discount ? 'max="100"' : ''} step="0.01"`)) : input('value', String(draft.value), 'hidden')}${discount ? field('优惠上限（美元）', input('cap', draft.cap === null ? '' : String(draft.cap), 'number', 'min="0.01" step="0.01"'), '留空为不设上限。') : ''}${draft.type === 'mn' ? field('购买件数 M *', input('buy', String(draft.buy), 'number', 'min="1" step="1"')) : input('buy', String(draft.buy), 'hidden')}${['mn', 'gift'].includes(draft.type) ? field(draft.type === 'gift' ? '赠品数量 *' : '优惠件数 N *', input('quantity', String(draft.quantity), 'number', 'min="1" step="1"')) : input('quantity', String(draft.quantity), 'hidden')}${draft.type !== 'special' ? field('适用商品', select('productMode', [['all', '全部商品'], ['include', '指定商品'], ['exclude', '排除指定商品']], draft.productMode)) : ''}</div><div data-product-picker-section ${draft.type !== 'special' && draft.productMode === 'all' ? 'hidden' : ''}><h3>适用商品</h3>${renderBrandMenuStructurePickerHtml([], undefined, undefined, { enableLines: true, searchable: true, selectionByLine: draft.productSelection })}<div data-special-prices>${draft.type === 'special' ? specialTable() : ''}</div></div></section>`;
    const picker = dialog.querySelector<HTMLElement>('[data-brand-menu-structure-picker]')!; bindBrandMenuStructurePicker(picker);
    dialog.querySelector('[name=productMode]')?.addEventListener('change', e => { draft.productMode = (e.target as HTMLSelectElement).value as CouponTemplate['productMode']; (dialog.querySelector('[data-product-picker-section]') as HTMLElement).hidden = draft.productMode === 'all'; });
    picker.addEventListener('change', () => { readSpecialPrices(); draft.productSelection = readBrandMenuStructureByLineFromPicker(picker); if (draft.type === 'special') dialog.querySelector('[data-special-prices]')!.innerHTML = specialTable(); });
  }
  function cycleDays() {
    const cycle = dialog.querySelector<HTMLSelectElement>('[name=cycle]')!.value;
    const labels = cycle === 'weekly' ? ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] : Array.from({ length: 31 }, (_, i) => String(i + 1));
    dialog.querySelector('[data-cycle-days]')!.innerHTML = cycle === 'daily' ? '' : `<div class="loyalty-choices">${labels.map((label, i) => checkbox('cycleDays', label, draft.cycleDays.includes(String(cycle === 'weekly' ? i : i + 1)), String(cycle === 'weekly' ? i : i + 1))).join('')}</div>`;
  }
  function showStep() {
    setCurrentStep(dialog, step);
    dialog.querySelectorAll<HTMLElement>('[data-coupon-step]').forEach(el => el.hidden = Number(el.dataset.couponStep) !== step);
    (dialog.querySelector('[data-loyalty-action=previous]') as HTMLElement).hidden = step === 0;
    (dialog.querySelector('[data-loyalty-action=next]') as HTMLElement).hidden = step === 2;
    (dialog.querySelector('[data-loyalty-action=publish]') as HTMLElement).hidden = step !== 2 || original?.status === 'stopped';
  }
  dialog.querySelector('[name=type]')!.addEventListener('change', e => { readRules(); draft.type = (e.target as HTMLSelectElement).value as CouponTemplate['type']; paintRules(); });
  dialog.querySelector('[name=cycle]')!.addEventListener('change', cycleDays);
  dialog.querySelector('[data-loyalty-action=next]')!.addEventListener('click', () => { step = Math.min(2, step + 1); showStep(); });
  dialog.querySelector('[data-loyalty-action=previous]')!.addEventListener('click', () => { step = Math.max(0, step - 1); showStep(); });
  dialog.querySelector('[data-loyalty-action=publish]')!.addEventListener('click', () => { submit = true; form.requestSubmit(); submit = false; });
  paintRules(); cycleDays(); showStep(); bindImageFields(ctx, dialog);
}

export function createTemplatesView(ctx: LoyaltyContext): LoyaltyView {
  let query = '', type = '', status = '', store = '', channel = '', from = '', to = '', page = 1;
  const validity = (template: CouponTemplate) => template.expiry === 'permanent' ? '永久有效' : template.expiry === 'fixed'
    ? template.start + ' 至 ' + template.end : template.expiry === 'delayed' ? `领取后 ${template.delay} 天生效，有效 ${template.days} 天` : `领取后 ${template.days} 天内有效`;
  function filterDates() {
    const dialog = openDialog(ctx, '创建日期', `<div class="loyalty-grid">${field('开始日期', input('from', from, 'date'))}
      ${field('结束日期', input('to', to, 'date'))}</div>`, (data, form) => {
      const start = value(data, 'from'), end = value(data, 'to');
      if (start && end && start > end) { errorIn(form, '开始日期不得晚于结束日期。'); return false; }
      from = start; to = end; page = 1; ctx.draw(); return true;
    }, false, true);
    dialog.querySelector('button[type=submit]')!.textContent = '应用';
  }
  return {
    render() {
      const rows = ctx.state.templates.filter(t => (!query || t.name.includes(query) || t.id === query) && (!type || t.type === type) &&
        (!status || t.status === status) && (!store || t.storeIds.includes(store)) && (!channel || t.channels.includes(channel)) &&
        (!from || dateKey(t.createdAt) >= from) && (!to || dateKey(t.createdAt) <= to));
      const pages = Math.max(1, Math.ceil(rows.length / 20));
      page = Math.min(page, pages);
      return `<section class="loyalty-panel" data-mb-list="page"><div class="loyalty-toolbar" data-mb-list-toolbar>
        <div class="loyalty-row loyalty-query">${input('query', query, 'search', 'aria-label="券名称或ID" placeholder="券名称或ID"')}${button('查询', 'query')}</div>${ctx.canEdit ? button('创建券模板', 'create', '', true) : ''}</div>
        <div class="loyalty-filters" data-mb-list-filters>
          ${select('type', [['', '全部券类型'], ...Object.entries(couponTypes)], type, 'aria-label="券类型"')}
          ${button(from || to ? [from, to].filter(Boolean).join(' – ') : '创建日期', 'dates', `data-mb-list-filter="${from || to ? 'active' : ''}" aria-label="创建日期"`)}
          ${select('status', [['', '全部状态'], ...Object.entries(statusLabel)], status, 'aria-label="券状态"')}
          ${select('store', [['', '全部参与门店'], ...ctx.stores.map(s => [s.id, s.name] as const)], store, 'data-mb-list-filter aria-label="参与门店"')}
          ${select('channel', [['', '全部销售渠道'], ...channels.map(name => [name, name] as const)], channel, 'data-mb-list-filter aria-label="销售渠道"')}
          ${button('重置', 'reset')}
        </div>${table(['名称', '优惠券类型', '创建日期', '有效期', '状态', '已绑定 Advocado', 'Advocado 优惠券名称', '销售渠道', '操作'],
          rows.slice((page - 1) * 20, page * 20).map(t => [
            `<button type="button" class="loyalty-link" data-loyalty-action="detail" data-id="${esc(t.id)}">${esc(t.name)}</button>`,
            esc(couponTypes[t.type]), esc(dateText(t.createdAt)), esc(validity(t)), lifecycleBadge(t.status),
            t.advocadoBound === undefined ? '—' : t.advocadoBound ? '已绑定' : '未绑定', esc(t.advocadoName || '—'), esc(t.channels.join('、')),
            ctx.canEdit ? button('编辑', 'edit', `data-id="${esc(t.id)}"`) +
              (t.status === 'active' ? button('停用', 'stop', `data-id="${esc(t.id)}"`) : t.status === 'draft' ? button('删除', 'delete', `data-id="${esc(t.id)}"`) : '') : '只读',
          ]), '没有符合条件的券模板')}
        <div class="loyalty-pagination"><span>共 ${rows.length} 条</span><div class="loyalty-row">${button('上一页', 'previous', page === 1 ? 'disabled' : '')}<span>${page} / ${pages}</span>${button('下一页', 'next', page >= pages ? 'disabled' : '')}</div></div>
      </section>`;
    },
    bind() {
      ctx.root.querySelectorAll<HTMLSelectElement>('[name=type], [name=status], [name=store], [name=channel]').forEach(control => control.addEventListener('change', () => {
        if (control.name === 'type') type = control.value;
        if (control.name === 'status') status = control.value;
        if (control.name === 'store') store = control.value;
        if (control.name === 'channel') channel = control.value;
        page = 1; ctx.draw();
      }));
      ctx.root.querySelectorAll<HTMLElement>('[data-loyalty-action]').forEach(el => el.addEventListener('click', () => {
        const action = el.dataset.loyaltyAction, t = ctx.state.templates.find(t => t.id === el.dataset.id);
        if (action === 'query') { query = ctx.root.querySelector<HTMLInputElement>('[name=query]')!.value.trim(); type = ctx.root.querySelector<HTMLSelectElement>('[name=type]')!.value; status = ctx.root.querySelector<HTMLSelectElement>('[name=status]')!.value; page = 1; ctx.draw(); }
        if (action === 'reset') { query = type = status = store = channel = from = to = ''; page = 1; ctx.draw(); }
        if (action === 'dates') filterDates();
        if (action === 'previous' || action === 'next') { page += action === 'previous' ? -1 : 1; ctx.draw(); }
        if (action === 'detail' && t) openDialog(ctx, '券模板详情', `<div class="loyalty-grid">${[['券ID', t.id], ['券名称', t.name], ['券类型', couponTypes[t.type]], ['状态', statusLabel[t.status]], ['描述', t.description || '—'], ['最低消费', '$' + t.threshold], ['优惠值', String(t.value) + (['discount', 'mn'].includes(t.type) ? '%' : '')], ['有效期', t.expiry === 'permanent' ? '永久有效' : t.expiry === 'fixed' ? t.start + ' 至 ' + t.end : `领取后 ${t.delay} 天生效，有效 ${t.days} 天`], ['门店', t.storeIds.map(id => ctx.stores.find(s => s.id === id)?.name || id).join('、')], ['渠道', t.channels.join('、')], ['订单类型', t.orderTypes.join('、')], ['支付方式', t.payments.join('、')]].map(([label, v]) => field(label, `<div>${esc(v)}</div>`)).join('')}</div>`, undefined, true);
        if (!ctx.canEdit) return;
        if (action === 'create') couponEditor(ctx);
        if (action === 'edit' && t) couponEditor(ctx, t);
        if (action === 'stop' && t) openDialog(ctx, '停用券模板', `<p>停用“${esc(t.name)}”后不能继续使用该模板配置新的发放。</p>`, () => ctx.save(state => { state.templates.find(v => v.id === t.id)!.status = 'stopped'; }, '券模板已停用。'));
        if (action === 'delete' && t) openDialog(ctx, '删除券模板草稿', `<p>确定删除“${esc(t.name)}”？</p>`, () => ctx.save(state => { if (state.coupons.some(c => c.templateId === t.id) || state.packages.some(p => p.reward.coupons.some(c => c.templateId === t.id))) throw Error('该模板已被权益引用，不能删除。'); state.templates = state.templates.filter(v => v.id !== t.id); }, '券模板草稿已删除。'));
      }));
    },
  };
}
