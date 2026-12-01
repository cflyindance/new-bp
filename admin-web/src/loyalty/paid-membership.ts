import { mergeStoreScope } from './ui';
import { richField, bindRichFields, sanitizeRichHtml } from './rich-text';
import { imageField, bindImageFields } from './media-fields';
import { channels, newId, now, type Member, type PaidCard, type PaidPlan, type PaidSale } from './domain';
import { memberEditor, type LoyaltyView } from './members';
import { readReward, rewardFields } from './rewards';
import { allValues, button, checkbox, checked, choices, dateKey, dateText, errorIn, esc, field, input, money, num, openDialog, select, setCurrentStep, stepSummary, statusBadge, table, textarea, value, type LoyaltyContext } from './ui';
const hawaiiInput = (iso: string) => iso ? new Date(Date.parse(iso) - 10 * 3600000).toISOString().slice(0, 16) : '';
const fromHawaii = (v: string) => v ? new Date(v + ':00-10:00').toISOString() : '';
export const paidPlanStatus = (p: PaidPlan) => p.stopped ? '已下架' : p.start > now() ? '待上架' : p.end && p.end <= now() ? '已结束' : '已上架';
function newSale(): PaidSale { return { id: newId(), name: '', days: 365, price: 10, enabled: true, reward: { points: 0, coupons: [] }, promotionalPrice: null, promotionalStart: '', promotionalEnd: '' }; }

