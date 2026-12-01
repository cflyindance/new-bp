import { brandStoresForPath } from '../auth/brand-access-runtime';
import { getDemoScopeStores, getScopedFilterOptions, isViewSwitchRestricted } from '../auth/session-scope';
import { resolveEffectiveScope } from '../auth/effective-scope-api';
import { loadChainBrandOrgForContext } from '../config/merchant-chain-brand-sync';
import { currentBrandAccess } from '../config/brand-access-store';
import { pageKey } from '../permissions/center-catalog';
import { createMembersView, createSegmentsView, type LoyaltyView } from './members';
import { createPlanView, createPointsView, createTiersView, createTierHistoryView } from './plans';
import { createTemplatesView } from './coupons';
import { createPackagesView, createMemberCouponsView, createPackageDetailsView } from './rewards';
import { createPaidPlansView, createPaidCardsView } from './paid-membership';
import { createGiftSettingsView } from './gift-cards';
import { createMemberPricesView } from './member-prices';
import { createMarketingView } from './marketing';
import { LoyaltyApiError, RemoteLoyaltyRepository, loginLoyaltyService, loyaltyServiceHealth } from './api';
import { getAuthenticatedEmail, DEMO_LOGIN_ACCOUNT, DEMO_LOGIN_PASSWORD } from '../auth/login';
import { button, disposeLoyaltyDialog, errorIn, esc, field, input, type LoyaltyContext } from './ui';
import './page.css';

const supported = new Set(['/members/loyalty/overview', '/members/loyalty/members/list', '/members/loyalty/members/segments', '/members/loyalty/plan/settings', '/members/loyalty/plan/tiers', '/members/loyalty/plan/points', '/members/loyalty/coupons/templates', '/members/loyalty/coupons/member-coupons', '/members/loyalty/coupons/package-settings', '/members/loyalty/coupons/package-details']);
supported.add('/members/loyalty/benefits/config'); supported.add('/members/loyalty/benefits/details');
supported.add('/members/loyalty/coupons/gift-cards');
supported.add('/members/loyalty/benefits/pricing');
supported.add('/members/loyalty/plan/tier-history');
['campaigns', 'automation', 'targeted'].forEach(path => supported.add('/members/loyalty/marketing/' + path));
export const isNativeLoyaltyPath = (path: string) => supported.has(path.split('?')[0]);
export function renderLoyaltyPage(path: string): string { return `<section class="loyalty-page" data-loyalty-page data-path="${esc(path)}"></section>`; }
let expandedNavigationPath: string | undefined;

export function bindLoyaltyNavigation(mount: ParentNode, path: string): void {
  if (expandedNavigationPath !== path) expandedNavigationPath = undefined;
  const shell = mount.querySelector<HTMLElement>('[data-loyalty-shell]');
  const trigger = shell?.querySelector<HTMLButtonElement>('[data-loyalty-nav-toggle]');
  if (!shell || !trigger) return;

  function setExpanded(expanded: boolean) {
    expandedNavigationPath = expanded ? path : undefined;
    shell!.toggleAttribute('data-loyalty-nav-open', expanded);
    trigger!.setAttribute('aria-expanded', String(expanded));
  }

  setExpanded(expandedNavigationPath === path);
  trigger.addEventListener('click', () => {
    const expanded = trigger.getAttribute('aria-expanded') !== 'true';
    setExpanded(expanded);
    if (expanded) shell.querySelector<HTMLElement>('#merchant-sidebar [aria-current="page"], #merchant-sidebar nav button')?.focus();
  });
  shell.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || trigger.getAttribute('aria-expanded') !== 'true' || !trigger.getClientRects().length) return;
    event.preventDefault();
    setExpanded(false);
    trigger.focus();
  });
}

let localDemoSignIn: Promise<boolean> | undefined;

async function signInWithLocalDemo(account: string): Promise<boolean> {
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname);
  if (!loopback || account.toLowerCase() !== DEMO_LOGIN_ACCOUNT) return false;
  localDemoSignIn ??= (async () => {
    if (!(await loyaltyServiceHealth()).demoAccount) return false;
    try {
      await loginLoyaltyService(DEMO_LOGIN_ACCOUNT, DEMO_LOGIN_PASSWORD);
      return true;
    } catch {
      throw new Error('本地示例账户登录失败，请重试。');
    }
  })().finally(() => { localDemoSignIn = undefined; });
  return localDemoSignIn;
}

