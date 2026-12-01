import { couponTypes, memberCouponLabels, memberCouponStatus, newId, now, type CouponPackage, type Reward } from './domain';
import type { LoyaltyView } from './members';
import { button, checkbox, dateKey, dateText, errorIn, esc, field, input, lifecycleBadge, num, openDialog, select, statusBadge, statusLabel, table, textarea, value, type LoyaltyContext } from './ui';

export function rewardFields(ctx: LoyaltyContext, reward: Reward, prefix = '', pointsAllowed = true): string {
  const templates = ctx.state.templates.filter(t => t.status === 'active' || reward.coupons.some(c => c.templateId === t.id));
  return `<section class="loyalty-section">${pointsAllowed ? '<h3>积分权益</h3>' + field('赠送积分', input(prefix + 'rewardPoints', String(reward.points), 'number', 'min="0" step="1"'), '0为不赠送积分。') : ''}<h3>优惠券权益</h3>${table(['券模板', '状态', '数量'], templates.map(t => [esc(t.name), esc(statusLabel[t.status]), input(prefix + 'reward-' + t.id, String(reward.coupons.find(c => c.templateId === t.id)?.quantity ?? 0), 'number', 'min="0" max="100" step="1" aria-label="优惠券数量"')]), '暂无可用券模板，请先创建并提交券模板。')}</section>`;
}
export function readReward(ctx: LoyaltyContext, data: FormData, required = true, prefix = ''): Reward {
  const points = num(data, prefix + 'rewardPoints');
  const coupons = ctx.state.templates.map(t => ({ templateId: t.id, quantity: Number(data.get(prefix + 'reward-' + t.id) || 0) })).filter(c => c.quantity !== 0);
  if (!Number.isSafeInteger(points) || points < 0) throw Error('积分权益必须为非负整数。');
  if (coupons.some(c => !Number.isInteger(c.quantity) || c.quantity < 1 || c.quantity > 100)) throw Error('每项优惠券数量必须为1至100的整数。');
  if (coupons.some(c => ctx.state.templates.find(t => t.id === c.templateId)?.status !== 'active')) throw Error('权益引用了不可用的券模板，请重新选择。');
  if (required && points === 0 && coupons.length === 0) throw Error('至少配置一项积分或优惠券权益。');
  return { points, coupons };
}

