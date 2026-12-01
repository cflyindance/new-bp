import { imageField, bindImageFields } from './media-fields';
import { channels, newId, now, type MarketingRecord, type Reward } from './domain';
import type { LoyaltyView } from './members';
import { readReward, rewardFields } from './rewards';
import { allValues, button, checkbox, checked, choices, dateKey, dateText, errorIn, esc, field, input, lifecycleBadge, num, openDialog, select, statusLabel, table, textarea, value, type LoyaltyContext } from './ui';
const campaignTypes = { register: '注册活动', birthday: '生日活动', upgrade: '升级活动', periodic: '定期活动', consumption: '消费活动' };
const automationTypes = { newcomer: '新会员 / 首访', recall: '沉睡召回', birthday: '生日营销' };
const targetedTypes = { manual: '精准营销' };
function typesFor(module: MarketingRecord['module']): Record<string, string> { return module === 'campaigns' ? campaignTypes : module === 'automation' ? automationTypes : targetedTypes; }
const emptyReward = (): Reward => ({ points: 0, coupons: [] });

function frequencyEditor(ctx: LoyaltyContext) {
  const f = ctx.state.frequency;
  const dialog = openDialog(ctx, '发送限制', `${checkbox('enabled', '启用频控', f.enabled)}<section class="loyalty-section" data-frequency><div class="loyalty-grid">${field('最短发送间隔（小时）*', input('intervalHours', String(f.intervalHours), 'number', 'min="1" step="1"'))}${field('滚动时间窗（天）*', input('rollingDays', String(f.rollingDays), 'number', 'min="1" step="1"'))}${field('窗口内最多发送条数 *', input('maxMessages', String(f.maxMessages), 'number', 'min="1" step="1"'))}</div>${checkbox('quiet', '启用静默时段', f.quiet)}<div class="loyalty-grid">${field('静默开始时间', input('quietFrom', f.quietFrom, 'time'))}${field('静默结束时间', input('quietTo', f.quietTo, 'time'))}</div><p>使用活动时区，支持跨午夜。命中频控时，权益和通知都不发送。</p></section>`, (data, form) => {
    const enabled = checked(data, 'enabled');
    const next = { enabled, intervalHours: enabled ? num(data, 'intervalHours') : f.intervalHours, rollingDays: enabled ? num(data, 'rollingDays') : f.rollingDays, maxMessages: enabled ? num(data, 'maxMessages') : f.maxMessages, quiet: enabled ? checked(data, 'quiet') : f.quiet, quietFrom: enabled ? value(data, 'quietFrom') : f.quietFrom, quietTo: enabled ? value(data, 'quietTo') : f.quietTo };
    if (next.enabled && [next.intervalHours, next.rollingDays, next.maxMessages].some(n => !Number.isInteger(n) || n < 1)) { errorIn(form, '发送限制需填写正整数。'); return false; }
    if (next.enabled && next.quiet && (!next.quietFrom || !next.quietTo || next.quietFrom === next.quietTo)) { errorIn(form, '静默起止时间必须不同。'); return false; }
    return ctx.save(state => { state.frequency = next; }, '发送限制已保存。');
  });
  const sync = () => { const enabled = dialog.querySelector<HTMLInputElement>('[name=enabled]')!.checked; dialog.querySelectorAll<HTMLInputElement>('[data-frequency] input').forEach(el => el.disabled = !enabled); };
  dialog.querySelector('[name=enabled]')!.addEventListener('change', sync); sync();
}