export function paidPlanEditor(ctx: LoyaltyContext, original?: PaidPlan) {
  const draft: PaidPlan = original ? structuredClone(original) : { id: newId(), name: '', start: '', end: '', stopped: false, storeIds: ctx.stores.map(s => s.id), channels: [...channels], taxes: {}, details: '', terms: '', sales: [newSale()], purchaseSms: true, expirySms: true, reminderDays: 7, createdAt: now(), updatedAt: now() };
  let step = 0;
  const dialog = openDialog(ctx, original ? '编辑权益会员配置' : '创建权益会员配置', `${stepSummary(['基础信息', '售卖规则', '消息提醒', '确认配置'])}<section class="loyalty-section" data-paid-step="0"><div class="loyalty-grid">${field('权益会员名称 *', input('name', draft.name, 'text', 'maxlength="30"'))}${field('开始时间（夏威夷）*', input('start', hawaiiInput(draft.start), 'datetime-local'))}${field('结束时间（夏威夷）', input('end', hawaiiInput(draft.end), 'datetime-local'), '留空为长期有效。')}</div><h3>适用门店与税率 *</h3>${table(['参与', '门店', '税率（%）'], ctx.stores.map(s => [checkbox('storeIds', '参与此门店', draft.storeIds.includes(s.id), s.id), esc(s.name), input('tax-' + s.id, draft.taxes[s.id] === undefined ? '' : String(draft.taxes[s.id]), 'number', 'min="0" max="100" step="0.01" aria-label="门店税率"')]))}${imageField('coverUrl', draft.coverUrl || '', '权益会员封面', 1)}<h3>适用渠道</h3>${choices('channels', channels, draft.channels)}<div class="loyalty-grid">${richField('详情', 'details', draft.details, 4000)}${richField('条款', 'terms', draft.terms, 4000)}</div></section><section class="loyalty-section" data-paid-step="1" hidden><div class="loyalty-toolbar"><h3>售卖规则</h3>${button('新增售卖规则', 'add-sale')}</div><div data-sales></div></section><section class="loyalty-section" data-paid-step="2" hidden><h3>消息提醒</h3>${checkbox('purchaseSms', '购买成功短信提醒', draft.purchaseSms)}${checkbox('expirySms', '到期短信提醒', draft.expirySms)}${field('提前提醒天数', input('reminderDays', String(draft.reminderDays), 'number', 'min="1" step="1"'))}<p class="loyalty-muted">当前尚未接入短信发送服务，保存只记录提醒配置。</p></section><section class="loyalty-section" data-paid-step="3" hidden><h3>确认配置</h3><div data-paid-review></div></section><div class="loyalty-step-actions"><div>${button('上一步', 'previous', 'hidden')}${button('下一步', 'next')}</div></div>`, (data, form) => {
    try {
      read(data); const error = validate(); if (error) { errorIn(form, error); return false; }
      return ctx.save(state => { const i = state.paidPlans.findIndex(p => p.id === draft.id); if (i < 0) state.paidPlans.push(draft); else state.paidPlans[i] = draft; }, '权益会员配置已保存。');
    } catch (error) { errorIn(form, (error as Error).message); return false; }
  }, true);
  const form = dialog.querySelector('form')!; form.noValidate = true;
  function readSales(data: FormData) {
    draft.sales.forEach(s => { const prefix = s.id + '-'; s.name = value(data, prefix + 'name'); s.days = num(data, prefix + 'days'); s.price = num(data, prefix + 'price'); s.enabled = checked(data, prefix + 'enabled'); s.promotionalPrice = value(data, prefix + 'promotionalPrice') ? num(data, prefix + 'promotionalPrice') : null; s.promotionalStart = value(data, prefix + 'promotionalStart'); s.promotionalEnd = value(data, prefix + 'promotionalEnd'); s.reward = readReward(ctx, data, false, prefix); });
  }
  function read(data: FormData) {
    readSales(data);
    draft.coverUrl = value(data, 'coverUrl'); draft.name = value(data, 'name'); draft.start = fromHawaii(value(data, 'start')); draft.end = fromHawaii(value(data, 'end')); draft.storeIds = mergeStoreScope(ctx, draft.storeIds, allValues(data, 'storeIds')); draft.channels = allValues(data, 'channels'); draft.details = value(data, 'details'); draft.terms = value(data, 'terms'); draft.purchaseSms = checked(data, 'purchaseSms'); draft.expirySms = checked(data, 'expirySms'); draft.reminderDays = num(data, 'reminderDays'); draft.updatedAt = now();
    ctx.stores.forEach(s => { draft.taxes[s.id] = value(data, 'tax-' + s.id) === '' ? NaN : num(data, 'tax-' + s.id); });
  }
  function validate() {
    if (!draft.name || draft.name.length > 30) return '权益会员名称必填，最多30字符。';
    if (!draft.start || draft.end && draft.end <= draft.start) return '请设置有效的开始／结束时间。';
    if (!draft.storeIds.length || !draft.channels.length) return '至少选择一家门店和一个渠道。';
    if (draft.storeIds.some(id => !Number.isFinite(draft.taxes[id]) || draft.taxes[id] < 0 || draft.taxes[id] > 100)) return '请为每家参与门店设置0至100%的税率。';
    if (!draft.sales.some(s => s.enabled)) return '至少启用一条售卖规则。';
    if (draft.sales.some(s => !s.name || s.name.length > 30 || !Number.isInteger(s.days) || s.days < 1 || !Number.isFinite(s.price) || s.price < 0)) return '售卖规则名称必填，时长为正整数天，售价不得为负。';
    if (draft.sales.some(s => s.promotionalPrice !== null && (s.promotionalPrice < 0 || !s.promotionalStart || !s.promotionalEnd || s.promotionalStart > s.promotionalEnd))) return '限时售价需设置非负价格和有效起止日期。';
    if (!Number.isInteger(draft.reminderDays) || draft.reminderDays < 1) return '到期提前提醒天数必须为正整数。';
  }
  function drawSales() {
    dialog.querySelector('[data-sales]')!.innerHTML = draft.sales.map((s, i) => { const p = s.id + '-'; return `<section class="loyalty-section"><div class="loyalty-toolbar"><h3>售卖规则 ${i + 1}</h3>${i ? button('移除', 'remove-sale', `data-id="${s.id}"`) : ''}</div>${checkbox(p + 'enabled', '启用此规则', s.enabled)}<div class="loyalty-grid">${field('规则名称 *', input(p + 'name', s.name, 'text', 'maxlength="30"'))}${field('有效天数 *', input(p + 'days', String(s.days), 'number', 'min="1" step="1"'))}${field('售价（美元）*', input(p + 'price', String(s.price), 'number', 'min="0" step="0.01"'))}${field('限时售价（美元）', input(p + 'promotionalPrice', s.promotionalPrice === null ? '' : String(s.promotionalPrice), 'number', 'min="0" step="0.01"'))}${field('限价开始日期', input(p + 'promotionalStart', s.promotionalStart, 'date'))}${field('限价结束日期', input(p + 'promotionalEnd', s.promotionalEnd, 'date'))}</div><h3>购买赠礼</h3>${rewardFields(ctx, s.reward, p)}</section>`; }).join('');
    dialog.querySelectorAll<HTMLElement>('[data-loyalty-action=remove-sale]').forEach(el => el.addEventListener('click', () => { try { readSales(new FormData(form)); draft.sales = draft.sales.filter(s => s.id !== el.dataset.id); drawSales(); } catch (error) { errorIn(form, (error as Error).message); } }));
  }
  function showStep() {
    setCurrentStep(dialog, step);
    dialog.querySelectorAll<HTMLElement>('[data-paid-step]').forEach(el => el.hidden = Number(el.dataset.paidStep) !== step);
    (dialog.querySelector('[data-loyalty-action=previous]') as HTMLElement).hidden = step === 0;
    (dialog.querySelector('[data-loyalty-action=next]') as HTMLElement).hidden = step === 3;
    (dialog.querySelector('button[type=submit]') as HTMLElement).hidden = step !== 3;
    if (step === 3) {
      const data = new FormData(form);
      dialog.querySelector('[data-paid-review]')!.innerHTML = `<div class="loyalty-grid">${field('名称', `<div>${esc(value(data, 'name'))}</div>`)}${field('上架时间（夏威夷）', `<div>${esc(value(data, 'start'))}</div>`)}${field('适用门店', `<div>${esc(allValues(data, 'storeIds').map(id => ctx.stores.find(s => s.id === id)?.name || id).join('、'))}</div>`)}</div><h3>售卖规则</h3>${table(['名称', '有效天数', '售价'], draft.sales.map(s => [esc(value(data, s.id + '-name')), esc(value(data, s.id + '-days')), esc(value(data, s.id + '-price'))]))}`;
    }
  }
  dialog.querySelector('[data-loyalty-action=add-sale]')!.addEventListener('click', () => { try { readSales(new FormData(form)); draft.sales.push(newSale()); drawSales(); } catch (error) { errorIn(form, (error as Error).message); } });
  dialog.querySelector('[data-loyalty-action=next]')!.addEventListener('click', () => { step = Math.min(3, step + 1); showStep(); });
  dialog.querySelector('[data-loyalty-action=previous]')!.addEventListener('click', () => { step = Math.max(0, step - 1); showStep(); });
  drawSales(); showStep(); bindImageFields(ctx, dialog); bindRichFields(dialog, !ctx.canEdit);
}

