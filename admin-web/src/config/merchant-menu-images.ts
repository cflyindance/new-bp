import { isBrandPathAllowed } from '../auth/brand-access-runtime';
import { resolveDefaultAnchorBrandId } from '../auth/merchant-scope-context';
import { getUserSessionContext } from '../auth/session-permissions';
import { resolveEffectiveScope } from '../auth/session-scope';
import { isMerchantDemoAccount } from '../demo-scenario/demo-scenario-browser';
import { actionKey } from '../permissions/center-catalog';
import { migrateLegacyBrandId } from '../permissions/m-platform-store-scope';
import { readAppShellMode } from '../shell/app-shell-mode';
import { currentBrandAccess } from './brand-access-store';
import { getMerchantStores } from './enterprise-merchant-store';
import { MENU_IMAGES_PATH } from './menu-images-route';
import { isPathAllowedBySubscription } from './subscription-service-runtime';

const menuImageGrant = 'menu-management:menu-images';

export function merchantMenuImageScope() {
  const currentScope = resolveEffectiveScope();
  const scope = currentScope.perspective === 'brand'
    ? resolveEffectiveScope({ store: '', region: '' })
    : currentScope;
  const brands = [...new Set(scope.brandIds.map(migrateLegacyBrandId))];
  const anchor = resolveDefaultAnchorBrandId();
  const preferred = anchor && migrateLegacyBrandId(anchor);
  const brandId = brands.length === 1 ? brands[0] : brands.find(brand => brand === preferred);
  return { brandId, storeIds: scope.storeIds, perspective: scope.perspective };
}

export function merchantReadableMenuImageScope(brandId: string) {
  if (readAppShellMode() !== 'merchant' || !isBrandPathAllowed(MENU_IMAGES_PATH) || !isPathAllowedBySubscription(MENU_IMAGES_PATH)) return;
  const grant = getUserSessionContext()?.permissionSnapshot[menuImageGrant];
  if (grant ? !grant.enabled || grant.display === false : !isMerchantDemoAccount()) return;
  const scope = merchantMenuImageScope();
  if (scope.brandId === brandId) return scope;
}

export function merchantMayReadImages(brandId: string, storeId?: string): boolean {
  const scope = merchantReadableMenuImageScope(brandId);
  return Boolean(scope && (!storeId || scope.storeIds.includes(storeId)));
}

export function merchantMayEditImages(brandId: string): boolean {
  if (!merchantMayReadImages(brandId)) return false;
  const access = currentBrandAccess(actionKey(MENU_IMAGES_PATH, 'manage-images'));
  const grant = getUserSessionContext()?.permissionSnapshot[menuImageGrant];
  return access === 'edit' || access === undefined && (grant ? grant.l4EditMode === 'editable' : isMerchantDemoAccount());
}

export function merchantMayEditImageRules(brandId: string): boolean {
  if (!merchantMayEditImages(brandId)) return false;
  const scope = merchantMenuImageScope();
  const stores = getMerchantStores(brandId).filter(store => store.status !== 'archived' && store.status !== 'terminated');
  return scope.perspective !== 'store' && stores.length > 0 && stores.every(store => scope.storeIds.includes(store.storeId));
}
