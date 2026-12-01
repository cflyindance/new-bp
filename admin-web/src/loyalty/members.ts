import { adjustPoints, conditionFields, groupFields, matchesSegment, memberCouponLabels, memberCouponStatus, memberSources, newId, now, validateMember, type Condition, type ConditionGroup, type Member, type Segment } from './domain';
import { allValues, button, checkbox, dateKey, dateText, errorIn, esc, field, input, money, num, openDialog, select, storeSelect, table, value, type LoyaltyContext } from './ui';

export interface LoyaltyView { render(): string; bind(): void }
type MemberFilters = { store: string; tier: string; source: string; from: string; to: string };
const blankFilters = (): MemberFilters => ({ store: '', tier: '', source: '', from: '', to: '' });
const columns = [['id', '会员ID'], ['cardNo', '会员卡号'], ['name', '会员姓名'], ['phone', '手机号'], ['email', '邮箱'], ['tier', '会员等级'], ['paid', '权益会员'], ['registered', '注册时间'], ['store', '注册门店'], ['source', '来源渠道'], ['count', '消费次数'], ['total', '累计消费'], ['last', '上次消费时间'], ['tips', '累计小费'], ['points', '积分余额']] as const;

export function memberEditor(ctx: LoyaltyContext, existing?: Member): void {
  const row: Member = existing ? structuredClone(existing) : { id: newId(), firstName: '', lastName: '', phone: '+1 ', email: '', birthday: '', cardNo: '', storeId: '', source: 'MERCHANT_ADMIN', createdAt: now(), updatedAt: now(), tierId: ctx.state.tierSettings.enabled ? ctx.state.tierSettings.tiers.find(t => t.isDefault)?.id ?? '' : '', points: 0, consumeCount: 0, consumeTotal: 0, tipTotal: 0, lastConsumeAt: '' };
  openDialog(ctx, existing ? '修改会员信息' : '创建会员', `<div class="loyalty-grid">${field('名 *', input('firstName', row.firstName, 'text', 'required maxlength="100"'))}${field('姓', input('lastName', row.lastName, 'text', 'maxlength="100"'))}${field('手机号 *', input('phone', row.phone, 'tel', 'required maxlength="20"'))}${field('邮箱', input('email', row.email, 'email', 'maxlength="200"'))}${field('生日', input('birthday', row.birthday, 'date', `max="${now().slice(0, 10)}"`))}${field('会员卡号', input('cardNo', row.cardNo, 'text', 'maxlength="100"'))}${field('注册门店 *', storeSelect(ctx, 'storeId', row.storeId, true))}${field('来源渠道', select('source', memberSources, row.source))}${field('积分余额', input('points', String(row.points), 'number', 'readonly'))}${!existing ? field('注册赠礼 *', select('registrationGift', [['', '请选择'], ['grant', '发放注册赠礼'], ['skip', '不发放']], '', 'required')) : ''}</div>`, (data, form) => {
    const next = { ...row, firstName: value(data, 'firstName'), lastName: value(data, 'lastName'), phone: value(data, 'phone'), email: value(data, 'email'), birthday: value(data, 'birthday'), cardNo: value(data, 'cardNo'), storeId: value(data, 'storeId'), source: value(data, 'source'), registrationGift: existing ? row.registrationGift : value(data, 'registrationGift') === 'grant', updatedAt: now() };
    const error = validateMember(next, ctx.state, ctx.stores.map(s => s.id));
    if (error) { errorIn(form, error); return false; }
    return ctx.save(state => { const i = state.members.findIndex(m => m.id === next.id); if (i < 0) state.members.push(next); else state.members[i] = next; }, existing ? '会员信息已保存。' : '会员已创建。');
  });
}