function marketingEditor(ctx: LoyaltyContext, module: MarketingRecord['module'], type: string, original?: MarketingRecord) {
  const draft: MarketingRecord = original ? structuredClone(original) : { id: newId(), module, type, name: '', displayEn: '', displayZh: '', descriptionEn: '', descriptionZh: '', status: 'draft', audience: module === 'automation' && type !== 'birthday' ? 'segment' : 'all', audienceIds: [], reward: emptyReward(), packageIds: [], tierRewards: {}, start: '', end: '', cycle: module === 'targeted' ? 'once' : 'daily', cycleDays: [], time: module === 'campaigns' && type === 'periodic' ? '00:00' : '11:00', birthday: 'month-start', beforeDays: 0, yearlyLimit: 1, leapDay: 'feb28', cooldown: 90, threshold: 0, memberCap: null, totalCap: null, repeatUpgrade: false, storeIds: ctx.stores.map(s => s.id), channels: [...channels], executionMode: module === 'targeted' ? 'manual' : 'scheduled', sms: false, smsBody: '', link: '', push: false, pushTitle: '', pushBody: '', createdAt: now(), updatedAt: now() };
  const isAutomation = module === 'automation', isTargeted = module === 'targeted', isUpgrade = !isAutomation && type === 'upgrade';
  const rewardPanel = isAutomation ? `<section class="loyalty-section"><h3>权益内容</h3><div class="loyalty-choices">${ctx.state.packages.filter(p => p.status === 'active').map(p => checkbox('packageIds', p.name, draft.packageIds.includes(p.id), p.id)).join('') || '<p>暂无可用券包，请先提交券包。</p>'}</div></section>` : isUpgrade ? `<section class="loyalty-section"><h3>等级奖励</h3>${checkbox('repeatUpgrade', '重复升级可获得奖励', draft.repeatUpgrade)}${ctx.state.tierSettings.tiers.filter(t => !t.isDefault).map(t => `<h3>${esc(t.name)}</h3>${rewardFields(ctx, draft.tierRewards[t.id] || emptyReward(), t.id + '-')}`).join('') || '<p>请先配置第二个及以上等级，默认等级不参与升级奖励。</p>'}</section>` : rewardFields(ctx, draft.reward, '', !(module === 'campaigns' && type === 'birthday'));
  const dialog = openDialog(ctx, `${original ? '编辑' : '创建'}${typesFor(module)[type]}`, `<section class="loyalty-section"><h3>基本信息</h3><div class="loyalty-grid">${field('活动名称 *', input('name', draft.name, 'text', `required maxlength="${isAutomation ? 50 : 100}"`))}${!isAutomation ? field('展示名称（English）', input('displayEn', draft.displayEn, 'text', 'maxlength="100"')) + field('展示名称（中文）', input('displayZh', draft.displayZh, 'text', 'maxlength="100"')) : ''}</div>${!isAutomation ? `<div class="loyalty-grid">${field('描述（English）', textarea('descriptionEn', draft.descriptionEn, 4000))}${field('描述（中文）', textarea('descriptionZh', draft.descriptionZh, 4000))}</div>` : ''}</section><section class="loyalty-section"><h3>目标人群</h3>${field('发放人群', select('audience', isAutomation && type !== 'birthday' ? [['segment', '人群标签']] : isTargeted ? [['members', '指定会员'], ['segment', '动态标签'], ['import', '导入会员']] : [['all', '所有会员'], ['tier', '会员等级'], ['paid', '权益会员'], ['segment', '人群标签']], draft.audience))}<div data-audience-options></div></section>${type === 'birthday' ? `<section class="loyalty-section"><h3>生日触发</h3><div class="loyalty-grid">${field('生日触发节点', select('birthday', [['month-start', '生日月第一天'], ['day', '生日当天'], ['before', '生日前']], draft.birthday))}${field('提前天数', input('beforeDays', String(draft.beforeDays), 'number', 'min="0" step="1"'))}${isAutomation ? field('每年参与次数', input('yearlyLimit', String(draft.yearlyLimit), 'number', 'min="1" step="1"')) + field('闰生日处理', select('leapDay', [['feb28', '非闰年按2月28日执行'], ['mar1', '非闰年按3月1日执行'], ['leap-only', '仅在闰年执行']], draft.leapDay)) : ''}</div></section>` : ''}${type === 'recall' ? `<section class="loyalty-section">${field('重复召回冷却期（天）*', input('cooldown', String(draft.cooldown), 'number', 'required min="1" step="1"'))}</section>` : ''}${type === 'consumption' ? `<section class="loyalty-section"><h3>达标条件</h3>${field('单笔订单商品小计（美元）*', input('threshold', String(draft.threshold), 'number', 'required min="0" step="0.01"'), '不包含税、小费、配送费和服务费。')}<div class="loyalty-grid">${field('每会员次数上限', input('memberCap', draft.memberCap === null ? '' : String(draft.memberCap), 'number', 'min="1" step="1"'), '留空不限。')}${field('活动总次数上限', input('totalCap', draft.totalCap === null ? '' : String(draft.totalCap), 'number', 'min="1" step="1"'), '留空不限。')}</div><h3>参与门店</h3><div class="loyalty-choices">${ctx.stores.map(s => checkbox('storeIds', s.name, draft.storeIds.includes(s.id), s.id)).join('')}</div><h3>参与渠道</h3>${choices('channels', channels, draft.channels)}</section>` : ''}<section class="loyalty-section"><h3>执行计划</h3>${isTargeted ? field('执行方式', select('executionMode', [['manual', '手动执行'], ['scheduled', '定时执行']], draft.executionMode || 'manual')) : ''}<div class="loyalty-grid">${field('开始日期', input('start', draft.start, 'date'), '留空为长期有效。')}${field('结束日期', input('end', draft.end, 'date'))}${!isUpgrade && type !== 'register' && type !== 'consumption' && type !== 'birthday' ? field('执行周期', select('cycle', [['once', '单次执行'], ['daily', '每天'], ['weekly', '每周'], ['biweekly', '每两周'], ['monthly', '每月']], draft.cycle)) : ''}${field(module === 'campaigns' && type === 'periodic' ? '发送时间（美西）' : '发送时间（美东）', input('time', draft.time, 'time'))}</div><div data-cycle-dates></div></section>${rewardPanel}${isAutomation || isTargeted ? `<section class="loyalty-section"><h3>通知内容</h3>${checkbox('sms', 'SMS', draft.sms)}<div data-sms-fields><div class="loyalty-grid">${field('链接', input('link', draft.link, 'url'))}${button('生成短链', 'short-link', 'disabled title="尚未接入短链服务"')}</div>${field('短信内容', textarea('smsBody', draft.smsBody, 200))}</div>${isTargeted ? checkbox('push', 'Push', draft.push) + `<div class="loyalty-grid">${field('推送标题', input('pushTitle', draft.pushTitle, 'text', 'maxlength="50"'))}${field('推送内容', textarea('pushBody', draft.pushBody, 200))}</div>` : ''}${imageField('imageUrl', draft.imageUrl || '', '消息图片', 2)}<h3>手机预览</h3><div class="loyalty-card" data-message-preview>${esc(draft.smsBody || '未启用短信通知')}</div></section>` : ''}<p class="loyalty-muted">保存为草稿，提交后按规则执行。短信与推送需先配置发送服务。</p>`, (data, form) => {
    try {
      draft.name = value(data, 'name'); draft.displayEn = value(data, 'displayEn'); draft.displayZh = value(data, 'displayZh'); draft.descriptionEn = value(data, 'descriptionEn'); draft.descriptionZh = value(data, 'descriptionZh'); draft.audience = value(data, 'audience') as MarketingRecord['audience']; draft.audienceIds = allValues(data, 'audienceIds'); draft.packageIds = allValues(data, 'packageIds');
      draft.executionMode = isTargeted ? value(data, 'executionMode') as 'manual' | 'scheduled' : 'scheduled'; draft.start = value(data, 'start'); draft.end = value(data, 'end'); draft.time = value(data, 'time'); draft.cycle = value(data, 'cycle') as MarketingRecord['cycle'] || draft.cycle; draft.cycleDays = allValues(data, 'cycleDays'); draft.birthday = value(data, 'birthday') as MarketingRecord['birthday'] || draft.birthday; draft.beforeDays = num(data, 'beforeDays'); draft.yearlyLimit = value(data, 'yearlyLimit') ? num(data, 'yearlyLimit') : draft.yearlyLimit; draft.leapDay = value(data, 'leapDay') as MarketingRecord['leapDay'] || draft.leapDay; draft.cooldown = value(data, 'cooldown') ? num(data, 'cooldown') : draft.cooldown;
      draft.repeatUpgrade = checked(data, 'repeatUpgrade'); draft.threshold = num(data, 'threshold'); draft.memberCap = value(data, 'memberCap') ? num(data, 'memberCap') : null; draft.totalCap = value(data, 'totalCap') ? num(data, 'totalCap') : null;
      if (type === 'consumption') { draft.storeIds = allValues(data, 'storeIds'); draft.channels = allValues(data, 'channels'); }
      draft.imageUrl = value(data, 'imageUrl'); draft.sms = checked(data, 'sms'); draft.smsBody = value(data, 'smsBody'); draft.link = value(data, 'link'); draft.push = checked(data, 'push'); draft.pushTitle = value(data, 'pushTitle'); draft.pushBody = value(data, 'pushBody'); draft.updatedAt = now();
      if (!isAutomation && !isUpgrade) draft.reward = readReward(ctx, data, !isTargeted);
      if (isUpgrade) ctx.state.tierSettings.tiers.filter(t => !t.isDefault).forEach(t => draft.tierRewards[t.id] = readReward(ctx, data, false, t.id + '-'));
      if (draft.start && draft.end && draft.start > draft.end) throw Error('开始日期不得晚于结束日期。');
      if (draft.audience !== 'all' && !draft.audienceIds.length) throw Error('请选择目标人群。');
      if (draft.type === 'birthday' && (!Number.isInteger(draft.beforeDays) || draft.beforeDays < 0 || !Number.isInteger(draft.yearlyLimit) || draft.yearlyLimit < 1)) throw Error('生日天数和年度参与次数需填写有效整数。');
      if (type === 'consumption' && (!draft.storeIds.length || !draft.channels.length)) throw Error('至少选择一家门店和一个渠道。');
      if (!isAutomation && type === 'register' && (!draft.displayEn || !draft.descriptionEn)) throw Error('注册活动需填写英文展示名称和描述。');
      if (!isAutomation && type === 'birthday' && draft.reward.points > 0) throw Error('生日活动仅支持优惠券权益。');
      if (draft.sms && !draft.smsBody) throw Error('已勾选SMS，请填写短信内容。');
      if (draft.push && (!draft.pushTitle || !draft.pushBody)) throw Error('已勾选Push，请填写推送标题和内容。');
      return ctx.save(state => { const i = state.marketingRecords.findIndex(r => r.id === draft.id); if (i < 0) state.marketingRecords.push(draft); else state.marketingRecords[i] = draft; }, '活动草稿已保存。');
    } catch (error) { errorIn(form, (error as Error).message); return false; }
  }, true);
  dialog.querySelector('button[type=submit]')!.textContent = '保存草稿';
  function audience() {
    const kind = dialog.querySelector<HTMLSelectElement>('[name=audience]')!.value;
    const options: [string, string][] = kind === 'tier' ? ctx.state.tierSettings.tiers.map(t => [t.id, t.name]) : kind === 'paid' ? ctx.state.paidPlans.map(p => [p.id, p.name]) : kind === 'segment' ? ctx.state.segments.map(s => [s.id, s.name]) : kind === 'members' || kind === 'import' ? ctx.state.members.map(m => [m.id, `${m.firstName} ${m.lastName} ${m.phone}`]) : [];
    dialog.querySelector('[data-audience-options]')!.innerHTML = kind === 'all' ? '' : `<div class="loyalty-choices">${options.map(([id, name]) => checkbox('audienceIds', name, draft.audienceIds.includes(id), id)).join('') || '<p>暂无可选记录</p>'}</div>${kind === 'import' ? field('导入手机号CSV', input('import', '', 'file', 'accept=".csv,text/csv"'), '仅匹配当前范围内已有会员，不创建会员。') : ''}`;
    dialog.querySelector<HTMLInputElement>('[name=import]')?.addEventListener('change', async e => {
      const file = (e.target as HTMLInputElement).files?.[0]; if (!file) return;
      if (file.size > 2 * 1024 * 1024) { errorIn(dialog.querySelector('form')!, '文件不得超过2MB。'); return; }
      const phones = (await file.text()).split(/[\r\n,;]+/).map(v => v.replace(/\D/g, '')).filter(Boolean);
      let count = 0; dialog.querySelectorAll<HTMLInputElement>('[name=audienceIds]').forEach(el => { const m = ctx.state.members.find(m => m.id === el.value); el.checked = !!m && phones.includes(m.phone.replace(/\D/g, '')); if (el.checked) count++; });
      errorIn(dialog.querySelector('form')!, count ? '' : '没有匹配到已有会员。');
    });
  }
  function cycle() {
    const kind = dialog.querySelector<HTMLSelectElement>('[name=cycle]')?.value;
    const labels = kind === 'monthly' ? Array.from({ length: 31 }, (_, i) => [String(i + 1), String(i + 1) + '日']) : ['周日', '周一', '周二', '周三', '周四', '周五', '周六'].map((label, i) => [String(i), label]);
    dialog.querySelector('[data-cycle-dates]')!.innerHTML = ['weekly', 'biweekly', 'monthly'].includes(kind || '') ? `<div class="loyalty-choices">${labels.map(([id, label]) => checkbox('cycleDays', label, draft.cycleDays.includes(id), id)).join('')}</div>` : '';
  }
  dialog.querySelector('[name=audience]')!.addEventListener('change', audience);
  dialog.querySelector('[name=cycle]')?.addEventListener('change', cycle);
  const syncSms = () => { const enabled = dialog.querySelector<HTMLInputElement>('[name=sms]')?.checked; dialog.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('[data-sms-fields] input,[data-sms-fields] textarea').forEach(el => el.disabled = !enabled); const preview = dialog.querySelector('[data-message-preview]'); if (preview) preview.textContent = enabled ? dialog.querySelector<HTMLTextAreaElement>('[name=smsBody]')!.value || '请输入短信内容' : '未启用短信通知'; };
  dialog.querySelector('[name=sms]')?.addEventListener('change', syncSms); dialog.querySelector('[name=smsBody]')?.addEventListener('input', syncSms);
  audience(); cycle(); syncSms(); bindImageFields(ctx, dialog);
}