async function openLoyaltyData(key: string, account: string, demoStoreIds: readonly string[]): Promise<RemoteLoyaltyRepository> {
  try {
    return await RemoteLoyaltyRepository.open(key, account, demoStoreIds);
  } catch (error) {
    if (!(error instanceof LoyaltyApiError) || error.status !== 401 || !await signInWithLocalDemo(account)) throw error;
    try {
      return await RemoteLoyaltyRepository.open(key, account, demoStoreIds);
    } catch (retryError) {
      if (retryError instanceof LoyaltyApiError && retryError.status === 401) throw new Error('本地示例会话无法建立，请重试。');
      throw retryError;
    }
  }
}

export async function bindLoyaltyPage(mount: ParentNode): Promise<void> {
  disposeLoyaltyDialog();
  const root = mount.querySelector<HTMLElement>('[data-loyalty-page]'); if (!root) return;
  const path = root.dataset.path!.split('?')[0];
  const scope = resolveEffectiveScope();
  const account = getAuthenticatedEmail()?.trim() || '';
  const demo = account.toLowerCase() === DEMO_LOGIN_ACCOUNT && !isViewSwitchRestricted();
  const demoBrandView = demo && scope.perspective === 'brand';
  const storeOptions = demoBrandView ? getScopedFilterOptions().stores : getDemoScopeStores();
  const storeIds = demoBrandView ? brandStoresForPath(storeOptions.map(store => store.value), path) : scope.storeIds;
  const key = JSON.stringify([scope.perspective, scope.groupId, [...scope.brandIds].sort(), [...storeIds].sort()]);
  root.innerHTML = '<section class="loyalty-panel" role="status">正在读取会员数据…</section>';
  let repository: RemoteLoyaltyRepository;
  try {
    const org = demo ? loadChainBrandOrgForContext() : null;
    const demoStoreIds = org && org.groupId === scope.groupId
      ? [...new Set(org.brands.flatMap(brand => brand.stores.filter(store => store.status !== 'archived').map(store => store.storeId)))].sort()
      : [];
    repository = await openLoyaltyData(key, account, demoStoreIds);
  } catch (error) {
    if (!root.isConnected) return;
    if (account && error instanceof LoyaltyApiError && error.status === 401) {
      root.innerHTML = `<section class="loyalty-panel"><h2>登录会员数据服务</h2>
        <form data-service-login class="loyalty-service-form">
          <p data-form-error role="alert" class="loyalty-error" hidden></p>
          ${field('当前账号', input('username', account, 'text', 'readonly autocomplete="username"'))}
          ${field('密码', input('password', '', 'password', 'required autocomplete="current-password"'))}
          <div class="loyalty-actions"><button type="submit" class="loyalty-button loyalty-primary">登录</button></div>
        </form></section>`;
      const form = root.querySelector<HTMLFormElement>('[data-service-login]')!;
      const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (submit.disabled || getAuthenticatedEmail()?.trim().toLowerCase() !== account.toLowerCase()) return;
        submit.disabled = true;
        try {
          await loginLoyaltyService(account, String(new FormData(form).get('password')));
          if (root.isConnected) await bindLoyaltyPage(mount);
        } catch (error) {
          errorIn(form, (error as Error).message);
        } finally {
          submit.disabled = false;
        }
      });
    } else {
      root.innerHTML = `<section class="loyalty-panel"><p class="loyalty-error" role="alert">${esc(error instanceof Error ? error.message : '读取会员数据失败。')}</p>${button('重新加载', 'reload')}</section>`;
      root.querySelector('button')!.addEventListener('click', () => bindLoyaltyPage(mount));
    }
    return;
  }
  if (!root.isConnected) return;
  let message = '', failure = false, busy = false;
  let view: LoyaltyView;
  const access = currentBrandAccess(pageKey(path));
  const scopedState = () => {
    const full = repository.read(), allowed = new Set(storeIds), memberIds = new Set(full.members.filter(m => allowed.has(m.storeId)).map(m => m.id));
    return { ...full, priceUsages: (full.priceUsages ?? []).filter(row => allowed.has(row.storeId)), members: full.members.filter(m => memberIds.has(m.id)), pointEntries: full.pointEntries.filter(e => allowed.has(e.storeId)), coupons: full.coupons.filter(c => memberIds.has(c.memberId)), grants: full.grants.filter(g => allowed.has(g.storeId)), paidCards: full.paidCards.filter(c => memberIds.has(c.memberId)), tierChanges: full.tierChanges.filter(c => memberIds.has(c.memberId)), growthEntries: full.growthEntries.filter(c => memberIds.has(c.memberId)) };
  };
  const ctx: LoyaltyContext = {
    root, repository, state: scopedState(), canEdit: repository.user.role === 'admin' && (access === undefined || access === 'edit'),
    stores: storeOptions.filter(s => storeIds.includes(s.value)).map(s => ({ id: s.value, name: s.labelZh })),
    draw() {
      root.innerHTML = `<div class="loyalty-message ${failure ? 'loyalty-error' : ''}" role="status">${esc(message)}</div>${view.render()}`;
      view.bind();
    },
    notify(text, error = false) { message = text; failure = error; const box = root.querySelector<HTMLElement>('.loyalty-message'); if (box) { box.textContent = text; box.classList.toggle('loyalty-error', error); } },
    async save(change, text = '已保存。') {
      if (!ctx.canEdit || busy) return false;
      busy = true;
      try { await repository.update(change); ctx.state = scopedState(); message = text; failure = false; ctx.draw(); return true; }
      catch (error) { const text = (error as Error).message; ctx.notify(text, true); const form = root.querySelector<HTMLFormElement>('.loyalty-dialog form'); if (form) errorIn(form, text); return false; }
      finally { busy = false; }
    },
    async grantPaidCard(grant) {
      if (!ctx.canEdit || busy) return false;
      busy = true;
      try {
        await repository.grantPaidCard(grant); ctx.state = scopedState(); message = '权益会员已创建。'; failure = false; ctx.draw(); return true;
      } catch (error) {
        const form = root.querySelector<HTMLFormElement>('.loyalty-dialog form');
        if (form) errorIn(form, (error as Error).message);
        else ctx.notify((error as Error).message, true);
        return false;
      } finally { busy = false; }
    },
    async command(action, id, text) {
      if (!ctx.canEdit || busy) return false;
      busy = true;
      try { await repository.command(action, id); ctx.state = scopedState(); message = text; failure = false; ctx.draw(); return true; }
      catch (error) { const text = (error as Error).message; ctx.notify(text, true); const form = root.querySelector<HTMLFormElement>('.loyalty-dialog form'); if (form) errorIn(form, text); return false; }
      finally { busy = false; }
    },
  };
  const showMembers = (segmentId: string) => { view = createMembersView(ctx, segmentId); ctx.draw(); };
  view = path.endsWith('/members/list') ? createMembersView(ctx)
    : path.endsWith('/members/segments') ? createSegmentsView(ctx, showMembers)
    : path.endsWith('/plan/settings') ? createPlanView(ctx)
    : path.endsWith('/plan/tiers') ? createTiersView(ctx)
    : path.endsWith('/plan/points') ? createPointsView(ctx)
    : path.endsWith('/plan/tier-history') ? createTierHistoryView(ctx)
    : path.endsWith('/coupons/templates') ? createTemplatesView(ctx)
    : path.endsWith('/coupons/member-coupons') ? createMemberCouponsView(ctx)
    : path.endsWith('/coupons/package-settings') ? createPackagesView(ctx)
    : path.endsWith('/coupons/package-details') ? createPackageDetailsView(ctx)
    : path.endsWith('/benefits/config') ? createPaidPlansView(ctx)
    : path.endsWith('/benefits/details') ? createPaidCardsView(ctx)
    : path.endsWith('/coupons/gift-cards') ? createGiftSettingsView(ctx)
    : path.endsWith('/benefits/pricing') ? createMemberPricesView(ctx)
    : path.endsWith('/marketing/campaigns') ? createMarketingView(ctx, 'campaigns')
    : path.endsWith('/marketing/automation') ? createMarketingView(ctx, 'automation')
    : path.endsWith('/marketing/targeted') ? createMarketingView(ctx, 'targeted')
    : { render: () => `<section class="loyalty-panel"><div class="loyalty-cards">${[
      ['会员身份', '建立会员身份，记录会员资料与消费信息。', '/members/list', '会员管理'],
      ['忠诚经营', '配置积分、等级与成长规则。', '/plan/settings', '会员计划'],
      ['权益激励', '管理会员权益、优惠券与券包。', '/benefits/config', '权益会员'],
      ['营销触达', '配置注册、生日、升级与定期营销。', '/marketing/campaigns', '营销管理'],
    ].map(([name, description, href, label]) => `<article class="loyalty-card"><h3>${name}</h3><p>${description}</p><a href="#/members/loyalty${href}">${label} →</a></article>`).join('')}</div></section>`, bind() {} };
  ctx.draw();
}
