import { emptyState } from '../../src/loyalty/domain.ts';
export { assertSnapshotChanges, validateState } from '../../src/loyalty/validation.mjs';
export { emptyState };
export function parseScope(raw) {
  let scope; try { scope = JSON.parse(raw); } catch { throw Error('数据范围格式错误。'); }
  if (!Array.isArray(scope) || scope.length !== 4 || !['group-hq', 'brand', 'store'].includes(scope[0]) || scope[1] !== null && typeof scope[1] !== 'string' || !Array.isArray(scope[2]) || !Array.isArray(scope[3]) || [...scope[2], ...scope[3]].some(v => typeof v !== 'string' || !v || v.length > 200)) throw Error('数据范围不合法。');
  const [perspective, group, brands, stores] = scope;
  const tenant = group ? 'group:' + group : 'brands:' + JSON.stringify([...new Set(brands)].sort());
  if (!group && !brands.length) throw Error('缺少集团或品牌范围。');
  return { key: JSON.stringify(['group-hq', group, group ? [] : [...new Set(brands)].sort(), []]), tenant, stores: [...new Set(stores)] };
}
export function assertAccess(session, scope, write = false) {
  if (!session) { const error = Error('请登录会员数据服务。'); error.status = 401; throw error; }
  if (!session.user.tenants.includes('*') && !session.user.tenants.includes(scope.tenant) || write && session.user.role !== 'admin') { const error = Error('无权访问或修改此集团的会员数据。'); error.status = 403; throw error; }
}