export function createMembersView(ctx: LoyaltyContext, segmentId = ''): LoyaltyView {
  let query = '', searchBy = 'phone', page = 1, size = 20, filters = blankFilters();
  let visible = columns.map(([id]) => id as string);
  const rows = () => ctx.state.members.filter(m => {
    const q = query.trim().toLowerCase();
    const target = searchBy === 'name' ? `${m.firstName} ${m.lastName}` : searchBy === 'id' ? m.id : searchBy === 'cardNo' ? m.cardNo : searchBy === 'email' ? m.email : m.phone;
    const segment = ctx.state.segments.find(s => s.id === segmentId);
    return (!q || target.toLowerCase().includes(q)) && (!filters.store || m.storeId === filters.store) && (!filters.tier || m.tierId === filters.tier) && (!filters.source || m.source === filters.source) && (!filters.from || dateKey(m.createdAt) >= filters.from) && (!filters.to || dateKey(m.createdAt) <= filters.to) && (!segment || matchesSegment(m, segment, ctx.state));
  });
  function details(member: Member) {
    const entries = ctx.state.pointEntries.filter(p => p.memberId === member.id).reverse();
    const coupons = ctx.state.coupons.filter(c => c.memberId === member.id);
    const dialog = openDialog(ctx, '会员详情', `<section class="loyalty-section"><div class="loyalty-grid">${[['会员ID', member.id], ['姓名', `${member.firstName} ${member.lastName}`], ['手机号', member.phone], ['邮箱', member.email || '—'], ['注册门店', ctx.stores.find(s => s.id === member.storeId)?.name || member.storeId], ['积分余额', String(member.points)]].map(([label, text]) => field(label, `<div>${esc(text)}</div>`)).join('')}</div>${ctx.canEdit ? button('调整积分', 'adjust-points') : ''}</section><section class="loyalty-section"><h3>积分流水</h3>${table(['变动时间', '变动积分', '余额', '原因'], entries.map(e => [esc(dateText(e.createdAt)), esc(e.delta > 0 ? '+' + e.delta : e.delta), esc(e.balance), esc(e.reason)]))}</section><section class="loyalty-section"><h3>优惠券</h3>${table(['券名称', '状态', '到期时间'], coupons.map(c => [esc(ctx.state.templates.find(t => t.id === c.templateId)?.name ?? c.templateId), esc(memberCouponLabels[memberCouponStatus(c, now())]), esc(dateText(c.expiresAt))]))}</section>`, undefined, true);
    dialog.querySelector('[data-loyalty-action="adjust-points"]')?.addEventListener('click', () => {
      openDialog(ctx, '调整积分', `<div class="loyalty-grid">${field('变动积分 *', input('delta', '', 'number', 'required step="1"'), '正数增加，负数扣减。')}${field('变动原因 *', input('reason', '', 'text', 'required maxlength="200"'))}</div><p class="loyalty-muted">当前余额：${member.points}</p>`, (data, form) => {
        try { return ctx.save(state => adjustPoints(state, member.id, num(data, 'delta'), value(data, 'reason')), '积分已调整，流水已记录。'); }
        catch (error) { errorIn(form, (error as Error).message); return false; }
      });
    });
  }
  function filterDialog() {
    const draft = { ...filters };
    const labels = { store: '注册门店', tier: '会员等级', source: '来源渠道', dates: '注册日期' };
    let stage: keyof typeof labels | null = null;
    const dialog = openDialog(ctx, '全部筛选', '<div data-filter-summary></div>', (data, form) => {
      if (stage) {
        if (stage === 'dates') {
          const from = value(data, 'from'), to = value(data, 'to');
          if (from && to && from > to) { errorIn(form, '开始日期不得晚于结束日期。'); return false; }
          draft.from = from; draft.to = to;
        } else draft[stage] = value(data, stage);
        stage = null; render(); return false;
      }
      filters = { ...draft }; page = 1; ctx.draw(); return true;
    }, false, true);
    dialog.querySelector('button[type=submit]')!.textContent = '应用';
    const render = () => {
      dialog.querySelector('[data-filter-summary]')!.innerHTML = Object.entries(labels).map(([key, label]) => {
        const summary = key === 'store' ? ctx.stores.find(s => s.id === draft.store)?.name : key === 'tier' ? ctx.state.tierSettings.tiers.find(t => t.id === draft.tier)?.name : key === 'source' ? draft.source : [draft.from, draft.to].filter(Boolean).join(' 至 ');
        return `<div class="loyalty-toolbar"><span>${label}：${esc(summary || '全部')}</span>${button('选择' + label, 'filter-option', `data-filter-key="${key}"`)}</div>`;
      }).join('') + button('清空筛选', 'clear-filters');
      dialog.querySelector('[data-loyalty-action=clear-filters]')!.addEventListener('click', () => { Object.assign(draft, blankFilters()); render(); });
      dialog.querySelectorAll<HTMLElement>('[data-filter-key]').forEach(el => el.addEventListener('click', () => {
        const key = el.dataset.filterKey as keyof typeof labels;
        const content = key === 'store' ? field(labels.store, storeSelect(ctx, 'store', draft.store)) : key === 'tier' ? field(labels.tier, select('tier', [['', '全部等级'], ...ctx.state.tierSettings.tiers.map(t => [t.id, t.name] as [string, string])], draft.tier)) : key === 'source' ? field(labels.source, select('source', [['', '全部渠道'], ...memberSources.map(s => [s, s] as [string, string])], draft.source)) : `<div class="loyalty-grid">${field('注册开始日期', input('from', draft.from, 'date'))}${field('注册结束日期', input('to', draft.to, 'date'))}</div>`;
        stage = key;
        dialog.querySelector('[data-filter-summary]')!.innerHTML = `<h3>${labels[key]}</h3>${content}${button('返回筛选总览', 'back-filters')}`;
        dialog.querySelector('[data-loyalty-action=back-filters]')!.addEventListener('click', () => { stage = null; render(); });
      }));
    };
    render();
  }
  return {
    render() {
      const found = rows(); const pages = Math.max(1, Math.ceil(found.length / size)); page = Math.min(page, pages);
      const activeColumns = columns.filter(([id]) => visible.includes(id));
      const segment = ctx.state.segments.find(s => s.id === segmentId);
      return `<section class="loyalty-panel" data-mb-list="page"><div class="loyalty-toolbar" data-mb-list-toolbar><div class="loyalty-row loyalty-query">${select('memberSearchBy', [['phone', '手机号'], ['name', '会员姓名'], ['id', '会员ID'], ['cardNo', '会员卡号'], ['email', '邮箱']], searchBy)}${input('memberQuery', query, 'search', 'aria-label="搜索会员" placeholder="搜索会员"')}${button('查询', 'search')}</div>${ctx.canEdit ? button('创建会员', 'create', '', true) : ''}</div>${segment ? `<p>人群：${esc(segment.name)} <a href="#/members/loyalty/members/segments">返回标签</a></p>` : ''}<div class="loyalty-toolbar" data-mb-list-toolbar><div class="loyalty-row" data-mb-list-filters>${button('全部筛选' + (Object.values(filters).filter(Boolean).length ? ' · ' + Object.values(filters).filter(Boolean).length : ''), 'filters', `data-mb-list-filter="${Object.values(filters).some(Boolean) ? 'active' : ''}"`)}${button('重置', 'reset')}</div>${button('列展示', 'columns')}</div>${table([...activeColumns.map(([, label]) => label), '操作'], found.slice((page - 1) * size, page * size).map(m => {
        const vals: Record<string, string> = { id: `<button type="button" class="loyalty-link" data-loyalty-action="detail" data-id="${m.id}" title="${esc(m.id)}">${esc(m.id)}</button>`, cardNo: esc(m.cardNo || '—'), name: esc(`${m.firstName} ${m.lastName}`), phone: esc(m.phone), email: esc(m.email || '—'), tier: esc(ctx.state.tierSettings.tiers.find(t => t.id === m.tierId)?.name ?? '—'), paid: esc(ctx.state.paidCards.filter(c => c.memberId === m.id && c.status === 'active' && c.start <= now() && c.end > now()).map(c => ctx.state.paidPlans.find(p => p.id === c.planId)?.name || c.planId).join('、') || '—'), registered: esc(dateText(m.createdAt)), store: esc(ctx.stores.find(s => s.id === m.storeId)?.name ?? m.storeId), source: esc(m.source), count: esc(m.consumeCount), total: money(m.consumeTotal), last: esc(dateText(m.lastConsumeAt)), tips: money(m.tipTotal), points: esc(m.points) };
        return [...activeColumns.map(([id]) => vals[id]), ctx.canEdit ? button('编辑', 'edit', `data-id="${m.id}"`) : '只读'];
      }), query || Object.values(filters).some(Boolean) ? '没有符合条件的会员' : '暂无会员，可创建第一位会员')}<div class="loyalty-pagination"><span>共 ${found.length} 条</span><div class="loyalty-row">${button('上一页', 'previous', page <= 1 ? 'disabled' : '')}<span>${page} / ${pages}</span>${button('下一页', 'next', page >= pages ? 'disabled' : '')}${select('pageSize', ['10', '20', '50'], String(size), 'aria-label="每页条数"')}</div></div></section>`;
    },
    bind() {
      ctx.root.querySelectorAll<HTMLElement>('[data-loyalty-action]').forEach(el => el.addEventListener('click', () => {
        const action = el.dataset.loyaltyAction, member = ctx.state.members.find(m => m.id === el.dataset.id);
        if (action === 'create' && ctx.canEdit) memberEditor(ctx);
        if (action === 'edit' && member && ctx.canEdit) memberEditor(ctx, member);
        if (action === 'detail' && member) details(member);
        if (action === 'filters') filterDialog();
        if (action === 'columns') {
          const dialog = openDialog(ctx, '列展示', `<div class="loyalty-grid">${columns.map(([id, label]) => checkbox('column', label, visible.includes(id), id).replace(id === 'id' ? 'type="checkbox"' : '~~', 'type="checkbox" disabled')).join('')}</div>${button('恢复默认', 'restore')}`, data => { visible = ['id', ...allValues(data, 'column').filter(v => v !== 'id')]; ctx.draw(); return true; }, false, true);
          dialog.querySelector('[data-loyalty-action="restore"]')!.addEventListener('click', () => dialog.querySelectorAll<HTMLInputElement>('input[type=checkbox]').forEach(c => c.checked = true));
        }
        if (action === 'search') { query = ctx.root.querySelector<HTMLInputElement>('[name=memberQuery]')!.value; searchBy = ctx.root.querySelector<HTMLSelectElement>('[name=memberSearchBy]')!.value; page = 1; ctx.draw(); }
        if (action === 'reset') { query = ''; filters = blankFilters(); page = 1; ctx.draw(); }
        if (action === 'previous' || action === 'next') { page += action === 'previous' ? -1 : 1; ctx.draw(); }
      }));
      ctx.root.querySelector<HTMLInputElement>('[name=memberQuery]')?.addEventListener('keydown', e => { if (e.key === 'Enter') ctx.root.querySelector<HTMLButtonElement>('[data-loyalty-action=search]')!.click(); });
      ctx.root.querySelector<HTMLSelectElement>('[name=pageSize]')?.addEventListener('change', e => { size = Number((e.target as HTMLSelectElement).value); page = 1; ctx.draw(); });
    },
  };
}

