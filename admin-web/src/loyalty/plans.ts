import { mergeStoreScope } from './ui';
import { richField, bindRichFields, sanitizeRichHtml } from './rich-text';
import { imageField, bindImageFields } from './media-fields';
import { channels, newId, now, validatePoints, validateTiers, type Multiplier, type Tier, type TierSettings } from './domain';
import type { LoyaltyView } from './members';
import { allValues, button, checkbox, checked, choices, confirmWithin, dateKey, dateText, errorIn, esc, field, input, num, openDialog, select, statusBadge, table, textarea, value, type LoyaltyContext } from './ui';
const units = [['day', '天'], ['month', '月'], ['year', '年']] as const;
const rounding = [['floor', '向下取整'], ['ceil', '向上取整'], ['round', '四舍五入']] as const;
const storeChoices = (ctx: LoyaltyContext, selected: string[]) => `<div class="loyalty-choices">${ctx.stores.map(s => checkbox('storeIds', s.name, selected.includes(s.id), s.id)).join('')}</div>`;

export function createPlanView(ctx: LoyaltyContext): LoyaltyView {
  let preview: 'off' | 'signed-in' | 'signed-out' = 'off';
  function edit() {
    const p = ctx.state.plan;
    const dialog = openDialog(ctx, '会员设置', `<section class="loyalty-section"><h3>会员计划</h3><div class="loyalty-grid">${field('内部名称 *', input('name', p.name, 'text', 'required maxlength="100"'))}${field('展示名称（English）*', input('displayEn', p.displayEn, 'text', 'required maxlength="100"'))}${field('展示名称（中文）', input('displayZh', p.displayZh, 'text', 'maxlength="100"'))}${field('主题颜色', input('theme', p.theme, 'color'))}</div></section><section class="loyalty-section">${imageField('bannerUrl', p.bannerUrl || '', '会员计划横幅（建议480×360）', 1)}<h3>会员权益</h3><div class="loyalty-grid">${richField('English', 'detailsEn', p.detailsEn, 5000)}${richField('中文', 'detailsZh', p.detailsZh, 5000)}</div></section><section class="loyalty-section"><h3>品牌故事</h3><div class="loyalty-grid">${richField('English', 'storyEn', p.storyEn, 5000)}${richField('中文', 'storyZh', p.storyZh, 5000)}</div></section><section class="loyalty-section"><h3>参与门店</h3>${storeChoices(ctx, p.storeIds)}<h3>适用渠道</h3>${choices('channels', channels, p.channels)}</section>`, (data, form) => {
      const stores = mergeStoreScope(ctx, p.storeIds, allValues(data, 'storeIds')), selectedChannels = allValues(data, 'channels');
      if (!stores.length || !selectedChannels.length) { errorIn(form, '至少选择一家门店和一个渠道。'); return false; }
      return ctx.save(state => { state.plan = { ...p, name: value(data, 'name'), displayEn: value(data, 'displayEn'), displayZh: value(data, 'displayZh'), theme: value(data, 'theme'), bannerUrl: value(data, 'bannerUrl'), detailsEn: value(data, 'detailsEn'), detailsZh: value(data, 'detailsZh'), storyEn: value(data, 'storyEn'), storyZh: value(data, 'storyZh'), storeIds: stores, channels: selectedChannels }; }, '会员计划已保存。');
    }, true);
    bindImageFields(ctx, dialog); bindRichFields(dialog, !ctx.canEdit);
    if (!ctx.stores.length) errorIn(dialog.querySelector('form')!, '当前数据范围内没有门店，请先调整数据范围。');
  }
  return {
    render() {
      const p = ctx.state.plan;
      const definition = (label: string, text: string) => field(label, `<div class="loyalty-long-text">${esc(text || '—')}</div>`);
      return `<section class="loyalty-panel"><div class="loyalty-tabs" role="tablist" aria-label="会员设置">
        <button type="button" role="tab" aria-selected="true">基础设置</button>
        <button type="button" role="tab" disabled>通知设置</button>
        <button type="button" role="tab" disabled>钱包凭证设置</button>
      </div><div role="tabpanel" aria-label="基础设置"><section class="loyalty-section">
        <div class="loyalty-toolbar"><h2>忠诚度计划基础信息</h2><div class="loyalty-actions">${button(preview !== 'off' ? '关闭预览' : '预览会员计划', 'preview')}${ctx.canEdit ? button('编辑会员设置', 'edit', '', true) : ''}</div></div>
        <div class="loyalty-grid">${definition('内部名称', p.name)}${definition('展示名称（English）', p.displayEn)}${definition('展示名称（中文）', p.displayZh)}</div>
      </section><section class="loyalty-section"><h3>适用门店和渠道</h3><div class="loyalty-grid">
        ${definition('参与门店', p.storeIds.map(id => ctx.stores.find(s => s.id === id)?.name ?? id).join('、') || '未配置')}
        ${definition('适用渠道', p.channels.join('、'))}</div></section>
      <section class="loyalty-section"><h3>入会二维码与链接</h3><p class="loyalty-muted">尚未配置入会页面。</p></section>
      <section class="loyalty-section"><h3>会员详情页设置</h3><div class="loyalty-row">${definition('主题颜色', p.theme)}</div></section>
      ${preview === 'off' ? '' : `<section class="loyalty-section"><h3>会员计划预览</h3><div class="loyalty-tabs" role="tablist" aria-label="预览状态">
          <button type="button" role="tab" data-preview-mode="signed-in" aria-selected="${preview === 'signed-in'}">已登录</button>
          <button type="button" role="tab" data-preview-mode="signed-out" aria-selected="${preview === 'signed-out'}">未登录</button>
        </div><article class="loyalty-card"><h3>${esc(p.displayZh || p.displayEn || '会员计划')}</h3>
        ${preview === 'signed-in' ? '<h4>会员权益</h4><div class="loyalty-long-text">' + sanitizeRichHtml(p.detailsZh || p.detailsEn) + '</div>' : ''}
        <h4>品牌故事</h4><div class="loyalty-long-text">${sanitizeRichHtml(p.storyZh || p.storyEn)}</div></article>
      </section>`}</div></section>`;
    },
    bind() {
      ctx.root.querySelector('[data-loyalty-action=edit]')?.addEventListener('click', edit);
      ctx.root.querySelector('[data-loyalty-action=preview]')?.addEventListener('click', () => { preview = preview === 'off' ? 'signed-in' : 'off'; ctx.draw(); });
      ctx.root.querySelectorAll<HTMLButtonElement>('[data-preview-mode]').forEach(tab => tab.addEventListener('click', () => {
        preview = tab.dataset.previewMode === 'signed-in' ? 'signed-in' : 'signed-out';
        ctx.draw();
        ctx.root.querySelector<HTMLButtonElement>(`[data-preview-mode="${preview}"]`)?.focus();
      }));
    },
  };
}