export function createPaidPlansView(ctx: LoyaltyContext): LoyaltyView {
  let query = '', status = '', from = '', to = '';
  const storeName = (id: string) => ctx.stores.find(s => s.id === id)?.name || id;
  const prices = (values: number[]) => [...new Set(values)].map(value => money(value)).join('、') || '—';
  const dateFilter = () => {
    const dialog = openDialog(ctx, '创建时间', `<div class="loyalty-grid">${field('开始日期', input('from', from, 'date'))}${field('结束日期', input('to', to, 'date'))}</div>`, (data, form) => {
      const start = value(data, 'from'), end = value(data, 'to');
      if (start && end && start > end) { errorIn(form, '开始日期不得晚于结束日期。'); return false; }
      from = start; to = end; ctx.draw(); return true;
    }, false, true);
    dialog.querySelector('button[type=submit]')!.textContent = '应用';
  };
  return {
    render: () => `<section class="loyalty-panel" data-mb-list="page"><div class="loyalty-toolbar" data-mb-list-toolbar><div class="loyalty-row loyalty-query">
      ${input('query', query, 'search', 'aria-label="权益会员名称" placeholder="权益会员名称或ID"')}${button('查询', 'query')}</div>
      ${ctx.canEdit ? button('创建权益会员', 'create', '', true) : ''}</div>
      <div class="loyalty-filters" data-mb-list-filters>
        ${select('status', [['', '全部状态'], ...['待上架', '已上架', '已下架', '已结束'].map(name => [name, name] as const)], status, 'aria-label="权益会员状态"')}
        ${button(from || to ? [from, to].filter(Boolean).join(' – ') : '创建时间', 'dates', `data-mb-list-filter="${from || to ? 'active' : ''}" aria-label="创建时间"`)}${button('重置', 'reset')}
      </div>${table(['权益会员名称', '权益会员 ID', '状态', '上架时间', '下架时间', '售卖门店', '售价', '优惠价', '创建时间', '操作'],
        ctx.state.paidPlans.filter(plan => (!query || plan.name.includes(query) || plan.id === query) && (!status || paidPlanStatus(plan) === status) &&
          (!from || dateKey(plan.createdAt) >= from) && (!to || dateKey(plan.createdAt) <= to)).map(plan => {
          const current = paidPlanStatus(plan);
          return [`<button type="button" class="loyalty-link" data-loyalty-action="detail" data-id="${esc(plan.id)}">${esc(plan.name)}</button>`, esc(plan.id),
            statusBadge(current, current === '已上架' ? 'success' : current === '待上架' ? 'warning' : 'neutral'), esc(hawaiiInput(plan.start).replace('T', ' ')),
            esc(plan.end ? hawaiiInput(plan.end).replace('T', ' ') : '长期有效'), esc(plan.storeIds.map(storeName).join('、')),
            esc(prices(plan.sales.map(sale => sale.price))), esc(prices(plan.sales.flatMap(sale => sale.promotionalPrice === null ? [] : [sale.promotionalPrice]))),
            esc(dateText(plan.createdAt)), ctx.canEdit ? button('编辑', 'edit', `data-id="${esc(plan.id)}"`) + button('复制', 'copy', `data-id="${esc(plan.id)}"`) +
            button(plan.stopped ? '上架' : '下架', 'toggle', `data-id="${esc(plan.id)}"`) + button('删除', 'delete', `data-id="${esc(plan.id)}"`) : '只读'];
        }), '没有符合条件的权益会员配置')}</section>`,
    bind() {
      ctx.root.querySelector<HTMLSelectElement>('[name=status]')!.addEventListener('change', event => { status = (event.target as HTMLSelectElement).value; ctx.draw(); });
      ctx.root.querySelectorAll<HTMLElement>('[data-loyalty-action]').forEach(el => el.addEventListener('click', () => {
      const action = el.dataset.loyaltyAction, p = ctx.state.paidPlans.find(p => p.id === el.dataset.id);
      if (action === 'query') { query = ctx.root.querySelector<HTMLInputElement>('[name=query]')!.value.trim(); status = ctx.root.querySelector<HTMLSelectElement>('[name=status]')!.value; ctx.draw(); }
      if (action === 'reset') { query = status = from = to = ''; ctx.draw(); }
      if (action === 'dates') dateFilter();
      if (action === 'detail' && p) openDialog(ctx, '权益会员详情', `<div class="loyalty-grid">${[['名称', p.name], ['状态', paidPlanStatus(p)], ['开始（夏威夷）', hawaiiInput(p.start)], ['结束（夏威夷）', p.end ? hawaiiInput(p.end) : '长期有效'], ['渠道', p.channels.join('、')], ['售卖门店', p.storeIds.map(storeName).join('、')]].map(([k, v]) => field(k, `<div class="loyalty-long-text">${esc(v)}</div>`)).join('')}</div><section class="loyalty-section"><h3>权益详情</h3><div class="loyalty-long-text">${sanitizeRichHtml(p.details)}</div><h3>条款</h3><div class="loyalty-long-text">${sanitizeRichHtml(p.terms)}</div></section><section class="loyalty-section"><h3>售卖规则</h3>${table(['名称', '有效天数', '售价', '状态'], p.sales.map(s => [esc(s.name), esc(s.days), money(s.price), s.enabled ? '启用' : '停用']))}</section>`, undefined, true);
      if (!ctx.canEdit) return;
      if (action === 'create') paidPlanEditor(ctx);
      if (action === 'edit' && p) paidPlanEditor(ctx, p);
      if (action === 'copy' && p) ctx.save(state => { state.paidPlans.push({ ...structuredClone(p), id: newId(), name: p.name.slice(0, 25) + ' copy', stopped: true, createdAt: now(), updatedAt: now() }); }, '配置已复制，副本保持下架。');
      if (action === 'toggle' && p) openDialog(ctx, p.stopped ? '上架权益会员' : '下架权益会员', `<p>配置：${esc(p.name)}。${p.stopped ? '上架后按配置时间开放售卖。' : '下架不影响已有会员权益。'}</p>`, () => ctx.save(state => { const target = state.paidPlans.find(v => v.id === p.id)!; target.stopped = !p.stopped; target.updatedAt = now(); }, '上架状态已更新。'));
      if (action === 'delete' && p) openDialog(ctx, '删除权益会员配置', `<p>确定删除“${esc(p.name)}”？已有会员权益时不可删除。</p>`, () => ctx.save(state => { if (state.paidCards.some(c => c.planId === p.id)) throw Error('配置已有会员权益，不能删除。'); state.paidPlans = state.paidPlans.filter(v => v.id !== p.id); }, '配置已删除。'));
    })); },
  };
}