export function createSegmentsView(ctx: LoyaltyContext, showMembers: (id: string) => void): LoyaltyView {
  let query = '';
  function editor(existing?: Segment) {
    const draft: Segment = existing ? structuredClone(existing) : { id: newId(), name: '', join: 'and', groups: [], createdAt: now(), updatedAt: now() };
    const categoryNames = { basic: '基础信息', asset: '资产', coupon: '优惠使用', consumption: '消费' };
    const body = `<section class="loyalty-section">${field('标签名称 *', input('name', draft.name, 'text', 'required maxlength="100"'))}${field('条件组之间', select('join', [['and', '且（AND）'], ['or', '或（OR）']], draft.join))}<div data-condition-groups></div><div class="loyalty-row">${select('category', Object.entries(categoryNames), 'basic')}${button('添加条件组', 'add-group')}</div></section>`;
    const dialog = openDialog(ctx, existing ? '编辑动态标签' : '创建动态标签', body, (data, form) => {
      readGroups(); draft.name = value(data, 'name'); draft.join = value(data, 'join') as Segment['join']; draft.updatedAt = now();
      if (!draft.groups.length || draft.groups.some(g => !g.conditions.length || g.conditions.some(c => !c.value))) { errorIn(form, '每个条件组至少添加一条完整条件。'); return false; }
      if (draft.groups.some(g => g.conditions.some(c => !['birthday', 'tierId', 'paidPlanId', 'storeId'].includes(c.field) && (!Number.isFinite(Number(c.value)) || Number(c.value) < 0)))) { errorIn(form, '数值条件必须是非负数。'); return false; }
      return ctx.save(state => { const i = state.segments.findIndex(s => s.id === draft.id); if (i < 0) state.segments.push(draft); else state.segments[i] = draft; }, '标签已保存，人群已重新计算。');
    }, true);
    function readGroups() {
      draft.groups.forEach(g => {
        const panel = dialog.querySelector<HTMLElement>(`[data-group="${g.id}"]`); if (!panel) return;
        g.join = panel.querySelector<HTMLSelectElement>('[data-join]')!.value as 'and' | 'or';
        g.conditions.forEach(c => {
          const line = panel.querySelector(`[data-condition="${c.id}"]`)!;
          c.field = line.querySelector<HTMLSelectElement>('[data-field]')!.value as Condition['field'];
          c.operator = line.querySelector<HTMLSelectElement>('[data-operator]')!.value as Condition['operator'];
          c.value = (line.querySelector('[data-value]') as HTMLInputElement).value;
        });
      });
    }
    function renderGroups() {
      dialog.querySelector('[data-condition-groups]')!.innerHTML = draft.groups.map(g => `<section class="loyalty-section" data-group="${g.id}"><div class="loyalty-toolbar"><h3>${categoryNames[g.category]}</h3><div class="loyalty-row">${select('groupJoin', [['and', '且（AND）'], ['or', '或（OR）']], g.join, 'data-join aria-label="组内条件关系"')}${button('删除条件组', 'remove-group', `data-group-id="${g.id}"`)}</div></div>${g.conditions.map(c => {
        const values = c.field === 'paidPlanId' ? [['', '请选择权益会员'], ...ctx.state.paidPlans.map(p => [p.id, p.name])] : c.field === 'tierId' ? [['', '请选择等级'], ...ctx.state.tierSettings.tiers.map(t => [t.id, t.name])] : c.field === 'storeId' ? [['', '请选择门店'], ...ctx.stores.map(s => [s.id, s.name])] : null;
        return `<div class="loyalty-condition" data-condition="${c.id}">${select('conditionField', groupFields[g.category].map(id => [id, conditionFields[id]]), c.field, 'data-field aria-label="条件字段"')}${select('operator', [['eq', '等于'], ['gt', '大于'], ['gte', '大于等于'], ['lt', '小于'], ['lte', '小于等于']], c.operator, 'data-operator aria-label="比较方式"')}${values ? select('conditionValue', values as [string, string][], c.value, 'data-value aria-label="条件值"') : input('conditionValue', c.value, 'text', `data-value aria-label="条件值" placeholder="${c.field === 'birthday' ? 'MM-DD' : '数值'}"`)}${button('移除', 'remove-condition', `data-group-id="${g.id}" data-condition-id="${c.id}"`)}</div>`;
      }).join('')}${button('添加条件', 'add-condition', `data-group-id="${g.id}"`)}</section>`).join('');
      dialog.querySelectorAll<HTMLSelectElement>('[data-field]').forEach(el => el.addEventListener('change', () => { readGroups(); renderGroups(); }));
      dialog.querySelectorAll<HTMLElement>('[data-group-id]').forEach(el => el.addEventListener('click', () => {
        readGroups(); const g = draft.groups.find(g => g.id === el.dataset.groupId)!;
        if (el.dataset.loyaltyAction === 'remove-group') draft.groups = draft.groups.filter(v => v.id !== g.id);
        if (el.dataset.loyaltyAction === 'remove-condition') g.conditions = g.conditions.filter(c => c.id !== el.dataset.conditionId);
        if (el.dataset.loyaltyAction === 'add-condition') g.conditions.push({ id: newId(), field: groupFields[g.category][0], operator: 'gt', value: '' });
        renderGroups();
      }));
    }
    dialog.querySelector('[data-loyalty-action=add-group]')!.addEventListener('click', () => { readGroups(); const category = dialog.querySelector<HTMLSelectElement>('[name=category]')!.value as ConditionGroup['category']; draft.groups.push({ id: newId(), category, join: 'or', conditions: [{ id: newId(), field: groupFields[category][0], operator: 'gt', value: '' }] }); renderGroups(); });
    renderGroups();
  }
  return {
    render: () => `<section class="loyalty-panel" data-mb-list="page"><div class="loyalty-toolbar" data-mb-list-toolbar>${input('segmentQuery', query, 'search', 'aria-label="搜索标签" placeholder="搜索标签名称"')}${ctx.canEdit ? button('创建动态标签', 'create', '', true) : ''}</div><div class="loyalty-cards">${ctx.state.segments.filter(s => s.name.includes(query)).map(s => `<article class="loyalty-card"><h3>${esc(s.name)}</h3><div>覆盖会员 <strong>${ctx.state.members.filter(m => matchesSegment(m, s, ctx.state)).length}</strong></div><small>更新于 ${esc(dateText(s.updatedAt))}</small><div class="loyalty-actions">${button('会员详情', 'members', `data-id="${s.id}"`)}${ctx.canEdit ? button('编辑', 'edit', `data-id="${s.id}"`) + button('删除', 'delete', `data-id="${s.id}"`) : ''}</div></article>`).join('') || '<p class="loyalty-muted">暂无动态标签</p>'}</div></section>`,
    bind() {
      ctx.root.querySelector<HTMLInputElement>('[name=segmentQuery]')!.addEventListener('change', e => { query = (e.target as HTMLInputElement).value; ctx.draw(); });
      ctx.root.querySelectorAll<HTMLElement>('[data-loyalty-action]').forEach(el => el.addEventListener('click', () => {
        const s = ctx.state.segments.find(s => s.id === el.dataset.id);
        if (el.dataset.loyaltyAction === 'create' && ctx.canEdit) editor();
        if (el.dataset.loyaltyAction === 'edit' && s && ctx.canEdit) editor(s);
        if (el.dataset.loyaltyAction === 'members' && s) showMembers(s.id);
        if (el.dataset.loyaltyAction === 'delete' && s && ctx.canEdit) openDialog(ctx, '删除动态标签', `<p>删除“${esc(s.name)}”后，该标签的人群条件将被移除。</p>`, () => ctx.save(state => { state.segments = state.segments.filter(v => v.id !== s.id); }, '动态标签已删除。'));
      }));
    },
  };
}