export function createTiersView(ctx: LoyaltyContext): LoyaltyView {
  function edit() {
    const draft: TierSettings = structuredClone(ctx.state.tierSettings);
    const dialog = openDialog(ctx, '等级设置', `<section class="loyalty-section"><h3>等级规则</h3><div class="loyalty-grid">${field('升级门槛类型', select('basis', [['spend', '消费总额'], ['growth', '成长值']], draft.basis))}${field('成长值获取方式', select('earning', [['spend', '按消费金额'], ['visits', '按消费次数']], draft.earning))}${field('每消费金额／次数 *', input('amount', String(draft.amount), 'number', 'required min="0.01" step="0.01"'))}${field('获得成长值 *', input('growth', String(draft.growth), 'number', 'required min="0.01" step="0.01"'))}${field('成长值抹零方式', select('rounding', rounding, draft.rounding))}${field('成长值有效期', input('expiry', draft.expiry === null ? '' : String(draft.expiry), 'number', 'min="1" step="1"'), '留空为永久有效。')}${field('有效期单位', select('expiryUnit', units, draft.expiryUnit))}</div></section><section class="loyalty-section"><div class="loyalty-toolbar"><h3>会员等级（最多6级）</h3>${button('新增等级', 'add-tier')}</div><div data-tiers></div></section><section class="loyalty-section"><h3>等级权益</h3><div class="loyalty-grid">${richField('English', 'benefitsEn', draft.benefitsEn, 2000)}${richField('中文', 'benefitsZh', draft.benefitsZh, 2000)}</div>${checkbox('refundDowngrade', '退款导致不满足当前等级时重新匹配等级', draft.refundDowngrade)}</section>`, (data, form) => {
      readTiers();
      Object.assign(draft, { enabled: true, basis: value(data, 'basis'), earning: value(data, 'earning'), amount: num(data, 'amount'), growth: num(data, 'growth'), rounding: value(data, 'rounding'), expiry: value(data, 'expiry') ? num(data, 'expiry') : null, expiryUnit: value(data, 'expiryUnit'), refundDowngrade: checked(data, 'refundDowngrade'), benefitsEn: value(data, 'benefitsEn'), benefitsZh: value(data, 'benefitsZh') });
      const error = validateTiers(draft); if (error) { errorIn(form, error); return false; }
      return ctx.save(state => { state.tierSettings = draft; }, '等级设置已保存，等级服务已开启。');
    }, true);
    function readTiers() {
      draft.tiers.forEach(t => { const panel = dialog.querySelector(`[data-tier="${t.id}"]`); if (!panel) return;
        t.iconUrl = panel.querySelector<HTMLInputElement>('[name=iconUrl]')?.value || '';
        t.name = panel.querySelector<HTMLInputElement>('[name=tierName]')!.value.trim();
        t.threshold = Number(panel.querySelector<HTMLInputElement>('[name=threshold]')!.value);
        const duration = panel.querySelector<HTMLInputElement>('[name=duration]')!.value;
        t.duration = duration ? Number(duration) : null; t.unit = panel.querySelector<HTMLSelectElement>('[name=tierUnit]')!.value as Tier['unit'];
      });
    }
    function drawTiers() {
      dialog.querySelector('[data-tiers]')!.innerHTML = draft.tiers.map((t, i) => `<section class="loyalty-section" data-tier="${t.id}"><div class="loyalty-toolbar"><h3>Rank ${i + 1}${t.isDefault ? ' · 默认' : ''}</h3><div class="loyalty-row">${button('设为默认等级', 'default-tier', `data-tier-id="${t.id}" ${t.isDefault ? 'disabled' : ''}`)}${button('删除', 'remove-tier', `data-tier-id="${t.id}"`)}</div></div>${imageField('iconUrl', t.iconUrl || '', '等级图标（建议64×64）', 1)}<div class="loyalty-grid">${field('等级名称 *', input('tierName', t.name, 'text', 'required maxlength="30"'))}${field('升级门槛 *', input('threshold', String(t.threshold), 'number', `required min="0" step="0.01" ${t.isDefault ? 'readonly' : ''}`))}${field('等级有效期', input('duration', t.duration === null ? '' : String(t.duration), 'number', `min="1" step="1" ${t.isDefault ? 'disabled' : ''}`), '留空为永久有效。')}${field('有效期单位', select('tierUnit', units, t.unit, t.isDefault ? 'disabled' : ''))}</div></section>`).join('');
      dialog.querySelectorAll<HTMLElement>('[data-tier-id]').forEach(el => el.addEventListener('click', () => {
        readTiers();
        if (el.dataset.loyaltyAction === 'remove-tier') draft.tiers = draft.tiers.filter(t => t.id !== el.dataset.tierId);
        else { confirmWithin(dialog, '设为默认等级', '升级门槛将变成0，等级永久有效。确定继续吗？', () => { draft.tiers.forEach(t => { t.isDefault = t.id === el.dataset.tierId; if (t.isDefault) { t.threshold = 0; t.duration = null; } }); drawTiers(); }); return; }
        drawTiers();
      }));
      bindImageFields(ctx, dialog);
      (dialog.querySelector('[data-loyalty-action=add-tier]') as HTMLButtonElement).disabled = draft.tiers.length >= 6;
    }
    dialog.querySelector('[data-loyalty-action=add-tier]')!.addEventListener('click', () => { readTiers(); if (draft.tiers.length < 6) { draft.tiers.push({ id: newId(), name: '', threshold: draft.tiers.length ? Math.max(...draft.tiers.map(t => t.threshold)) + 100 : 0, isDefault: false, duration: null, unit: 'year' }); drawTiers(); } });
    drawTiers(); bindRichFields(dialog, !ctx.canEdit);
  }
  return {
    render() {
      const settings = ctx.state.tierSettings;
      return `<section class="loyalty-panel"><div class="loyalty-toolbar"><h2>${settings.enabled ? '等级服务已开启' : '等级体系'}</h2><div class="loyalty-actions">${ctx.canEdit ? button(settings.enabled ? '关闭等级服务' : '开启等级服务', settings.enabled ? 'disable' : 'edit') + (settings.enabled ? button('等级设置', 'edit', '', true) : '') : ''}</div></div>${settings.enabled ? `<section class="loyalty-section"><h3>等级会员分布</h3>${table(['等级', '升级门槛', '默认等级', '会员人数'], settings.tiers.map(t => [esc(t.name), esc(t.threshold) + (settings.basis === 'spend' ? ' 美元' : ' 成长值'), t.isDefault ? '是' : '否', esc(ctx.state.members.filter(m => m.tierId === t.id).length)]))}</section><section class="loyalty-section"><h3>等级运营入口</h3><a class="loyalty-link" href="#/members/loyalty/plan/points">积分倍率权益 →</a></section>` : '<p>配置会员等级、成长规则与升降级策略。</p>'}</section>`;
    },
    bind() {
      ctx.root.querySelector('[data-loyalty-action=edit]')?.addEventListener('click', edit);
      ctx.root.querySelector('[data-loyalty-action=disable]')?.addEventListener('click', () => openDialog(ctx, '关闭等级服务', '<p>关闭后停止按等级规则成长；已保存的等级配置保留。</p>', () => ctx.save(state => { state.tierSettings.enabled = false; }, '等级服务已关闭。')));
    },
  };
}