export function createPackagesView(ctx: LoyaltyContext): LoyaltyView {
  let query = '', status = '';
  function edit(original?: CouponPackage) {
    const draft: CouponPackage = original ? structuredClone(original) : { id: newId(), name: '', displayEn: '', displayZh: '', description: '', reward: { points: 0, coupons: [] }, status: 'draft', createdAt: now(), updatedAt: now() };
    let publish = false;
    const dialog = openDialog(ctx, original ? '编辑券包' : '创建券包', `<div class="loyalty-grid">${field('券包名称 *', input('name', draft.name, 'text', 'required maxlength="50"'))}${field('展示名称（English）', input('displayEn', draft.displayEn, 'text', 'maxlength="100"'))}${field('展示名称（中文）', input('displayZh', draft.displayZh, 'text', 'maxlength="100"'))}</div>${field('描述', textarea('description', draft.description, 4000))}${rewardFields(ctx, draft.reward)}${draft.status === 'draft' ? button('提交', 'publish', '', true) : ''}`, (data, form) => {
      try {
        draft.name = value(data, 'name'); draft.displayEn = value(data, 'displayEn'); draft.displayZh = value(data, 'displayZh'); draft.description = value(data, 'description'); draft.reward = readReward(ctx, data); draft.updatedAt = now(); if (publish) draft.status = 'active';
        return ctx.save(state => { const i = state.packages.findIndex(p => p.id === draft.id); if (i < 0) state.packages.push(draft); else state.packages[i] = draft; }, publish ? '券包已提交。' : '券包已保存。');
      } catch (error) { errorIn(form, (error as Error).message); return false; }
    }, true);
    if (draft.status === 'draft') dialog.querySelector('button[type=submit]')!.textContent = '保存草稿';
    dialog.querySelector('[data-loyalty-action=publish]')?.addEventListener('click', () => { publish = true; dialog.querySelector('form')!.requestSubmit(); publish = false; });
  }
  function details(id: string) {
    const p = ctx.state.packages.find(p => p.id === id)!;
    const grants = ctx.state.grants.filter(g => g.packageId === id);
    openDialog(ctx, '券包详情', `<div class="loyalty-grid">${field('券包ID', `<div>${esc(p.id)}</div>`)}${field('券包名称', `<div>${esc(p.name)}</div>`)}${field('状态', `<div>${statusLabel[p.status]}</div>`)}${field('积分', `<div>${p.reward.points}</div>`)}</div><section class="loyalty-section"><h3>优惠券权益</h3>${table(['券模板', '数量'], p.reward.coupons.map(c => [esc(ctx.state.templates.find(t => t.id === c.templateId)?.name ?? c.templateId), esc(c.quantity)]))}</section><section class="loyalty-section"><h3>领取记录</h3>${table(['记录ID', '会员', '手机号', '发放时间'], grants.map(g => { const m = ctx.state.members.find(m => m.id === g.memberId); return [esc(g.id), esc(m?.firstName ?? g.memberId), esc(m?.phone ?? '—'), esc(dateText(g.createdAt))]; }))}</section>`, undefined, true);
  }
  return {
    render: () => `<section class="loyalty-panel" data-mb-list="page"><div class="loyalty-toolbar" data-mb-list-toolbar><div class="loyalty-row loyalty-query">${input('query', query, 'search', 'aria-label="券包名称或ID" placeholder="券包名称或ID"')}${select('status', [['', '全部状态'], ...Object.entries(statusLabel)], status, 'aria-label="券包状态"')}${button('查询', 'query')}${button('重置', 'reset')}</div>${ctx.canEdit ? button('创建券包', 'create', '', true) : ''}</div>${table(['券包ID', '券包名称', '权益内容', '状态', '操作'], ctx.state.packages.filter(p => (!query || p.name.includes(query) || p.id === query) && (!status || p.status === status)).map(p => [esc(p.id), `<button type="button" class="loyalty-link" data-loyalty-action="detail" data-id="${p.id}">${esc(p.name)}</button>`, esc([p.reward.points ? p.reward.points + ' 积分' : '', p.reward.coupons.length ? p.reward.coupons.reduce((sum, coupon) => sum + coupon.quantity, 0) + ' 张券' : ''].filter(Boolean).join('、') || '—'), lifecycleBadge(p.status), ctx.canEdit ? button('编辑', 'edit', `data-id="${p.id}"`) + button('复制', 'copy', `data-id="${p.id}"`) + (p.status === 'active' ? button('停用', 'stop', `data-id="${p.id}"`) : p.status === 'draft' ? button('删除', 'delete', `data-id="${p.id}"`) : '') : '只读']))}</section>`,
    bind() { ctx.root.querySelectorAll<HTMLElement>('[data-loyalty-action]').forEach(el => el.addEventListener('click', () => {
      const action = el.dataset.loyaltyAction, p = ctx.state.packages.find(p => p.id === el.dataset.id);
      if (action === 'query') { query = ctx.root.querySelector<HTMLInputElement>('[name=query]')!.value.trim(); status = ctx.root.querySelector<HTMLSelectElement>('[name=status]')!.value; ctx.draw(); }
      if (action === 'reset') { query = ''; status = ''; ctx.draw(); }
      if (action === 'detail' && p) details(p.id);
      if (!ctx.canEdit) return;
      if (action === 'create') edit();
      if (action === 'edit' && p) edit(p);
      if (action === 'copy' && p) ctx.save(state => { state.packages.push({ ...structuredClone(p), id: newId(), name: (p.name.slice(0, 45) + ' copy'), status: 'draft', createdAt: now(), updatedAt: now() }); }, '已复制为草稿。');
      if (action === 'stop' && p) openDialog(ctx, '停用券包', `<p>停用“${esc(p.name)}”后，该券包将不再支持领取；已领取或已发放的权益不受影响。</p>`, () => ctx.save(state => { state.packages.find(v => v.id === p.id)!.status = 'stopped'; }, '券包已停用。'));
      if (action === 'delete' && p) openDialog(ctx, '删除券包草稿', `<p>确定删除“${esc(p.name)}”？</p>`, () => ctx.save(state => { if (state.grants.some(g => g.packageId === p.id)) throw Error('已有发放记录，不能删除。'); state.packages = state.packages.filter(v => v.id !== p.id); }, '券包草稿已删除。'));
    })); },
  };
}

