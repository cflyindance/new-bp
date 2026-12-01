import { mergeStoreScope } from './ui';
import { bindBrandMenuStructurePicker, emptyBrandMenuStructureByLine, readBrandMenuStructureByLineFromPicker, renderBrandMenuStructurePickerHtml, selectedBrandMenuDishesByLine } from '../config/brand-menu-structure-picker-ui';
import { channels, newId, now, orderTypes, pricePayments, priceStatus, priceStatusLabels, type PricePlan } from './domain';
import type { LoyaltyView } from './members';
import { allValues, button, checkbox, checked, choices, errorIn, esc, field, input, num, openDialog, select, dateKey, dateText, money, setCurrentStep, statusBadge, stepSummary, table, textarea, value, type LoyaltyContext } from './ui';
const weekdays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const discountNames = { percent: '减折扣', subtract: '减金额', fixed: '固定价' } as const;

export function createMemberPricesView(ctx: LoyaltyContext): LoyaltyView {
  let query = '', status = '', start = '', end = '';
  let stores: string[] = [];
  let page = 1;
  const pageSize = 20;
  const storeName = (id: string) => ctx.stores.find(store => store.id === id)?.name ?? id;
  const planStatus = (plan: PricePlan) => priceStatus(plan, dateKey(now()));
  const badge = (plan: PricePlan) => {
    const current = planStatus(plan);
    return statusBadge(priceStatusLabels[current], current === 'running' ? 'success' : current === 'scheduled' || current === 'draft' ? 'warning' : 'neutral');
  };

  function dateFilter() {
    const dialog = openDialog(ctx, '活动日期', `<div class="loyalty-grid">${field('开始日期', input('from', start, 'date'))}${field('结束日期', input('to', end, 'date'))}</div>`, (data, form) => {
      const from = value(data, 'from'), to = value(data, 'to');
      if (from && to && from > to) { errorIn(form, '开始日期不得晚于结束日期。'); return false; }
      start = from; end = to; page = 1; ctx.draw(); return true;
    }, false, true);
    dialog.querySelector('button[type=submit]')!.textContent = '应用';
  }

  function storeFilter() {
    const dialog = openDialog(ctx, '参与门店', `<div class="loyalty-choices">${ctx.stores.map(store => checkbox('stores', store.name, stores.includes(store.id), store.id)).join('')}</div>`, data => {
      stores = allValues(data, 'stores'); page = 1; ctx.draw(); return true;
    }, false, true);
    dialog.querySelector('button[type=submit]')!.textContent = '应用';
  }

  function details(plan: PricePlan) {
    const rows = ctx.stores.flatMap(store => {
      const config = plan.storeProducts[store.id];
      if (!config) return [];
      return selectedBrandMenuDishesByLine(config.selection).map(dish => {
        const rule = config.prices[dish.lineId + ':' + dish.dishId];
        return [esc(store.name), esc(dish.lineName), esc(dish.dishName), esc(rule?.specification || '—'),
          rule?.originalPrice === undefined ? '—' : money(rule.originalPrice), rule ? discountNames[rule.mode] : '—',
          rule ? rule.mode === 'percent' ? esc(rule.value) + '%' : money(rule.value) : '—'];
      });
    });
    const describe = (label: string, text: string) => field(label, `<div class="loyalty-long-text">${esc(text || '—')}</div>`);
    const info = `<section class="loyalty-section"><h3>基本信息</h3><div class="loyalty-grid">
      ${describe('名称', plan.name)}${describe('详情', plan.description)}
      ${describe('活动标签（英语）', plan.labelEn)}${describe('活动标签（中文）', plan.labelZh)}
    </div></section>
    <section class="loyalty-section"><h3>商品价格规则</h3>
      ${table(['门店', '点餐渠道', '商品名称', '规格', '原价', '优惠方式', '优惠值'], rows, '当前可访问门店暂无定价商品')}
      <div class="loyalty-grid">${describe('商品来源', '门店本地菜单')}
      ${describe('参与门店', plan.storeIds.map(storeName).join('、'))}
      ${describe('商品子菜／小料计价规则', plan.includeAddons ? '子菜和小料参与优惠' : '子菜和小料不参与优惠')}</div>
    </section>
    <section class="loyalty-section"><h3>使用范围</h3><div class="loyalty-grid">
      ${describe('有效周期', plan.cycle === 'daily' ? '每天' : (plan.cycle === 'weekly' ? '每周 ' + plan.cycleDays.map(day => weekdays[Number(day)]).join('、') : '每月 ' + plan.cycleDays.join('、') + ' 日'))}
      ${describe('有效时段', plan.from && plan.to ? plan.from + ' – ' + plan.to : '全天')}
      ${describe('适用渠道', plan.channels.join('、'))}${describe('订单类型', plan.orderTypes.join('、'))}
      ${describe('支付方式', (plan.payments ?? pricePayments).join('、'))}${describe('适用会员', plan.audience === 'paid' ? '权益会员' : '全部会员')}
      ${describe('每日个人参与上限', plan.dailyLimit === null ? '不限' : String(plan.dailyLimit))}
      ${describe('可共用权益', plan.stack ? '会员权益价' : '无')}
    </div></section>`;
    const dialog = openDialog(ctx, '会员价详情', `<section class="loyalty-section">
      <div class="loyalty-toolbar"><div class="loyalty-row"><h2>${esc(plan.name)}</h2>${badge(plan)}</div>${ctx.canEdit ? button('编辑会员价', 'edit-detail') : ''}</div>
      <div class="loyalty-grid"><div class="loyalty-field"><span>活动 ID</span><div class="loyalty-row"><span class="loyalty-long-text">${esc(plan.id)}</span>${button('复制活动 ID', 'copy-price-id', 'class="loyalty-link"')}<span data-price-copy-status class="loyalty-muted" role="status"></span></div></div>${describe('活动类型', '会员价')}${describe('开始日期', plan.start)}${describe('结束日期', plan.end)}</div>
    </section><div class="loyalty-tabs" role="tablist"><button type="button" role="tab" data-price-tab="rules" aria-selected="true">详情</button><button type="button" role="tab" data-price-tab="data" aria-selected="false">活动数据</button></div>
    <div data-price-detail role="tabpanel">${info}</div>`, undefined, true);
    dialog.querySelector('[data-loyalty-action=edit-detail]')?.addEventListener('click', () => edit(plan));
    dialog.querySelector('[data-loyalty-action=copy-price-id]')!.addEventListener('click', async () => {
      const status = dialog.querySelector('[data-price-copy-status]')!;
      try {
        await navigator.clipboard.writeText(plan.id);
        status.textContent = '已复制';
      } catch {
        status.textContent = '复制失败，可选择 ID 文本复制。';
      }
    });
    const detail = dialog.querySelector<HTMLElement>('[data-price-detail]')!;
    const until = dateKey(now());
    const since = dateKey(new Date(Date.now() - 30 * 86400000).toISOString());
    let store = '', from = since, to = until;
    function paintData() {
      const usage = ctx.state.priceUsages.filter(row => row.planId === plan.id && (!store || row.storeId === store) && (!from || dateKey(row.createdAt) >= from) && (!to || dateKey(row.createdAt) <= to));
      const cards = [
        ['总记录数', String(usage.length)],
        ['参与会员数', String(new Set(usage.map(row => row.memberId)).size)],
        ['总折扣金额', money(usage.reduce((sum, row) => sum + row.discountCents, 0) / 100)],
      ];
      detail.innerHTML = `<section class="loyalty-section"><h3>活动概览</h3><div class="loyalty-cards">${cards.map(([label, result]) => `<article class="loyalty-card"><span>${label}</span><strong>${result}</strong></article>`).join('')}</div></section>
      <section class="loyalty-section"><h3>活动明细</h3><div class="loyalty-filters">
        ${field('适用门店', select('usageStore', [['', '全部门店'], ...ctx.stores.filter(s => plan.storeIds.includes(s.id)).map(s => [s.id, s.name] as const)], store))}
        ${field('开始日期', input('usageFrom', from, 'date'))}${field('结束日期', input('usageTo', to, 'date'))}
        ${button('查询', 'query-usage')}${button('重置', 'reset')}
      </div>${table(['门店', 'MID', '点餐渠道', '订单ID', '下单时间', '折扣金额'], usage.map(row => [esc(storeName(row.storeId)), esc(row.storeId), esc(row.channel), esc(row.orderId), esc(dateText(row.createdAt)), money(row.discountCents / 100)]), '当前查询范围无成交记录')}</section>`;
      detail.querySelector('[data-loyalty-action=query-usage]')!.addEventListener('click', () => {
        const form = detail.closest('form')!;
        const data = new FormData(form);
        const nextFrom = value(data, 'usageFrom'), nextTo = value(data, 'usageTo');
        if (nextFrom && nextTo && nextFrom > nextTo) { errorIn(form, '开始日期不得晚于结束日期。'); return; }
        errorIn(form, '');
        from = nextFrom; to = nextTo; store = value(data, 'usageStore'); paintData();
      });
      detail.querySelector('[data-loyalty-action=reset]')!.addEventListener('click', () => { errorIn(detail.closest('form')!, ''); from = since; to = until; store = ''; paintData(); });
    }
    dialog.querySelectorAll<HTMLButtonElement>('[data-price-tab]').forEach(tab => tab.addEventListener('click', () => {
      dialog.querySelectorAll('[data-price-tab]').forEach(other => other.setAttribute('aria-selected', String(other === tab)));
      errorIn(detail.closest('form')!, '');
      if (tab.dataset.priceTab === 'data') paintData(); else detail.innerHTML = info;
    }));
  }

  function edit(original?: PricePlan) {
    const draft: PricePlan = original ? structuredClone(original) : { id: newId(), name: '', description: '', labelEn: '', labelZh: '', storeProducts: {}, cycle: 'daily', cycleDays: [], from: '', to: '', includeAddons: false, start: '', end: '', storeIds: ctx.stores.map(s => s.id), channels: channels.filter(c => c !== 'Scan To Order'), orderTypes: [...orderTypes], payments: [...pricePayments], audience: 'all', dailyLimit: null, stack: true, status: 'draft', createdAt: now(), updatedAt: now() };
    let productStore = ctx.stores.find(store => draft.storeProducts[store.id])?.id || ctx.stores[0]?.id || '', publish = false, step = 0;
    const dialog = openDialog(ctx, original ? '编辑会员价' : '创建会员价', `${stepSummary(['基本信息', '商品价格规则', '使用范围'])}<section class="loyalty-section" data-price-step="0"><h3>基本信息</h3><div class="loyalty-grid">${field('名称 *', input('name', draft.name, 'text', 'required maxlength="200"'))}${field('活动标签（English）*', input('labelEn', draft.labelEn, 'text', 'required maxlength="50"'))}${field('活动标签（中文）*', input('labelZh', draft.labelZh, 'text', 'required maxlength="50"'))}</div>${field('详情', textarea('description', draft.description, 400))}</section><section class="loyalty-section" data-price-step="1"><h3>商品与会员价</h3>${field('选择门店', select('productStore', ctx.stores.map(s => [s.id, s.name] as [string, string]), productStore))}<div data-price-products></div>${checkbox('includeAddons', '子菜和小料参与优惠', draft.includeAddons)}</section><section class="loyalty-section" data-price-step="2"><h3>活动时间</h3><div class="loyalty-grid">${field('开始日期 *', input('start', draft.start, 'date', 'required'))}${field('结束日期 *', input('end', draft.end, 'date', 'required'))}${field('有效周期', select('cycle', [['daily', '每天'], ['weekly', '每周'], ['monthly', '每月']], draft.cycle))}<div data-price-cycle-days></div>${field('开始时间', input('from', draft.from, 'time'))}${field('结束时间', input('to', draft.to, 'time'))}</div><h3>参与门店</h3><div class="loyalty-choices">${ctx.stores.map(s => checkbox('storeIds', s.name, draft.storeIds.includes(s.id), s.id)).join('')}</div></section><section class="loyalty-section" data-price-step="2"><h3>适用渠道</h3>${choices('channels', channels.filter(c => c !== 'Scan To Order'), draft.channels)}<h3>订单类型</h3>${choices('orderTypes', orderTypes, draft.orderTypes)}<h3>支付方式</h3>${choices('payments', pricePayments, draft.payments ?? pricePayments)}<div class="loyalty-grid">${field('适用会员', select('audience', [['all', '全部会员'], ['paid', '权益会员']], draft.audience))}${field('每日个人参与上限', input('dailyLimit', draft.dailyLimit === null ? '' : String(draft.dailyLimit), 'number', 'min="1" step="1"'), '留空为不限。')}</div>${checkbox('stack', '可与会员权益价共用', draft.stack)}</section><div class="loyalty-step-actions">${button('上一步', 'previous')}${button('下一步', 'next', '', true)}${button('提交', 'publish', '', true)}</div>`, (data, form) => {
      readProducts();
      Object.assign(draft, { name: value(data, 'name'), labelEn: value(data, 'labelEn'), labelZh: value(data, 'labelZh'), description: value(data, 'description'), includeAddons: checked(data, 'includeAddons'), start: value(data, 'start'), end: value(data, 'end'), cycle: value(data, 'cycle'), cycleDays: allValues(data, 'cycleDays'), from: value(data, 'from'), to: value(data, 'to'), storeIds: mergeStoreScope(ctx, draft.storeIds, allValues(data, 'storeIds')), channels: allValues(data, 'channels'), orderTypes: allValues(data, 'orderTypes'), payments: allValues(data, 'payments'), audience: value(data, 'audience'), dailyLimit: value(data, 'dailyLimit') ? num(data, 'dailyLimit') : null, stack: checked(data, 'stack'), updatedAt: now() });
      if (draft.start > draft.end) { errorIn(form, '开始日期不得晚于结束日期。'); return false; }
      if (!draft.storeIds.length || !draft.channels.length || !draft.orderTypes.length || !draft.payments?.length) { showStep(2); errorIn(form, '门店、渠道、订单类型和支付方式均需至少选择一项。'); return false; }
      if (draft.cycle !== 'daily' && (!draft.cycleDays.length || draft.cycleDays.some(v => !/^\d+$/.test(v) || Number(v) < (draft.cycle === 'weekly' ? 0 : 1) || Number(v) > (draft.cycle === 'weekly' ? 6 : 31)))) { errorIn(form, '请选择有效的周期日期。'); return false; }
      if ((draft.from || draft.to) && (!draft.from || !draft.to || draft.from === draft.to)) { errorIn(form, '指定时段需设置不同的起止时间。'); return false; }
      if (!draft.storeIds.some(id => selectedBrandMenuDishesByLine(draft.storeProducts[id]?.selection ?? emptyBrandMenuStructureByLine()).length)) { errorIn(form, '至少为一家参与门店添加商品。'); return false; }
      for (const id of draft.storeIds) {
        const config = draft.storeProducts[id]; if (!config) continue;
        for (const p of selectedBrandMenuDishesByLine(config.selection)) { const price = config.prices[p.lineId + ':' + p.dishId]; if (!price || !Number.isFinite(price.value) || price.value < 0 || price.mode !== 'fixed' && price.value === 0 || price.mode === 'percent' && price.value > 100) { errorIn(form, '请完整设置每项商品优惠值，减免比例需大于0且不超过100%。'); return false; } }
      }
      if (publish) draft.status = 'active';
      return ctx.save(state => { const i = state.pricePlans.findIndex(p => p.id === draft.id); if (i < 0) state.pricePlans.push(draft); else state.pricePlans[i] = draft; }, publish ? '会员价已提交。' : '会员价草稿已保存。');
    }, true);
    dialog.querySelector('button[type=submit]')!.textContent = original?.status === 'active' ? '保存' : '保存为草稿';
    function config() { return draft.storeProducts[productStore] ??= { selection: emptyBrandMenuStructureByLine(), prices: {} }; }
    function readPrices() {
      dialog.querySelectorAll<HTMLElement>('[data-price-id]').forEach(el => { const id = el.dataset.priceId!; config().prices[id] = { ...config().prices[id], mode: el.querySelector<HTMLSelectElement>('[data-mode]')!.value as 'percent' | 'subtract' | 'fixed', value: el.querySelector<HTMLInputElement>('[data-value]')!.value === '' ? NaN : Number(el.querySelector<HTMLInputElement>('[data-value]')!.value) }; });
    }
    function readProducts() { if (!productStore) return; readPrices(); const picker = dialog.querySelector<HTMLElement>('[data-brand-menu-structure-picker]'); if (picker) config().selection = readBrandMenuStructureByLineFromPicker(picker); }
    function prices() { return table(['产线', '商品', '优惠方式与值', '单位'], selectedBrandMenuDishesByLine(config().selection).map(p => { const id = p.lineId + ':' + p.dishId, rule = config().prices[id]; return [esc(p.lineName), esc(p.dishName), `<div data-price-id="${id}">${select('priceMode', [['percent', '减折扣（% off）'], ['subtract', '减金额'], ['fixed', '固定价']], rule?.mode || 'percent', 'data-mode aria-label="优惠方式"')}${input('priceValue', rule && Number.isFinite(rule.value) ? String(rule.value) : '', 'number', 'data-value aria-label="优惠值" min="0" step="0.01"')}</div>`, rule?.mode === 'percent' ? '%' : '美元']; })); }
    function paintProducts() {
      if (!productStore) { dialog.querySelector('[data-price-products]')!.innerHTML = '<p>当前范围内无门店，无法配置会员价。</p>'; return; }
      dialog.querySelector('[data-price-products]')!.innerHTML = renderBrandMenuStructurePickerHtml([], undefined, undefined, { enableLines: true, searchable: true, selectionByLine: config().selection }) + '<div data-price-rows>' + prices() + '</div>';
      const picker = dialog.querySelector<HTMLElement>('[data-brand-menu-structure-picker]')!; bindBrandMenuStructurePicker(picker);
      picker.addEventListener('change', () => { readPrices(); config().selection = readBrandMenuStructureByLineFromPicker(picker); dialog.querySelector('[data-price-rows]')!.innerHTML = prices(); });
    }
    dialog.querySelector('[name=productStore]')!.addEventListener('change', e => { readProducts(); productStore = (e.target as HTMLSelectElement).value; paintProducts(); });
    dialog.querySelector('[data-loyalty-action=publish]')!.addEventListener('click', () => { publish = true; dialog.querySelector('form')!.requestSubmit(); publish = false; });
    const cycleDays = () => {
      const cycle = dialog.querySelector<HTMLSelectElement>('[name=cycle]')!.value;
      const labels = cycle === 'weekly' ? ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] : Array.from({ length: 31 }, (_, i) => String(i + 1) + '日');
      dialog.querySelector('[data-price-cycle-days]')!.innerHTML = cycle === 'daily' ? '' : `<div class="loyalty-choices">${labels.map((label, i) => checkbox('cycleDays', label, draft.cycleDays.includes(String(cycle === 'weekly' ? i : i + 1)), String(cycle === 'weekly' ? i : i + 1))).join('')}</div>`;
    };
    dialog.querySelector('[name=cycle]')!.addEventListener('change', cycleDays);
    function showStep(index: number) {
      step = index;
      setCurrentStep(dialog, step);
      dialog.querySelectorAll<HTMLElement>('[data-price-step]').forEach(panel => { panel.hidden = Number(panel.dataset.priceStep) !== step; });
      dialog.querySelector<HTMLButtonElement>('[data-loyalty-action=previous]')!.hidden = step === 0;
      dialog.querySelector<HTMLButtonElement>('[data-loyalty-action=next]')!.hidden = step === 2;
      dialog.querySelector<HTMLButtonElement>('[data-loyalty-action=publish]')!.hidden = step !== 2 || original?.status === 'active';
      dialog.querySelector('.loyalty-dialog-body')?.scrollTo(0, 0);
    }
    dialog.querySelector('[data-loyalty-action=previous]')!.addEventListener('click', () => showStep(step - 1));
    dialog.querySelector('[data-loyalty-action=next]')!.addEventListener('click', () => {
      if ([...dialog.querySelectorAll<HTMLInputElement | HTMLSelectElement>(`[data-price-step="${step}"] input, [data-price-step="${step}"] select`)].every(control => control.reportValidity())) showStep(step + 1);
    });
    dialog.querySelector('form')!.addEventListener('invalid', event => {
      const invalid = event.target as HTMLElement;
      const section = invalid.closest<HTMLElement>('[data-price-step]');
      const firstInvalid = dialog.querySelector('input:invalid, select:invalid, textarea:invalid');
      if (section && firstInvalid === invalid) showStep(Number(section.dataset.priceStep));
    }, true);
    paintProducts(); cycleDays(); showStep(0);
  }
  return {
    render: () => {
      const rows = ctx.state.pricePlans.filter(plan => (!query || plan.name.toLowerCase().includes(query.toLowerCase()))
        && (!status || planStatus(plan) === status) && (!start || !plan.end || plan.end >= start)
        && (!end || !plan.start || plan.start <= end) && (!stores.length || plan.storeIds.some(id => stores.includes(id))));
      const pages = Math.max(1, Math.ceil(rows.length / pageSize));
      page = Math.min(page, pages);
      return `<section class="loyalty-panel" data-mb-list="page"><div class="loyalty-toolbar" data-mb-list-toolbar><div class="loyalty-row loyalty-query">
        ${input('query', query, 'search', 'aria-label="会员价名称" placeholder="会员价名称"')}${button('查询', 'query')}
      </div>${ctx.canEdit ? button('创建会员价', 'create', '', true) : ''}</div>
      <div class="loyalty-filters" data-mb-list-filters>
        ${select('status', [['', '全部状态'], ...Object.entries(priceStatusLabels)], status, 'aria-label="会员价状态"')}
        ${button(start || end ? [start, end].filter(Boolean).join(' – ') : '活动日期', 'dates', `data-mb-list-filter="${start || end ? 'active' : ''}" aria-label="活动日期"`)}
        ${button(stores.length ? '参与门店 · ' + stores.length : '参与门店', 'stores', `data-mb-list-filter="${stores.length ? 'active' : ''}" aria-label="参与门店"`)}
        ${button('重置', 'reset')}
      </div>${table(['名称', '开始日期', '结束日期', '状态', '操作'], rows.slice((page - 1) * pageSize, page * pageSize).map(plan => [
        `<button class="loyalty-link" type="button" data-loyalty-action="detail" data-id="${esc(plan.id)}">${esc(plan.name)}</button>`,
        esc(plan.start), esc(plan.end), badge(plan),
        ctx.canEdit ? button('编辑', 'edit', `data-id="${esc(plan.id)}"`) + button('复制', 'copy', `data-id="${esc(plan.id)}"`) +
          (plan.status === 'active' && planStatus(plan) !== 'completed' ? button('取消活动', 'stop', `data-id="${esc(plan.id)}"`) :
            plan.status === 'draft' ? button('删除', 'delete', `data-id="${esc(plan.id)}"`) : '') : '只读',
      ]), query || status || start || end || stores.length ? '没有符合条件的会员价' : '暂无会员价活动')}
      <div class="loyalty-pagination"><span>共 ${rows.length} 条</span><div class="loyalty-row">${button('上一页', 'prev-page', page <= 1 ? 'disabled' : '')}<span>${page} / ${pages}</span>${button('下一页', 'next-page', page >= pages ? 'disabled' : '')}</div></div></section>`;
    },
    bind() {
      ctx.root.querySelector<HTMLSelectElement>('[name=status]')?.addEventListener('change', event => {
        status = (event.target as HTMLSelectElement).value; page = 1; ctx.draw();
      });
      ctx.root.querySelectorAll<HTMLElement>('[data-loyalty-action]').forEach(el => el.addEventListener('click', () => {
      const action = el.dataset.loyaltyAction, p = ctx.state.pricePlans.find(p => p.id === el.dataset.id);
      if (action === 'query') { query = ctx.root.querySelector<HTMLInputElement>('[name=query]')!.value.trim(); page = 1; ctx.draw(); }
      if (action === 'reset') { query = ''; status = ''; start = ''; end = ''; stores = []; page = 1; ctx.draw(); }
      if (action === 'dates') dateFilter();
      if (action === 'stores') storeFilter();
      if (action === 'prev-page' || action === 'next-page') { page += action === 'prev-page' ? -1 : 1; ctx.draw(); }
      if (action === 'detail' && p) details(p);
      if (!ctx.canEdit) return;
      if (action === 'create') edit(); if (action === 'edit' && p) edit(p);
      if (action === 'copy' && p) ctx.save(state => { state.pricePlans.push({ ...structuredClone(p), id: newId(), name: p.name.slice(0, 195) + ' copy', status: 'draft', createdAt: now(), updatedAt: now() }); }, '会员价已复制为草稿。');
      if ((action === 'stop' || action === 'delete') && p) openDialog(ctx, action === 'stop' ? '取消会员价活动' : '删除会员价', `<p>活动：${esc(p.name)}</p>`, () => ctx.save(state => { if (action === 'stop') state.pricePlans.find(v => v.id === p.id)!.status = 'stopped'; else state.pricePlans = state.pricePlans.filter(v => v.id !== p.id); }));
    })); },
  };
}