export function createPointsView(ctx: LoyaltyContext): LoyaltyView {
  const category = {
    'manual-add': '人工增加', 'manual-deduct': '人工扣减', package: '券包奖励', campaign: '活动奖励',
    order: '消费积分', refund: '退款回退', redemption: '积分兑换', expiry: '积分过期',
  } as const;
  const defaultMonth = () => dateKey(now()).slice(0, 7);
  let tab = 'rules', query = '', from = '', to = '', store = '', period = 'month', month = defaultMonth(), kind = '';
  const metric = (label: string, value: number | string) => `<article class="loyalty-card"><span>${esc(label)}</span><strong>${esc(value)}</strong></article>`;
  const number = (value: number) => value.toLocaleString('zh-CN', { maximumFractionDigits: 6 });
  const monthEnd = (value: string) => {
    const [year, month] = value.split('-').map(Number);
    return value + '-' + new Date(Date.UTC(year, month, 0)).getUTCDate();
  };
  function baseRules() {
    const s = ctx.state.pointsSettings;
    openDialog(ctx, '积分基础规则', `<div class="loyalty-grid">${field('获取方式', select('earning', [['spend', '按消费金额'], ['visits', '按消费次数']], s.earning))}${field('每消费金额／次数 *', input('amount', String(s.amount), 'number', 'required min="0.01" step="0.01"'))}${field('获得积分 *', input('points', String(s.points), 'number', 'required min="0.01" step="0.01"'))}${field('最低消费金额 *', input('minimum', String(s.minimum), 'number', 'required min="0" step="0.01"'))}${field('积分有效期', input('expiry', s.expiry === null ? '' : String(s.expiry), 'number', 'min="1" step="1"'), '留空为永久有效。')}${field('有效期单位', select('expiryUnit', units, s.expiryUnit))}${field('积分抹零方式', select('rounding', [...rounding, ['none', '不抹零']], s.rounding))}</div>`, (data, form) => {
      const next = { ...s, enabled: true, earning: value(data, 'earning') as typeof s.earning, amount: num(data, 'amount'), points: num(data, 'points'), minimum: num(data, 'minimum'), expiry: value(data, 'expiry') ? num(data, 'expiry') : null, expiryUnit: value(data, 'expiryUnit') as typeof s.expiryUnit, rounding: value(data, 'rounding') as typeof s.rounding };
      const error = validatePoints(next); if (error) { errorIn(form, error); return false; }
      return ctx.save(state => { state.pointsSettings = next; }, '积分基础规则已保存，积分服务已开启。');
    });
  }
  function multiplier(existing?: Multiplier) {
    const draft: Multiplier = existing ? structuredClone(existing) : { id: newId(), name: '', type: 'birthday', multiplier: 2, birthday: 'day', days: 0, tierId: '', start: '', end: '', enabled: true };
    const dialog = openDialog(ctx, existing ? '编辑积分倍率' : '新增积分倍率', `<div class="loyalty-grid">${field('规则名称 *', input('name', draft.name, 'text', 'required maxlength="100"'))}${field('倍率类型', select('type', [['birthday', '生日倍率'], ['tier', '等级倍率'], ['activity', '活动倍率']], draft.type))}${field('倍率 *', input('multiplier', String(draft.multiplier), 'number', 'required min="1" max="100" step="0.01"'))}</div><div data-multiplier-scope class="loyalty-section"></div>`, (data, form) => {
      Object.assign(draft, { name: value(data, 'name'), type: value(data, 'type'), multiplier: num(data, 'multiplier'), birthday: value(data, 'birthday') || 'day', days: num(data, 'days'), tierId: value(data, 'tierId'), start: value(data, 'start'), end: value(data, 'end') });
      if (draft.type === 'tier' && !draft.tierId) { errorIn(form, '请选择会员等级。'); return false; }
      if (draft.type === 'activity' && (!draft.start || !draft.end || draft.start > draft.end)) { errorIn(form, '请设置有效的活动起止日期。'); return false; }
      return ctx.save(state => { const i = state.multipliers.findIndex(m => m.id === draft.id); if (i < 0) state.multipliers.push(draft); else state.multipliers[i] = draft; }, '积分倍率已保存。');
    });
    const scope = () => {
      const type = dialog.querySelector<HTMLSelectElement>('[name=type]')!.value;
      dialog.querySelector('[data-multiplier-scope]')!.innerHTML = type === 'birthday' ? `<div class="loyalty-grid">${field('生日范围', select('birthday', [['day', '生日当天'], ['month', '生日当月'], ['after', '生日后指定天数']], draft.birthday))}${field('指定天数', input('days', String(draft.days), 'number', 'min="0" step="1"'))}</div>` : type === 'tier' ? field('会员等级 *', select('tierId', [['', '请选择等级'], ...ctx.state.tierSettings.tiers.map(t => [t.id, t.name] as [string, string])], draft.tierId, 'required')) : `<div class="loyalty-grid">${field('开始日期 *', input('start', draft.start, 'date', 'required'))}${field('结束日期 *', input('end', draft.end, 'date', 'required'))}</div>`;
    };
    dialog.querySelector('[name=type]')!.addEventListener('change', scope); scope();
  }
  function redemption() {
    const templates = ctx.state.templates.filter(t => t.status === 'active' && ['discount', 'cash', 'gift'].includes(t.type));
    openDialog(ctx, '新增积分兑换', `<div class="loyalty-grid">${field('券模板 *', select('templateId', [['', '请选择可用券模板'], ...templates.map(t => [t.id, t.name] as [string, string])], '', 'required'))}${field('所需积分 *', input('points', '', 'number', 'required min="1" step="1"'))}</div><section class="loyalty-section"><h3>适用门店</h3>${storeChoices(ctx, [])}<small class="loyalty-muted">不指定门店时适用当前范围内全部门店。</small></section>`, data => ctx.save(state => { state.redemptions.push({ id: newId(), templateId: value(data, 'templateId'), points: num(data, 'points'), storeIds: allValues(data, 'storeIds'), enabled: true }); }, '积分兑换规则已保存。'));
  }
  return {
    render() {
      const s = ctx.state.pointsSettings;
      const tabs = [['rules', '积分规则'], ['overview', '积分统计'], ['ledger', '积分流水']];
      let body = '';
      if (tab === 'rules') body = `<section class="loyalty-section"><div class="loyalty-toolbar"><h3>基础规则</h3>${ctx.canEdit ? button(s.enabled ? '编辑基础规则' : '开启积分服务', 'base', '', true) + (s.enabled ? button('关闭积分服务', 'disable') : '') : ''}</div><p>${s.enabled ? `每消费 ${s.amount}${s.earning === 'spend' ? ' 美元' : ' 次'} 获得 ${s.points} 积分；最低消费 ${s.minimum} 美元；${s.expiry === null ? '永久有效' : s.expiry + (units.find(([v]) => v === s.expiryUnit)?.[1] || '') + '有效'}` : '积分服务未开启'}</p></section><section class="loyalty-section"><div class="loyalty-toolbar"><h3>积分倍率（启用 ${ctx.state.multipliers.filter(m => m.enabled).length}）</h3>${ctx.canEdit ? button('新增积分倍率', 'multiplier') : ''}</div>${table(['规则名称', '类型', '倍率', '状态', '操作'], ctx.state.multipliers.map(m => [esc(m.name), esc({ birthday: '生日', tier: '等级', activity: '活动' }[m.type]), esc(m.multiplier + ' 倍'), statusBadge(m.enabled ? '启用' : '停用', m.enabled ? 'success' : 'neutral'), ctx.canEdit ? button('编辑', 'edit-multiplier', `data-id="${m.id}"`) + button(m.enabled ? '停用' : '启用', 'toggle-multiplier', `data-id="${m.id}"`) + button('删除', 'delete-multiplier', `data-id="${m.id}"`) : '只读']))}</section><section class="loyalty-section"><div class="loyalty-toolbar"><h3>积分兑换</h3>${ctx.canEdit ? button('新增兑换规则', 'redemption') : ''}</div>${table(['券模板', '积分', '状态', '操作'], ctx.state.redemptions.map(r => [esc(ctx.state.templates.find(t => t.id === r.templateId)?.name || r.templateId), esc(r.points), statusBadge(r.enabled ? '启用' : '停用', r.enabled ? 'success' : 'neutral'), ctx.canEdit ? button(r.enabled ? '停用' : '启用', 'toggle-redemption', `data-id="${r.id}"`) + button('删除', 'delete-redemption', `data-id="${r.id}"`) : '只读']))}</section>`;
      else {
        const start = period === 'month' ? month + '-01' : from;
        const end = period === 'month' ? monthEnd(month) : to;
        const inStore = ctx.state.pointEntries.filter(e => !store || e.storeId === store);
        const sum = (rows: typeof inStore) => rows.reduce((total, entry) => total + entry.delta, 0);
        const entries = inStore.filter(e => (!start || dateKey(e.createdAt) >= start) && (!end || dateKey(e.createdAt) <= end));
        const storeOptions = [['', '全部门店'], ...ctx.stores.map(s => [s.id, s.name] as const)] as const;
        body = `<div class="loyalty-filters">${field('时间', select('period', [['month', '按月'], ['custom', '日期范围']], period))}
          <div class="loyalty-row" data-points-month ${period === 'custom' ? 'hidden' : ''}>${field('选择月份', input('month', month, 'month'))}</div>
          <div class="loyalty-row" data-points-range ${period === 'month' ? 'hidden' : ''}>${field('开始日期', input('from', from, 'date'))}${field('结束日期', input('to', to, 'date'))}</div>
          ${field('适用门店', select('store', storeOptions, store))}
          ${tab === 'ledger' ? field('变动子类型', select('kind', [['', '全部类型'], ...Object.entries(category)], kind))
            + input('query', query, 'search', 'aria-label="搜索积分流水" placeholder="会员ID、手机号、流水号或关联单号"') : ''}
          <div class="loyalty-row">${button('查询', 'query')}${button('重置', 'reset')}</div></div>`;
        if (tab === 'overview') {
          const change = (type: keyof typeof category) => entries.filter(e => e.kind === type);
          const opening = start ? sum(inStore.filter(e => dateKey(e.createdAt) < start)) : 0;
          const positive = entries.filter(e => e.delta > 0 && e.kind !== 'manual-add');
          const received = sum(positive), adjustedUp = sum(change('manual-add')), adjustedDown = -sum(change('manual-deduct'));
          const spent = -sum(change('redemption')), expired = -sum(change('expiry')), refunded = -sum(change('refund'));
          const order = change('order');
          const attributed = order.filter(e => e.basePoints !== undefined && e.multiplierBonus !== undefined);
          const base = attributed.reduce((total, e) => total + (e.basePoints || 0), 0);
          const extra = attributed.reduce((total, e) => total + (e.multiplierBonus || 0), 0);
          const metrics = [['期初余额', opening], ['本期净增', sum(entries)], ['本期积分获取', received],
            ['本期积分兑换', spent], ['本期积分过期', expired], ['期末余额', opening + sum(entries)]] as const;
          body += `<section class="loyalty-section"><h3>本期积分概况</h3><div class="loyalty-cards">${metrics.map(([label, value]) => metric(label, number(value))).join('')}</div></section>
            <section class="loyalty-section"><h3>积分余额变化</h3>${table(['期初余额', '本期积分获取', '人工增加', '积分兑换', '积分过期', '人工扣减', '退款回退', '期末余额'],
              [[opening, received, adjustedUp, spent, expired, adjustedDown, refunded, opening + sum(entries)].map(value => esc(number(value)))])}</section>
            <section class="loyalty-section"><h3>重点运营数据</h3><div class="loyalty-cards">
              <article class="loyalty-card"><h4>积分获取</h4><span>消费积分 ${number(sum(order))}</span><span>下单会员 ${new Set(order.map(e => e.memberId)).size} 人</span><span>积分入账 ${order.length} 笔</span></article>
              <article class="loyalty-card"><h4>积分兑换</h4><span>兑换积分 ${number(spent)}</span><span>兑换 ${change('redemption').length} 次</span>${ctx.state.redemptions.length ? '' : button('去配置兑换规则', 'points-rules')}</article>
              <article class="loyalty-card"><h4>倍数活动</h4><span>可拆分的基础积分 ${number(base)}</span><span>可拆分的额外积分 ${number(extra)}</span>${attributed.length !== order.length ? '<small>部分历史流水未记录倍率拆分。</small>' : ''}</article>
              <article class="loyalty-card"><h4>人工调整</h4><span>人工加分 ${number(adjustedUp)}</span><span>人工减分 ${number(adjustedDown)}</span><span>净调整 ${number(adjustedUp - adjustedDown)}</span></article>
            </div></section>`;
        } else {
          const ledger = entries.filter(e => {
            const member = ctx.state.members.find(m => m.id === e.memberId);
            return (!kind || e.kind === kind) && (!query || [e.id, e.memberId, e.referenceId, member?.phone].some(field => field?.toLowerCase().includes(query.toLowerCase())));
          });
          body += table(['流水号', '时间', '变动类型', '变动子类型', '会员姓名', '会员手机号', '会员ID', 'MID', '门店名称', '变动积分数', '变动后余额', '来源／关联内容'],
            [...ledger].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(e => {
              const member = ctx.state.members.find(m => m.id === e.memberId);
              const reason = e.referenceId ? e.referenceId + ' · ' + e.reason : e.reason;
              return [esc(e.id), esc(dateText(e.createdAt)), e.delta > 0 ? '增加' : '扣减', category[e.kind], esc(member ? (member.firstName + ' ' + member.lastName).trim() : '—'),
                esc(member?.phone || '—'), esc(e.memberId), esc(e.storeId), esc(ctx.stores.find(s => s.id === e.storeId)?.name || e.storeId),
                esc((e.delta > 0 ? '+' : '') + number(e.delta)), esc(number(e.balance)), esc(reason)];
            }), '当前范围暂无积分流水');
        }
      }
      return `<section class="loyalty-panel"><div class="loyalty-tabs" role="tablist">${tabs.map(([id, label]) => `<button role="tab" aria-selected="${tab === id}" data-tab="${id}">${label}</button>`).join('')}</div>${body}</section>`;
    },
    bind() {
      ctx.root.querySelector<HTMLSelectElement>('[name=period]')?.addEventListener('change', event => {
        const byMonth = (event.target as HTMLSelectElement).value === 'month';
        ctx.root.querySelector<HTMLElement>('[data-points-month]')!.hidden = !byMonth;
        ctx.root.querySelector<HTMLElement>('[data-points-range]')!.hidden = byMonth;
      });
      ctx.root.querySelectorAll<HTMLElement>('[data-tab]').forEach(el => el.addEventListener('click', () => { tab = el.dataset.tab!; ctx.draw(); }));
      ctx.root.querySelectorAll<HTMLElement>('[data-loyalty-action]').forEach(el => el.addEventListener('click', () => {
        const action = el.dataset.loyaltyAction;
        if (action === 'query') {
          const get = (name: string) => ctx.root.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)?.value.trim() ?? '';
          const nextPeriod = get('period'), nextFrom = get('from'), nextTo = get('to'), nextMonth = get('month');
          if (nextPeriod === 'custom' && nextFrom && nextTo && nextFrom > nextTo) { ctx.notify('开始日期不得晚于结束日期。', true); return; }
          if (nextPeriod === 'month' && !nextMonth) { ctx.notify('请选择月份。', true); return; }
          period = nextPeriod; month = nextMonth; from = nextFrom; to = nextTo; kind = get('kind'); store = get('store'); query = get('query');
          ctx.notify(''); ctx.draw();
        }
        if (action === 'reset') { query = from = to = store = kind = ''; period = 'month'; month = defaultMonth(); ctx.notify(''); ctx.draw(); }
        if (action === 'points-rules') { tab = 'rules'; ctx.draw(); }
        if (!ctx.canEdit) return;
        if (action === 'base') baseRules();
        if (action === 'multiplier') multiplier();
        if (action === 'redemption') redemption();
        if (action === 'disable') openDialog(ctx, '关闭积分服务', '<p>关闭后停止积分累计与兑换；已有余额和配置保留。</p>', () => ctx.save(state => { state.pointsSettings.enabled = false; }, '积分服务已关闭。'));
        const m = ctx.state.multipliers.find(m => m.id === el.dataset.id);
        if (action === 'edit-multiplier' && m) multiplier(m);
        if ((action === 'toggle-multiplier' || action === 'delete-multiplier') && m) openDialog(ctx, action === 'delete-multiplier' ? '删除积分倍率' : m.enabled ? '关闭积分倍率' : '开启积分倍率', `<p>规则：${esc(m.name)}</p>`, () => ctx.save(state => { if (action === 'delete-multiplier') state.multipliers = state.multipliers.filter(v => v.id !== m.id); else state.multipliers.find(v => v.id === m.id)!.enabled = !m.enabled; }));
        const r = ctx.state.redemptions.find(r => r.id === el.dataset.id);
        if ((action === 'toggle-redemption' || action === 'delete-redemption') && r) openDialog(ctx, action === 'delete-redemption' ? '删除兑换规则' : '变更兑换状态', '<p>确认修改此积分兑换规则？</p>', () => ctx.save(state => { if (action === 'delete-redemption') state.redemptions = state.redemptions.filter(v => v.id !== r.id); else state.redemptions.find(v => v.id === r.id)!.enabled = !r.enabled; }));
      }));
    },
  };
}

