/** M 平台自己的菜单和真实操作；不读取商家后台资源目录。 */
/** Display names only: route ids, resource keys and persisted role names stay unchanged. */
export const PERMISSION_ROLE_LABELS = {
  platformRole: '平台管理角色', merchantRole: '商户访问角色',
  platformTitle: '平台管理角色与权限', merchantTitle: '商户访问角色与权限',
  platformScope: '平台管理', merchantScope: '商户访问',
} as const;
export type MAccess = 'hidden' | 'read' | 'edit';
export interface MAction { id: string; title: string; selector: string; write: boolean }
export interface MPage { id: string; title: string; path: string; editable: boolean; actions: MAction[] }
export interface MModule { id: string; title: string; pages: MPage[] }
const action = (id: string, title: string, selector: string, write = true): MAction => ({ id, title, selector, write });
const page = (id: string, title: string, path: string, editable = true, actions: MAction[] = []): MPage => ({ id, title, path, editable, actions });
import { notificationPage, notificationPath } from '../config/activity-notifications';
const merchants = '/m-platform/merchants';
const permissions = '/m-platform/permissions';
export const PLATFORM_SUITE_PATH = '/m-platform/brand-decoration/suites';
export const PLATFORM_SUITE_OPERATION_PATH = '/m-platform/brand-decoration/suite-operations';
export const DECORATION_USAGE_PATH = '/m-platform/decoration-usage';
export const MERCHANT_ACTIVITY_TITLE = '门店活跃';
export const DEVICE_ACTIVITY_TITLE = '设备活跃';
export const DECORATION_USAGE_TITLE = '品牌装修';
export const M_MODULES: MModule[] = [
  { id: 'routing', title: '菜单与页面管理', pages: [page('routing', '菜单与页面管理', '/m-platform/nav-blueprint', true, [
    action('publish', '发布路由', '[data-nb-publish],[data-nb-publish-sync]'),
    action('restore', '恢复默认路由', '[data-nb-restore-custom],[data-nb-restore-system]'),
    action('sync', '同步平台预设', '[data-nb-sync-presets]'),
    action('delete', '删除一级导航', '[data-nb-delete-l1]'),
  ])] },
  { id: 'services', title: '服务与订阅', pages: [page('services', '服务包管理', `${permissions}/subscription-services`, true, [
    action('create', '新增服务包', '[data-sub-open-create]'),
    action('publish', '发布服务包', '[data-sub-publish],[data-sub-confirm-publish]'),
    action('disable', '停用服务包', '[data-sub-disable-package],[data-sub-disable-form][data-kind="package"],[data-package-action=disable],[data-package-confirm=disable]'),
    action('rollback', '回滚服务包', '[data-sub-rollback]'),
    action('shelf','服务包上下架','[data-package-action=off],[data-package-action=on],[data-package-confirm=off],[data-package-confirm=on]'),
    action('restore','恢复服务包','[data-package-action=restore],[data-package-confirm=restore]'),
    action('delete','删除服务包草稿','[data-package-action=delete],[data-package-confirm=delete]'),
  ]), page('subscriptions', '商家订阅', `${permissions}/merchant-subscriptions`, true, [
    action('create', '创建订阅', '[data-sub-create-subscription],[data-sub-entitlement-action=paid],[data-sub-entitlement-action=gift],[data-sub-entitlement-action=free]'),
    action('edit', '编辑待生效订阅', '[data-sub-operation=edit],[data-sub-edit-form]'),
    action('activate', '立即生效', '[data-sub-operation=activate],[data-sub-risk-form][data-operation="activate-subscription"]'),
    action('extend', '延长订阅', '[data-sub-operation=extend],[data-sub-extend-form],[data-sub-entitlement-action=extend]'),
    action('adjust-end', '提前结束订阅', '[data-sub-operation="adjust-end"],[data-sub-adjust-form]'),
    action('disable', '停用订阅', '[data-sub-operation=disable],[data-sub-risk-form][data-operation="disable-subscription"],[data-sub-entitlement-action=disable]'),
    action('cancel', '撤销待生效订阅', '[data-sub-operation=cancel],[data-sub-risk-form][data-operation="cancel-subscription"]'),
    action('audit', '查看订阅操作记录', '[data-sub-operation=audit]', false),
  ])] },
  { id: 'merchants', title: '商户管理中心', pages: [
    page('merchant-overview', '总览', `${merchants}/overview`, false),
    page('brands', '品牌管理', merchants, true, [
      action('impersonate', '进入商家后台', '[data-merchant-impersonate],[data-merchant-lifecycle="impersonate"]', false),
      action('lifecycle', '变更品牌状态', '[data-merchant-lifecycle]'),
      action('sync', '同步 CRM', '[data-merchant-crm-sync]'),
      action('product-images', '维护商品图片', '[data-mpi-batch],[data-mpi-change],[data-mpi-delete]'),
      action('capability-sync', '同步品牌能力', '[data-merchant-capability-sync]'),
    ]),
    page('stores', '门店管理', `${merchants}/stores`, true, [action('impersonate','进入门店后台','[data-store-impersonate]',false), action('status', '变更门店状态', '[data-merchant-store-status]')]),
    page('org-tree', '组织树', `${merchants}/org-tree`, false),
    page('reports', '报表 / SLA', `${merchants}/reports`, false),
    page('merchant-log', '变更记录', `${merchants}/change-log`, false),
  ] },
  { id: 'activity-analysis', title: '系统使用分析', pages: [
    page('merchant-activity', MERCHANT_ACTIVITY_TITLE, `${merchants}/activity`, false),
    page(notificationPage, '异常跟进', notificationPath, true, [
      action('follow', '记录跟进', '[data-command=follow]'),
      action('owners', '配置负责人', '[data-command=sales],[data-command=manager],[data-command=brand],[data-command=store]'),
      action('settings', '设置通知', '[data-command=settings]'),
      action('send', '模拟通知', '[data-command=preview],[data-command=check]'),
    ]),
    page('device-activity', DEVICE_ACTIVITY_TITLE, `${merchants}/device-activity`, false),
    page('decoration-usage', DECORATION_USAGE_TITLE, DECORATION_USAGE_PATH, false),
  ] },
  { id: 'brand-decoration', title: '品牌装修', pages: [
    page('platform-suites', '套件管理', PLATFORM_SUITE_PATH, true, [
      action('manage', '管理套件', '[data-suite-action=new],[data-suite-action=edit],[data-suite-action=publish],[data-suite-action=offline],[data-suite-action=delete]'),
      action('price', '管理定价', '[data-suite-action=price]'),
    ]),
  ] },
  { id: 'hardware', title: '硬件资产中心', pages: [
    page('hardware-overview', '总览', '/m-platform/hardware/overview', false),
    page('devices', '全量设备', '/m-platform/hardware/devices', false, [action('export', '导出设备', '[data-enterprise-hw-export]', false)]),
    page('alerts', '告警', '/m-platform/hardware/alerts', false),
  ] },
  { id: 'presets', title: '平台预设', pages: [page('presets', '平台预设', '/m-platform/platform-preset', true, [
    action('publish', '发布预设 / 管理展示区域', '[data-pp-publish],[data-bt-publish],[data-template-publish-confirm],[data-template-enable-confirm],[data-template-enabled],[data-display-region-write]'),
    action('sync', '同步商家', '[data-pp-sync-merchant]'),
    action('restore', '恢复默认预设', '[data-pp-restore-defaults]'),
  ])] },
  { id: 'permissions', title: '权限管理中心', pages: [
    page('permission-overview', '权限总览', `${permissions}/overview`, false),
    page('provider-roles',PERMISSION_ROLE_LABELS.merchantRole,`${permissions}/provider-roles`,true,[action('manage','管理商户访问授权','[data-provider-new],[data-provider-info],[data-provider-copy],[data-provider-delete],[data-provider-add-binding],[data-provider-binding],[data-provider-remove],[data-provider-save]')]),
    page('roles', PERMISSION_ROLE_LABELS.platformRole, `${permissions}/roles`, true, [
      action('create', '新建 / 复制角色', '[data-mp-do="new-role"],[data-mp-copy]'),
      action('edit', '编辑角色与权限', '[data-mp-edit],[data-mp-do="save-role"],[data-mp-do="save-grants"]'),
      action('delete', '删除角色', '[data-mp-delete]'),
    ]),
    page('staff', '员工与账号', `${permissions}/staff`, true, [
      action('assign', '分配角色', '[data-mp-assign],[data-mp-do="save-assignment"]'),
      action('account', '管理员工账号', '[data-mp-do="new-account"],[data-mp-account],[data-mp-toggle],[data-mp-account-delete]'),
    ]),
    page('permission-log', '变更记录', `${permissions}/change-log`, false),
  ] },
];
export const mModuleKey = (id: string): string => `m:module:${id}`;
export const mPageKey = (id: string): string => `m:page:${id}`;
export const mActionKey = (pageId: string, id: string): string => `m:action:${pageId}:${id}`;
export const M_PAGES = M_MODULES.flatMap(module => module.pages.map(p => ({ ...p, moduleId: module.id })));
export const M_RESOURCES = new Map<string, { kind: 'module' | 'page' | 'action'; parent: string; editable: boolean }>(M_MODULES.flatMap(module => [
  [mModuleKey(module.id), { kind: 'module', parent: '', editable: false }] as const,
  ...module.pages.flatMap(p => [
    [mPageKey(p.id), { kind: 'page', parent: mModuleKey(module.id), editable: p.editable }] as const,
    ...p.actions.map(a => [mActionKey(p.id, a.id), { kind: 'action', parent: mPageKey(p.id), editable: a.write }] as const),
  ]),
]));
export function mPageForPath(path: string): typeof M_PAGES[number] | undefined {
  path=path.split('?')[0];
  if(path==='/m-platform/permissions/provider-roles/change-log'){const provider=M_PAGES.find(p=>p.id==='provider-roles');return provider?{...provider,title:'变更记录'}:undefined;}
  // Independent navigation entry, reusing the existing preset permission resource.
  if(path==='/m-platform/business-menu-templates')return M_PAGES.find(p=>p.id==='presets');
  if(path==='/m-platform/display-regions'){const presets=M_PAGES.find(p=>p.id==='presets');return presets?{...presets,title:'广告位管理'}:undefined;}
  if(path==='/m-platform/permissions/provider-roles'||path==='/m-platform/permissions/provider-roles/change-log'){const provider=M_PAGES.find(p=>p.id==='provider-roles');if(provider)return {...provider,title:path.endsWith('/change-log')?'变更记录':PERMISSION_ROLE_LABELS.merchantTitle};}
  if (path === PLATFORM_SUITE_OPERATION_PATH) {
    const suites = M_PAGES.find(page => page.id === 'platform-suites');
    return suites && { ...suites, path, title: '操作记录' };
  }
  const exact = M_PAGES.find(p => p.path === path);
  if (exact) return exact.id === 'roles' ? {...exact, title: PERMISSION_ROLE_LABELS.platformTitle} : exact;
  if (path === permissions) return M_PAGES.find(p => p.id === 'permission-overview');
  if (path === `${permissions}/staff-accounts`) return M_PAGES.find(p => p.id === 'staff');
  if (path === '/m-platform/hardware') return M_PAGES.find(p => p.id === 'hardware-overview');
  const prefixes: [string, string][] = [
    [`${merchants}/device-activity/`, 'device-activity'],
    [`${merchants}/activity/`, 'merchant-activity'],
    [`${permissions}/subscription-services/`, 'services'], [`${permissions}/merchant-subscriptions/`, 'subscriptions'],
    [`${permissions}/provider-roles/`, 'provider-roles'], [`${permissions}/roles/`, 'roles'], [`${permissions}/staff/`, 'staff'],
    [`${merchants}/stores/`, 'stores'],
    ['/m-platform/hardware/devices/', 'devices'], ['/m-platform/nav-blueprint/', 'routing'],
    ['/m-platform/platform-preset/', 'presets'],
  ];
  const prefix = prefixes.find(([start]) => path.startsWith(start));
  if (prefix) return M_PAGES.find(p => p.id === prefix[1]);
  // 品牌详情使用品牌 ID 作为第一段；保留字不落入品牌权限。
  if (path.startsWith(`${merchants}/`)) return M_PAGES.find(p => p.id === 'brands');
  return undefined;
}