export function createMarketingView(ctx: LoyaltyContext, module: MarketingRecord['module']): LoyaltyView {
  let query = '', type = '', status = '', mode = '', createdFrom = '', createdTo = '';
  const types = typesFor(module);
  function chooseType() {
    if (module === 'targeted') { marketingEditor(ctx, module, 'manual'); return; }
    const dialog = openDialog(ctx, module === 'automation' ? '选择自动化类型' : '选择营销活动类型', `<div class="loyalty-cards">${Object.entries(types).map(([id, label]) => button(label, 'select-type', `data-type="${id}"`)).join('')}${module === 'campaigns' ? ['抽奖活动', '推荐活动', '任务活动', '领取活动'].map(label => button(label + '（未开通）', 'disabled', 'disabled')).join('') : ''}</div>`);
    dialog.querySelectorAll<HTMLElement>('[data-type]').forEach(el => el.addEventListener('click', () => marketingEditor(ctx, module, el.dataset.type!)));
  }
  function details(r: MarketingRecord) {
    const dialog = openDialog(ctx, '活动详情', `<h3>${esc(r.name)}</h3><div class="loyalty-tabs">${button('规则详情', 'rules')}${button('数据明细', 'data')}</div><div data-marketing-detail></div>`, undefined, true);
    const rules = () => { dialog.querySelector('[data-marketing-detail]')!.innerHTML = `<div class="loyalty-grid">${[['活动类型', types[r.type] || r.type], ['活动状态', statusLabel[r.status]], ['目标人群', { all: '所有会员', tier: '会员等级', paid: '权益会员', segment: '人群标签', members: '指定会员', import: '导入会员' }[r.audience]], ['开始日期', r.start || '长期有效'], ['结束日期', r.end || '长期有效'], ['执行时间', r.time + (r.module === 'campaigns' && r.type === 'periodic' ? ' America/Los_Angeles' : ' America/New_York')], ['积分权益', String(r.reward.points)], ['优惠券权益', String(r.reward.coupons.reduce((sum, c) => sum + c.quantity, 0)) + '张'], ['短信', r.sms ? r.smsBody : '未启用'], ['推送', r.push ? r.pushTitle + '：' + r.pushBody : '未启用'], ['最后更新', dateText(r.updatedAt)]].map(([k, v]) => field(k, `<div class="loyalty-long-text">${esc(v)}</div>`)).join('')}</div>`; };
    dialog.querySelector('[data-loyalty-action=rules]')!.addEventListener('click', rules);
    dialog.querySelector('[data-loyalty-action=data]')!.addEventListener('click', async () => {
      const target = dialog.querySelector('[data-marketing-detail]')!; target.textContent = '正在读取执行记录…';
      try {
        const rows = await ctx.repository.runs(r.id);
        if (!dialog.isConnected) return;
        target.innerHTML = '<p>回执与到店结果异步更新；提交成功不代表送达成功。</p>' + table(['执行ID', '执行时间', '状态', '命中会员', '成功发放', '已跳过', '短信送达', '操作'], rows.map(row => [esc(row.id), esc(dateText(row.createdAt)), row.error ? esc(row.error) : row.status === 'completed' ? '已完成' : esc(row.status), esc(row.matched ?? '—'), esc(row.success ?? '—'), esc(row.skipped ?? '—'), esc(row.delivered ?? '—'), button('明细', 'run-detail', `data-run-id="${row.id}"`)]), '尚无执行记录');
        target.querySelectorAll<HTMLElement>('[data-run-id]').forEach(el => el.addEventListener('click', () => {
          const run = rows.find(row => row.id === el.dataset.runId)!;
          openDialog(ctx, '权益发放明细', table(['会员', '手机号', '结果', '原因'], (run.results || []).map(result => { const m = ctx.state.members.find(m => m.id === result.memberId); return [esc(m?.firstName || result.memberId), esc(m?.phone || '—'), result.status === 'success' ? '成功' : '跳过', esc(result.reason || '—')]; })), undefined, true);
        }));
      } catch (error) { target.textContent = (error as Error).message; }
    });
    rules();
  }
  const initialColumns = ['活动名称', '活动类型', '活动状态', '下一次执行', '创建时间', '更新时间', '操作'];
  const targetedColumns = ['活动名称', '触发方式', '创建时间', '触达方式', '预计触发时间', '活动状态', '发送状态', '导入状态', '操作'];
  const campaignColumns = ['活动ID', '活动名称', '活动类型', '开始日期', '结束日期', '状态', '创建时间', '操作'];
  function actions(record: MarketingRecord): string {
    if (!ctx.canEdit) return '只读';
    const attr = `data-id="${esc(record.id)}"`;
    const edit = button('编辑', 'edit', attr) + button('复制', 'copy', attr);
    const execute = record.module === 'targeted' && record.executionMode !== 'scheduled' ? button('执行权益发放', 'execute', attr) : '';
    return edit + (record.status === 'active' ? button('停用', 'stop', attr) + execute : button('提交', 'publish', attr) + button('删除', 'delete', attr));
  }
  return {
    render() {
      const rows = ctx.state.marketingRecords.filter(record => record.module === module && (!query || record.name.includes(query)) &&
        (!type || record.type === type) && (!status || record.status === status) && (!mode || (record.executionMode || 'manual') === mode) &&
        (!createdFrom || dateKey(record.createdAt) >= createdFrom) && (!createdTo || dateKey(record.createdAt) <= createdTo));
      return `<section class="loyalty-panel" data-mb-list="page"><div class="loyalty-toolbar" data-mb-list-toolbar>
        <div class="loyalty-row loyalty-query">${input('query', query, 'search', 'aria-label="活动名称" placeholder="活动名称"')}${button('查询', 'query')}</div>
        <div class="loyalty-actions">${module === 'automation' && ctx.canEdit ? button('发送限制', 'frequency') : ''}${ctx.canEdit ? button('新建活动', 'create', '', true) : ''}</div>
      </div><div class="loyalty-filters" data-mb-list-filters>
        ${module === 'targeted' ? select('mode', [['', '全部触发方式'], ['manual', '手动执行'], ['scheduled', '定时执行']], mode, 'data-mb-list-filter aria-label="触发方式"')
          : select('type', [['', '全部类型'], ...Object.entries(types)], type, 'aria-label="活动类型"')}
        ${select('status', [['', '全部状态'], ...Object.entries(statusLabel)], status, 'aria-label="活动状态"')}
        ${module === 'targeted' ? field('创建开始日期', input('createdFrom', createdFrom, 'date')) + field('创建结束日期', input('createdTo', createdTo, 'date')) : ''}
        ${button('重置', 'reset')}
      </div>${table(module === 'targeted' ? targetedColumns : module === 'campaigns' ? campaignColumns : initialColumns, rows.map(record => {
        const name = `<button type="button" class="loyalty-link" data-loyalty-action="detail" data-id="${esc(record.id)}">${esc(record.name)}</button>`;
        const typeName = esc(types[record.type] || record.type);
        const runAt = record.nextRunAt ? esc(dateText(record.nextRunAt)) : record.status !== 'active' ? '未排期'
          : record.module === 'targeted' && record.executionMode !== 'scheduled' ? '待手动执行'
          : ['register', 'upgrade', 'consumption'].includes(record.type) ? '事件触发' : '—';
        const created = esc(dateText(record.createdAt));
        if (module === 'campaigns') return [esc(record.id), name, typeName, esc(record.start || '—'), esc(record.end || '—'), lifecycleBadge(record.status), created, actions(record)];
        if (module === 'targeted') return [name, record.executionMode === 'scheduled' ? '定时执行' : '手动执行', created,
          esc([record.sms ? '短信' : '', record.push ? 'Push' : '', record.reward.points || record.reward.coupons.length ? '会员权益' : ''].filter(Boolean).join('、') || '—'),
          runAt, lifecycleBadge(record.status), record.sms || record.push ? '未配置发送服务' : '—',
          record.audience === 'import' ? '已匹配 ' + record.audienceIds.length + ' 人' : '—', actions(record)];
        return [name, typeName, lifecycleBadge(record.status), runAt, created, esc(dateText(record.updatedAt)), actions(record)];
      }), '没有符合条件的营销活动')}<span class="loyalty-muted">共 ${rows.length} 条</span></section>`;
    },
    bind() { ctx.root.querySelectorAll<HTMLElement>('[data-loyalty-action]').forEach(el => el.addEventListener('click', () => {
      const action = el.dataset.loyaltyAction, r = ctx.state.marketingRecords.find(r => r.id === el.dataset.id);
      if (action === 'query') {
        const get = (name: string) => ctx.root.querySelector<HTMLInputElement | HTMLSelectElement>(`[name="${name}"]`)?.value.trim() ?? '';
        const from = get('createdFrom'), to = get('createdTo');
        if (from && to && from > to) { ctx.notify('开始日期不得晚于结束日期。', true); return; }
        query = get('query'); type = get('type'); status = get('status'); mode = get('mode'); createdFrom = from; createdTo = to;
        ctx.notify(''); ctx.draw();
      }
      if (action === 'reset') { query = type = status = mode = createdFrom = createdTo = ''; ctx.notify(''); ctx.draw(); }
      if (action === 'detail' && r) details(r);
      if (!ctx.canEdit) return;
      if (action === 'create') chooseType(); if (action === 'frequency') frequencyEditor(ctx);
      if (action === 'edit' && r) marketingEditor(ctx, module, r.type, r);
      if ((action === 'publish' || action === 'stop' || action === 'execute') && r) openDialog(ctx, action === 'publish' ? '提交活动' : action === 'stop' ? '停用活动' : '执行权益发放', `<p>活动：${esc(r.name)}</p><p>${action === 'publish' ? '启用后按活动规则执行权益发放。' : action === 'stop' ? '停止后续执行，已发放权益保留。' : '按当前目标人群发放权益；重复提交同一活动的手动执行不会重复发放。'}</p>`, () => ctx.command(action, r.id, action === 'publish' ? '活动已启用。' : action === 'stop' ? '活动已停用。' : '执行完成，可在数据明细查看结果。'));
      if (action === 'copy' && r) ctx.save(state => { state.marketingRecords.push({ ...structuredClone(r), id: newId(), name: r.name.slice(0, 45) + ' copy', status: 'draft', createdAt: now(), updatedAt: now() }); }, '活动已复制为草稿。');
      if (action === 'delete' && r) openDialog(ctx, '删除活动草稿', `<p>确定删除“${esc(r.name)}”？</p>`, () => ctx.save(state => { state.marketingRecords = state.marketingRecords.filter(v => v.id !== r.id); }, '活动草稿已删除。'));
    })); },
  };
}