export function createMemberCouponsView(ctx: LoyaltyContext): LoyaltyView {
  let query = '', status = '', source = '', channel = '', from = '', to = '', usedStore = '';
  const selected = new Set<string>();
  const getStatus = (coupon: LoyaltyContext['state']['coupons'][number]) => memberCouponStatus(coupon, now());
  const storeName = (id?: string) => ctx.stores.find(store => store.id === id)?.name || id || '—';
  const rows = () => ctx.state.coupons.filter(coupon => {
    const member = ctx.state.members.find(m => m.id === coupon.memberId);
    const template = ctx.state.templates.find(t => t.id === coupon.templateId);
    return (!status || getStatus(coupon) === status) && (!source || coupon.source === source) &&
      (!channel || coupon.issueChannel === channel) && (!from || dateKey(coupon.issuedAt) >= from) &&
      (!to || dateKey(coupon.issuedAt) <= to) && (!usedStore || coupon.usedStoreId === usedStore) &&
      (!query || member?.phone.includes(query) || coupon.id === query || coupon.code?.toLowerCase().includes(query.toLowerCase()) || template?.name.includes(query));
  });
  function moreFilters() {
    const dialog = openDialog(ctx, '全部筛选', `<div class="loyalty-grid">${field('获得开始日期', input('from', from, 'date'))}
      ${field('获得结束日期', input('to', to, 'date'))}
      ${field('核销门店', select('usedStore', [['', '全部门店'], ...ctx.stores.map(store => [store.id, store.name] as const)], usedStore))}</div>`, (data, form) => {
      const nextFrom = value(data, 'from'), nextTo = value(data, 'to');
      if (nextFrom && nextTo && nextFrom > nextTo) { errorIn(form, '开始日期不得晚于结束日期。'); return false; }
      from = nextFrom; to = nextTo; usedStore = value(data, 'usedStore'); selected.clear(); ctx.draw(); return true;
    }, false, true);
    dialog.querySelector('button[type=submit]')!.textContent = '应用';
  }
  const columns = ['选择', '券码', '券模板名称', '类型', '状态', '有效期', '获得时间', '获得渠道', '券来源', '活动ID', '手机号', '核销时间', '核销渠道', '核销门店', '券模板ID', '核销订单'];
  let visible = new Set(columns);
  function configureColumns() {
    const dialog = openDialog(ctx, '配置列', `<div class="loyalty-choices">${columns.slice(2).map(name => checkbox('column', name, visible.has(name), name)).join('')}</div>
      ${button('恢复默认', 'restore-columns')}`, data => {
      visible = new Set(['选择', '券码', ...data.getAll('column').map(String)]); ctx.draw(); return true;
    }, false, true);
    dialog.querySelector('[data-loyalty-action=restore-columns]')!.addEventListener('click', () => {
      dialog.querySelectorAll<HTMLInputElement>('[name=column]').forEach(control => control.checked = true);
    });
  }
  function batch(action: string) {
    const ids = [...selected];
    const eligible = ctx.state.coupons.filter(coupon => ids.includes(coupon.id) && getStatus(coupon) === 'available');
    if (eligible.length !== ids.length) { ctx.notify('仅可操作未使用且在有效期内的优惠券，请重新选择。', true); return; }
    openDialog(ctx, action === 'reclaim' ? '批量回收优惠券' : '批量修改有效期',
      `<p>本次操作 ${ids.length} 张优惠券。</p>${action === 'expiry' ? field('新的到期时间 *', input('expiresAt', '', 'datetime-local', 'required')) : '<p>回收后会员不能继续使用这些券。</p>'}`, (data, form) => {
        const expiresAt = action === 'expiry' ? new Date(value(data, 'expiresAt')).toISOString() : '';
        if (action === 'expiry' && expiresAt <= now()) { errorIn(form, '新的到期时间必须晚于现在。'); return false; }
        return ctx.save(state => {
          state.coupons.filter(coupon => ids.includes(coupon.id)).forEach(coupon => {
            if (action === 'reclaim') coupon.status = 'reclaimed'; else coupon.expiresAt = expiresAt;
          });
          selected.clear();
        }, '批量操作已完成。');
      });
  }
  return {
    render() {
      const found = rows();
      const sourceOptions = [...new Set(ctx.state.coupons.map(coupon => coupon.source).filter(Boolean))];
      const channelOptions = [...new Set(ctx.state.coupons.map(coupon => coupon.issueChannel).filter((value): value is string => !!value))];
      const chosen = columns.map((name, index) => visible.has(name) ? index : -1).filter(index => index >= 0);
      return `<section class="loyalty-panel" data-mb-list="page">
        <div class="loyalty-toolbar" data-mb-list-toolbar><div class="loyalty-row loyalty-query">${input('query', query, 'search', 'aria-label="搜索会员优惠券" placeholder="手机号、券码或券模板"')}${button('查询', 'query')}</div>
          <div class="loyalty-actions">${ctx.canEdit ? button('批量回收', 'reclaim', selected.size ? '' : 'disabled') + button('批量修改有效期', 'expiry', selected.size ? '' : 'disabled') : ''}</div></div>
        <div class="loyalty-toolbar" data-mb-list-toolbar><div data-mb-list-filters>
          ${select('source', [['', '全部来源'], ...sourceOptions.map(label => [label, label] as const)], source, 'data-mb-list-filter aria-label="券来源"')}
          ${select('status', [['', '全部状态'], ...Object.entries(memberCouponLabels)], status, 'aria-label="优惠券状态"')}
          ${select('channel', [['', '全部获得渠道'], ...channelOptions.map(label => [label, label] as const)], channel, 'data-mb-list-filter aria-label="获得渠道"')}
          ${button('全部筛选', 'filters', `data-mb-list-filter="${from || to || usedStore ? 'active' : ''}"`)}${button('重置', 'reset')}</div>${button('配置列', 'columns')}</div>
        ${selected.size ? `<span>已选 ${selected.size} 张（当前查询结果）</span>` : ''}
        ${table(chosen.map(i => columns[i]), found.map(coupon => {
          const member = ctx.state.members.find(m => m.id === coupon.memberId);
          const template = ctx.state.templates.find(t => t.id === coupon.templateId);
          const current = getStatus(coupon);
          const check = ctx.canEdit && current === 'available' ? `<input type="checkbox" name="selected" value="${esc(coupon.id)}" aria-label="选择优惠券 ${esc(coupon.code || coupon.id)}" ${selected.has(coupon.id) ? 'checked' : ''}>` : '—';
          const values = [check, esc(coupon.code || coupon.id), esc(template?.name || coupon.templateId), esc(template ? couponTypes[template.type] : '—'),
            statusBadge(memberCouponLabels[current], current === 'available' ? 'success' : current === 'pending' ? 'warning' : 'neutral'),
            esc(coupon.expiresAt ? dateText(coupon.expiresAt) : '永久有效'), esc(dateText(coupon.issuedAt)), esc(coupon.issueChannel || '—'),
            esc(coupon.source || '—'), esc(coupon.activityId || '—'), esc(member?.phone || '—'), esc(dateText(coupon.usedAt)),
            esc(coupon.usedChannel || '—'), esc(storeName(coupon.usedStoreId)), esc(coupon.templateId), esc(coupon.usedOrderId || '—')];
          return chosen.map(index => values[index]);
        }), '没有符合条件的优惠券')}
        <span class="loyalty-muted">共 ${found.length} 张</span>
      </section>`;
    },
    bind() {
      ctx.root.querySelectorAll<HTMLInputElement>('[name=selected]').forEach(control => control.addEventListener('change', () => {
        if (control.checked) selected.add(control.value); else selected.delete(control.value);
        ctx.draw();
        ctx.root.querySelector<HTMLInputElement>(`[name=selected][value="${CSS.escape(control.value)}"]`)?.focus();
      }));
      ctx.root.querySelectorAll<HTMLSelectElement>('[name=status], [name=source], [name=channel]').forEach(control => control.addEventListener('change', () => {
        if (control.name === 'status') status = control.value;
        if (control.name === 'source') source = control.value;
        if (control.name === 'channel') channel = control.value;
        selected.clear(); ctx.draw();
      }));
      ctx.root.querySelectorAll<HTMLElement>('[data-loyalty-action]').forEach(control => control.addEventListener('click', () => {
        const action = control.dataset.loyaltyAction;
        if (action === 'query') { query = ctx.root.querySelector<HTMLInputElement>('[name=query]')!.value.trim(); selected.clear(); ctx.draw(); }
        if (action === 'reset') { query = status = source = channel = from = to = usedStore = ''; selected.clear(); ctx.draw(); }
        if (action === 'filters') moreFilters();
        if (action === 'columns') configureColumns();
        if (ctx.canEdit && selected.size && (action === 'reclaim' || action === 'expiry')) batch(action);
      }));
    },
  };
}