export function createPaidCardsView(ctx: LoyaltyContext): LoyaltyView {
  const labels = { pending: '待生效', active: '有效', expired: '已过期', cancelled: '已取消' };
  const cardStatus = (card: LoyaltyContext['state']['paidCards'][number]): keyof typeof labels =>
    card.status === 'cancelled' ? 'cancelled' : card.status === 'expired' || card.end <= now() ? 'expired' : card.start > now() ? 'pending' : 'active';
  let query = '', status = '', searchBy = 'member-id';

  function findMember(phone: string): Member | undefined {
    const digits = phone.replace(/[^0-9]/g, '');
    if (digits.length < 7) return;
    return ctx.state.members.find(member => {
      const stored = member.phone.replace(/[^0-9]/g, '');
      return stored === digits || digits.length === 10 && stored === '1' + digits;
    });
  }

  function lookupPhone(dialog: HTMLDialogElement, result: (member?: Member) => void) {
    const form = dialog.querySelector('form')!;
    const control = form.querySelector<HTMLInputElement>('[name=phone]')!;
    const output = form.querySelector('[data-paid-lookup]')!;
    const queryMember = () => {
      const match = findMember(control.value);
      output.textContent = match ? (match.firstName + ' ' + match.lastName).trim() + ' · ' + match.phone : '当前门店范围内未找到该会员。';
      errorIn(form, '');
      result(match);
    };
    control.addEventListener('input', () => { output.textContent = ''; result(); });
    form.querySelector('[data-loyalty-action=lookup]')!.addEventListener('click', queryMember);
    control.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); queryMember(); } });
  }

  const lookup = `<div class="loyalty-filters">${field('手机号 *', input('phone', '', 'tel', 'required maxlength="20"'))}${button('查询会员', 'lookup')}</div><p data-paid-lookup role="status"></p>`;

  function grantCard() {
    let member: Member | undefined;
    const scopedPlans = ctx.state.paidPlans.filter(plan => plan.storeIds.some(storeId => ctx.stores.some(store => store.id === storeId)));
    const requestId = newId();
    const dialog = openDialog(ctx, '创建权益会员', `<section class="loyalty-section">${lookup}</section><section class="loyalty-section">
      <div class="loyalty-grid">
        ${field('权益会员名称 *', select('planId', [['', '请选择权益会员方案'], ...scopedPlans.map(plan => [plan.id, plan.name + '（' + paidPlanStatus(plan) + '）'] as const)], '', 'required'))}
        ${field('生效时间 *', input('start', '', 'datetime-local', 'required'))}
        ${field('过期时间 *', input('end', '', 'datetime-local', 'required'))}
      </div>${field('备注 *', textarea('remark', '', 500))}</section>`, (data, form) => {
      if (!member || member.id !== findMember(value(data, 'phone'))?.id) { errorIn(form, '请先查询并确认会员。'); return false; }
      const start = new Date(value(data, 'start')), end = new Date(value(data, 'end'));
      if (!Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) || end <= start) { errorIn(form, '过期时间必须晚于生效时间。'); return false; }
      if (!value(data, 'remark')) { errorIn(form, '请填写备注。'); return false; }
      return ctx.grantPaidCard({ id: requestId, memberId: member.id, planId: value(data, 'planId'), start: start.toISOString(), end: end.toISOString(), remark: value(data, 'remark') });
    });
    dialog.querySelector('button[type=submit]')!.textContent = '确定';
    lookupPhone(dialog, match => { member = match; });
  }

  function lookupMember() {
    const dialog = openDialog(ctx, '修改会员资料', lookup + button('编辑资料', 'open-member', 'disabled', true));
    const edit = dialog.querySelector<HTMLButtonElement>('[data-loyalty-action=open-member]')!;
    let member: Member | undefined;
    lookupPhone(dialog, match => { member = match; edit.disabled = !match; });
    edit.addEventListener('click', () => { if (member) memberEditor(ctx, member); });
  }

  function cardDetails(card: PaidCard) {
    const plan = ctx.state.paidPlans.find(row => row.id === card.planId);
    const member = ctx.state.members.find(row => row.id === card.memberId);
    const content = [['权益会员名称', plan?.name], ['用户 ID', card.memberId], ['手机号', member?.phone],
      ['状态', labels[cardStatus(card)]], ['生效时间', dateText(card.start)], ['过期时间', dateText(card.end)],
      ['购买次数', card.purchaseCount?.toString()], ['备注', card.remark]];
    openDialog(ctx, '权益会员记录', `<div class="loyalty-grid">${content.map(([label, value]) => field(label!, `<div class="loyalty-long-text">${esc(value || '—')}</div>`)).join('')}</div>`);
  }

  return {
    render() {
      const records = ctx.state.paidCards.flatMap(card => {
        const member = ctx.state.members.find(m => m.id === card.memberId);
        const plan = ctx.state.paidPlans.find(p => p.id === card.planId);
        const current = cardStatus(card);
        const target = searchBy === 'phone' ? member?.phone : searchBy === 'name' ? (member?.firstName || '') + ' ' + (member?.lastName || '') : searchBy === 'plan' ? plan?.name : card.memberId;
        const match = !query || (target || '').toLowerCase().includes(query.toLowerCase());
        if (!match || status && current !== status) return [];
        return [[esc(card.memberId), esc(member?.phone || '—'), esc(member ? (member.firstName + ' ' + member.lastName).trim() : '—'), esc(member?.birthday || '—'),
          esc(plan?.name || '—'), esc(card.planId), statusBadge(labels[current], current === 'active' ? 'success' : current === 'pending' ? 'warning' : 'neutral'),
          esc(dateText(card.start)), esc(dateText(card.end)), esc(card.purchaseCount ?? '—'), esc(dateText(card.createdAt)),
          button('查看', 'card-details', `data-id="${esc(card.id)}"`) + (ctx.canEdit && member ? button('修改会员资料', 'member', `data-id="${esc(member.id)}"`) : '')]];
      });
      return `<section class="loyalty-panel" data-mb-list="page"><div class="loyalty-toolbar" data-mb-list-toolbar><div class="loyalty-row loyalty-query">
        ${select('searchBy', [['member-id', '用户 ID'], ['phone', '手机号'], ['name', '会员姓名'], ['plan', '权益会员名称']], searchBy, 'aria-label="搜索类型"')}
        ${input('query', query, 'search', 'aria-label="搜索权益会员" placeholder="按所选类型搜索"')}
        ${select('status', [['', '全部状态'], ...Object.entries(labels)], status, 'aria-label="会员权益状态"')}${button('查询', 'query')}${button('重置', 'reset')}
      </div>${ctx.canEdit ? '<div class="loyalty-actions">' + button('修改会员资料', 'lookup-member') + button('创建权益会员', 'create', '', true) + '</div>' : ''}</div>
      ${table(['用户 ID', '手机号', '会员姓名', '生日', '权益会员名称', '权益会员 ID', '状态', '生效时间', '过期时间', '购买次数', '创建时间', '操作'], records, '暂无匹配的权益会员')}
      <span class="loyalty-muted">共 ${records.length} 条</span></section>`;
    },
    bind() {
      ctx.root.querySelector<HTMLSelectElement>('[name=status]')!.addEventListener('change', event => { status = (event.target as HTMLSelectElement).value; ctx.draw(); });
      ctx.root.querySelectorAll<HTMLElement>('[data-loyalty-action]').forEach(element => element.addEventListener('click', () => {
        const action = element.dataset.loyaltyAction;
        if (action === 'query') { query = ctx.root.querySelector<HTMLInputElement>('[name=query]')!.value.trim(); searchBy = ctx.root.querySelector<HTMLSelectElement>('[name=searchBy]')!.value; ctx.draw(); }
        if (action === 'reset') { query = status = ''; ctx.draw(); }
        if (action === 'create' && ctx.canEdit) grantCard();
        if (action === 'lookup-member' && ctx.canEdit) lookupMember();
        if (action === 'card-details') {
          const card = ctx.state.paidCards.find(row => row.id === element.dataset.id);
          if (card) cardDetails(card);
        }
        if (action === 'member' && ctx.canEdit) {
          const member = ctx.state.members.find(m => m.id === element.dataset.id);
          if (member) memberEditor(ctx, member);
        }
      }));
    },
  };
}