export function createTierHistoryView(ctx: LoyaltyContext): LoyaltyView {
  let query = '';
  return {
    render: () => `<section class="loyalty-panel" data-mb-list="page"><div class="loyalty-toolbar" data-mb-list-toolbar>${input('query', query, 'search', 'aria-label="搜索等级记录" placeholder="会员姓名或手机号"')}${button('查询', 'query')}</div>${table(['会员', '手机号', '原等级', '变更后等级', '原因', '变更时间'], [...ctx.state.tierChanges].reverse().filter(c => { const m = ctx.state.members.find(m => m.id === c.memberId); return !query || m?.firstName.includes(query) || m?.phone.includes(query); }).map(c => { const m = ctx.state.members.find(m => m.id === c.memberId); return [esc(m?.firstName || c.memberId), esc(m?.phone || '—'), esc(ctx.state.tierSettings.tiers.find(t => t.id === c.fromTierId)?.name || c.fromTierId || '—'), esc(ctx.state.tierSettings.tiers.find(t => t.id === c.toTierId)?.name || c.toTierId), esc(c.reason), esc(dateText(c.createdAt))]; }))}</section>`,
    bind() { ctx.root.querySelector('[data-loyalty-action=query]')!.addEventListener('click', () => { query = ctx.root.querySelector<HTMLInputElement>('[name=query]')!.value.trim(); ctx.draw(); }); },
  };
}