export function createPackageDetailsView(ctx: LoyaltyContext): LoyaltyView {
  let query = '', store = '';
  return {
    render() {
      const rows = ctx.state.grants.filter(grant => {
        const member = ctx.state.members.find(m => m.id === grant.memberId);
        const pack = ctx.state.packages.find(p => p.id === grant.packageId);
        return (!store || grant.storeId === store) && (!query || member?.phone.includes(query) || pack?.name.includes(query) || grant.id === query);
      });
      return `<section class="loyalty-panel" data-mb-list="page"><div class="loyalty-toolbar" data-mb-list-toolbar>
        <div class="loyalty-row loyalty-query">${input('query', query, 'search', 'aria-label="搜索券包领取记录" placeholder="手机号、券包或明细ID"')}
          ${select('store', [['', '全部门店'], ...ctx.stores.map(s => [s.id, s.name] as const)], store, 'data-mb-list-filter aria-label="发放门店"')}
          ${button('查询', 'query')}${button('重置', 'reset')}</div>
        </div>${table(['明细ID', '券包ID', '券包名称', '会员ID', '手机号', '领取/发放门店', '状态', '领取/发放时间', '福利内容'], rows.map(grant => {
          const member = ctx.state.members.find(m => m.id === grant.memberId);
          const points = ctx.state.pointEntries.find(entry => entry.id === grant.pointEntryId)?.delta;
          const reward = [points ? points + ' 积分' : '', grant.couponIds.length ? grant.couponIds.length + ' 张券' : ''].filter(Boolean).join('、') || '—';
          return [esc(grant.id), esc(grant.packageId), esc(ctx.state.packages.find(pack => pack.id === grant.packageId)?.name || '—'),
            esc(grant.memberId), esc(member?.phone || '—'), esc(ctx.stores.find(s => s.id === grant.storeId)?.name || grant.storeId),
            statusBadge('已发放', 'success'), esc(dateText(grant.createdAt)), esc(reward)];
        }), '暂无领取或发放记录')}<span class="loyalty-muted">共 ${rows.length} 条</span></section>`;
    },
    bind() {
      ctx.root.querySelector('[data-loyalty-action=query]')!.addEventListener('click', () => {
        query = ctx.root.querySelector<HTMLInputElement>('[name=query]')!.value.trim();
        store = ctx.root.querySelector<HTMLSelectElement>('[name=store]')!.value;
        ctx.draw();
      });
      ctx.root.querySelector('[data-loyalty-action=reset]')!.addEventListener('click', () => { query = store = ''; ctx.draw(); });
    },
  };
}
