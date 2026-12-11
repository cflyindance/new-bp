import { FOH_ORDER_AUDIT_PATH, renderFohOrderAudit, bindFohOrderAudit } from "./config/foh-order-audit";
import { renderPageStoreFilter } from "./ui/page-store-filter";
import { renderStoreInformationPage, bindStoreInformationSections } from "./config/store-information-ui";
import { MENU_IMAGES_PATH } from './config/menu-images-route';

import { bindProductImages, renderMerchantMenuImages } from './config/product-images-ui';
import {isBrandDecorationPath,renderBrandDecorationPage,bindBrandDecorationPage} from "./brand-decoration/ui";
import {renderServiceGate,renderServiceTrialNotice,bindServiceGate,canViewMerchantServiceCenter,renderMerchantServiceCenter} from './config/service-entitlement-ui';
import {installServiceEntitlementRuntime} from './config/service-entitlement-runtime';
import {isPaidMenuVisible} from './config/subscription-service-runtime';
import {isMerchantServiceCenterPath, MERCHANT_SERVICE_CENTER_PATH} from './config/app-routes';
import {ensurePublishedSubscriptionMenuTree} from './config/subscription-published-menu-tree';
import { bindNavigationSubmenuActions, renderNavigationRootButton } from './shell/navigation-submenu-actions';
import { currentMAccount } from './permissions/m-platform-store';
import { mCanVisit } from './permissions/m-platform-runtime';
import { M_PAGES } from './permissions/m-platform-catalog';
import { applyBrandOperationAccess, bindBrandRuntimeGuards } from './config/brand-access-store';
import { settingsCategoryItems, settingsCategoryViewGroups } from "./config/settings-category-model";
import {hasModuleSettingsCategorySidebar} from './config/settings-category-navigation';
import { renderSettingsCategoryLayout, bindSettingsCategoryLayouts } from "./config/settings-category-layout";
import { orderPresetSeq, orderCenterLegacyRedirect } from "./config/order-center-navigation";
import { flattenMemberNavigation } from "./config/member-center-navigation";
import { isNativeLoyaltyPath, renderLoyaltyPage, bindLoyaltyPage, bindLoyaltyNavigation } from "./loyalty/page";
import "./styles/app.css";
import "./styles/admin-motion.css";
import "./config/team-shift-scheduling.css";
import "./styles/mb-navigation.css";
import "./styles/mb-standard-list.css";
import { mountPayrollPage, type PayrollPageHandle } from "./team/payroll-page";
import { createPayrollPageContext } from "./team/payroll/payroll-context";
import { mountEmployeesPage, type EmployeesPageHandle } from "./team/employees-page";
import { createEmployeesPageContext } from "./team/employees/employees-context";
import { mountTipsPage, type TipsPageHandle } from "./team/tips-page";
import { createTipsPageContext } from "./team/tips/tips-context";
import { isTipsFullscreenRoute, parseTipsRoute } from "./team/tips/tips-navigation";
import { BUILD_STAMP } from "./generated/build-stamp";
import { embeddedPageSrc as buildEmbeddedPageSrc } from "./shell/embedded-page-src";
import { isStoreInformationPage, storeInformationLegacyRedirect } from "./config/store-information-navigation";
import {
  bindLoginPage,
  isAuthenticated,
  LOGIN_PATH,
  renderLoginPage,
  DEMO_LOGIN_ACCOUNT,
  getAuthenticatedEmail,
} from "./auth/login";
import {
  DEFAULT_LOCKED_STORE_ID,
  getDemoScopeStores,
  formatScopeFilterLabel,
  getScopedFilterOptions,
  isChainOrgTier,
  isStoreScopeLocked,
  readScopeFilters,
  shouldShowBrandScopeFilter,
  getBrandViewSwitchOptions,
  getBrandViewStoreCounts,
  switchBrandView,
  shouldShowHeaderStoreScopeFilter,
  isViewSwitchRestricted,
  clearLegacyHeaderRegionFilter,
  shouldShowMerchantGroupSwitcher,
  resetScopeFiltersForGroupChange,
  syncSessionForAuthenticatedUser,
  refreshSessionOnMount,
  syncScopeFilterMetaForEmbeddedPages,
  ensureInPageDefaultStoreSelected,
  writeScopeFilters,
} from "./auth/session-scope";
import { bindPageStorePicker, wrapPageStoreConfigContent } from "./shell/page-store-picker";
import { TEAM_EMPLOYEE_ROSTER_STORAGE_KEY, ensurePresetEmployeesForScopeStores, synchronizeDemoEmployeeRoster } from "./config/team-employee-roster-scope";
import { ensureDemoScenario, isMerchantDemoAccount } from "./demo-scenario/demo-scenario-browser";
import { bindOrderListUi, isOrderListPath, renderOrderListPageContent } from "./config/order-list-pages";
import { bindDemoCommerceStoreFilter, readDemoDashboardValues, renderDemoCommercePage } from "./config/demo-commerce-pages";
import { formatScopeAggregationNote, resolveScopeAggregationMeta } from "./auth/scope-aggregation";
import { bindEffectiveScopeChangeListener, describeEffectiveScope, resolveEffectiveScope } from "./auth/effective-scope-api";
import { resolveDefaultAnchorBrandId, isBrandDataPerspective } from "./auth/merchant-scope-context";
import { bindSidebarUserCenter } from "./auth/user-center";
import { bindSidebarPopup, bindSidebarUtilities, renderSidebarUtilities } from "./shell/sidebar-utilities";
import { openConfirmDialog } from "./ui/app-confirm-dialog";
import { adminMotion, afterAdminMotion, bindAdminTabMotion, playAdminMotion, revealAdminContent, slideAdminNavigationIn, slideAdminNavigationOut } from "./ui/admin-motion";
import { getMPlatformStoreScopeMeta } from "./permissions/m-platform-store-scope";
import { bindLoginLogsPage, isLoginLogsPath, renderLoginLogsPage } from "./log-management/login-logs-ui";
import {
  NAV_MODULES,
  PRODUCT_CENTER_DEEP_NAV,
  type NavModule,
  type ProductCenterSidebarSubchild,
  type ProductCenterSidebarSubItem,
  MENU_TAX_TYPES_SUBNAV,
  getActiveMenuTaxSubPath,
  BRAND_PRODUCTS_SUBNAV,
  getActiveBrandProductsSubPath,
  isBrandProductsTertiaryPath,
  BRAND_MENU_SUBNAV,
  getActiveBrandMenuSubPath,
  isBrandMenuTertiaryPath,
  STORE_MENU_SUBNAV,
  getActiveStoreMenuSubPath,
  isStoreMenuTertiaryPath,
  BRAND_SEASONING_MGMT_SUBNAV,
  getBrandSeasoningMgmtDefaultPath,
  getActiveBrandSeasoningMgmtSubPath,
  BRAND_TAGS_MGMT_SUBNAV,
  getBrandTagsMgmtDefaultPath,
  getActiveBrandTagsMgmtSubPath,
  BRAND_RECIPES_MGMT_SUBNAV,
  getBrandRecipesMgmtDefaultPath,
  getActiveBrandRecipesMgmtSubPath,
  SETTINGS_OVERVIEW_DEVICE_LINKS,
  DEVICE_MANAGEMENT_HARDWARE_SUBNAV,
  getActiveDeviceManagementHardwareSubPath,
  isDeviceManagementHardwarePath,
  getDeviceManagementHardwareDefaultPath,
  TIPS_MANAGEMENT_SUBNAV,
  getTipsManagementDefaultPath,
  getActiveTipsManagementSubPath,
  isTipsManagementTertiaryPath,
  TEAM_REPORTS_SUBNAV,
  getTeamReportsDefaultPath,
  getActiveTeamReportsSubPath,
  isTeamReportsTertiaryPath,
  MARKETING_SHEET_SUBNAV,
  getActiveMarketingSheetSubPath,
  findMarketingNavTitle,
  PRODUCT_CENTER_MAIN_SHEET_SETTINGS_SUBNAV,
  getActiveProductCenterMainSettingsSubPath,
  MARKETING_SHEET_SETTINGS_SUBNAV,
  getActiveMarketingSettingsSubPath,
  PROMOTIONS_MGMT_SUBNAV,
  getActivePromotionsMgmtSubPath,
  PROMOTIONS_SHEET_SETTINGS_SUBNAV,
  getActivePromotionsSettingsSubPath,
  MEMBERS_SHEET_SUBNAV,
  getActiveMembersSheetSubPath,
  getMembersSheetSidebarChildActivePath,
  MEMBERS_SHEET_SETTINGS_SUBNAV,
  getActiveMembersSettingsSubPath,
  GIFT_CARDS_SHEET_MAIN_SUBNAV,
  GIFT_CARDS_SHEET_SETTINGS_SUBNAV,
  GIFT_CARDS_SHEET_SUBNAV,
  getActiveGiftCardsSheetSubPath,
  isReportsCenterHubPath,
  REPORTS_SHEET_SUBNAV,
  getActiveReportsSheetSubPath,
  getReportsSheetSidebarChildActivePath,
  PRINT_SHEET_SUBNAV,
  getActivePrintSheetSubPath,
  findPrintNavTitle,
  isReservationsHubPath,
  RESERVATIONS_SHEET_SUBNAV,
  getActiveReservationsSheetSubPath,
  findReservationsNavTitle,
  getActiveNavModuleSheetSubPath,
  navModuleChildrenAsSheetSubnav,
  FINANCE_SHEET_SUBNAV,
  FINANCE_SHEET_SETTINGS_SUBNAV,
  getActiveFinanceSheetSubPath,
  getActiveFinanceSettingsSubPath,
} from "./config/navigation";
import {
  getDefaultNavModuleIds,
  getSidebarOrderedNavModules,
  hasSavedCustomNavModuleOrder,
  readSidebarMoreExpandedExplicit,
  readSidebarNavLayoutPreset,
  readSidebarNavSortMode,
  splitSidebarNavModules,
  writeCustomNavModuleOrder,
  writeSidebarMoreExpanded,
  writeSidebarNavSortMode,
  type SidebarNavLayoutPreset,
  type SidebarNavSortMode,
} from "./config/sidebar-nav-order";
import {
  findFinanceRegisterAuditTitle,
  isFinanceRegisterAuditPath,
  renderFinanceRegisterAuditPageContent,
  bindFinanceRegisterAuditUi,
} from "./config/finance-register-audit-pages";
import {
  bindNotificationsHubUi,
  isNotificationsHubFeaturePath,
  renderNotificationsHubPageContent,
} from "./config/notifications-hub-pages";
import {
  isFohBrandMenuPath,
  renderFohBrandMenuPage,
  FOH_BRAND_MENU_PATH,
} from "./config/foh-brand-menu-settings-ui";
import {
  bindTeamShiftSchedulingUi,
  synchronizeDemoTeamSchedule,
  isTeamShiftSchedulingPath,
  renderTeamShiftSchedulingPage,
} from "./config/team-shift-scheduling-ui";
import {
  bindTeamBreaksOvertimeUi,
  isTeamBreaksOvertimePath,
  renderTeamBreaksOvertimePage,
  syncTeamBreaksOvertimeSession,
} from "./config/team-breaks-overtime-ui";
import {
  bindTeamClockInUi,
  isTeamClockInPath,
  renderClockLateGraceSettingRowHtml,
  renderTeamClockInPage,
  requestTeamClockInRecordsTab,
  shouldShowTeamClockInSaveBar,
} from "./config/team-clock-in-ui";
import {
  bindTeamReportsCloudNoticeUi,
  renderTeamReportsCloudNoticeDialog,
  requestTeamReportsCloudNotice,
} from "./config/team-reports-notice-ui";
import {
  bindTeamTrainingPerformanceUi,
  isTeamTrainingPerformancePath,
  renderTeamTrainingPerformancePage,
} from "./config/team-training-performance-ui";
import {
  getTeamSettingItemsBySeqs,
  renderTeamSettingsEmbedSection,
  renderTeamSettingsTabPanel,
  TEAM_BREAKS_OVERTIME_BREAK_RULES_SETTING_SEQS,
  TEAM_CLOCK_IN_SETTING_GROUPS,
  TEAM_CLOCK_IN_SETTING_SEQS,
  TEAM_SHIFT_SCHEDULING_SETTING_SEQS,
} from "./config/team-settings-embed-ui";
import {
  getModuleSettingsCatalog,
  getModuleSettingsCategoryPath,
  slugifyModuleSettingsGroupKey,
  groupCatalogItemsByCategory,
  type ModuleSettingCatalogHub,
  type ModuleSettingCatalogItem,
} from "./config/module-settings-catalog";
import {
  type AiAssistantReply,
  processAiAssistantSettingsQuery,
} from "./config/ai-assistant-settings";
import { decodeAiSettingConfirmPayload } from "./config/ai-assistant-setting-confirm";
import {
  persistAiSettingMutations,
  type AiSettingMutation,
} from "./config/module-settings-ai-editable";
import { packingSlipOrderTypeCheckboxFieldId } from "./config/module-settings-packing-slip-order-type-ui";
import {
  bindFohSettingsViewMode,
  getFohLineViewGroups,
  getFohSettingsByLineActiveGroup,
  getFohSettingsByLineCategoryPath,
  getFohSettingsByLineGroupSlugFromPath,
  getFohSettingsByLineId,
  isFohSettingsByLinePath,
  isFohSettingsPath,
  readFohSettingsLastLineId,
  renderFohSettingsByLineIntroCard,
  renderFohSettingsByLineSidebar,
  renderFohSettingsViewModeBar,
  FOH_BY_LINE_PREFIX,
  FOH_SETTINGS_PATH,
  FOH_VIEW_MODE_STORAGE_KEY,
  getFohSettingsByLinePath,
  type FohLineViewGroup,
} from "./config/foh-settings-by-line-ui";
import {
  normalizeLegacyFohSettingsPath,
} from "./config/foh-settings-group-keys";
import {
  applyFohByLineUiSuppressions,
  getActiveFohByLineIdFromDom,
  getFohByLineRenderContext,
  readFohByLineToggleState,
  setFohByLineRenderContext,
  writeFohByLineToggleState,
} from "./config/foh-settings-by-line-toggle";
import { fohLineNavLabel, type FohLineNavId } from "./config/foh-settings-line-scope";
import { bindPermissionsRbac, isPermissionsRbacPath, renderPermissionsRbacPage } from "./permissions/rbac-ui";
import {normalizePermissionCenterPath} from './permissions/center-routes';
import { applyModuleSettingsRbacAccess } from "./permissions/rbac-setting-access";
import {
  bindPlatformPreset,
  findPlatformPresetPageTitle,
  isPlatformPresetPath,
  renderPlatformPresetPage,
  guardMerchantPlatformPresetPath,
} from "./config/platform-preset-ui";
import {
  bindDeploymentUi,
  isDeploymentLogPath,
  renderDeploymentLogPage,
  renderSeasoningDistributionLogPage,
  SEASONING_DISTRIBUTION_LOG_PATH,
  resolveLegacyDistributionLogRedirect,
} from "./config/deployment-ui";
import { bindDeploymentAutoTrigger, notifyConfigSaved } from "./config/deployment-auto-trigger";
import { getSettingTitleBySeq } from "./config/deployment-change-buffer";
import {
  formatProductLineList,
  recordModuleSettingDeploymentChange,
  resolveSettingsPathForChange,
  resolveSettingsPathForSeq,
} from "./config/module-settings-deployment-change";
import { getModuleSettingsBasePath } from "./config/module-settings-catalog";
import {
  bindPageSaveBar,
  renderPageSaveBar,
  shouldRenderPageSaveBar,
  wrapPageWithSaveBar,
} from "./config/page-save-bar-ui";
import { confirmAndTriggerPageSaveAndDeploy } from "./config/deployment-page-trigger";
import { getPageSavePendingCount, isPageSavePending } from "./config/page-save-registry";
import { openHubSearchLeaveConfirmDialog } from "./config/hub-search-leave-confirm-dialog";
import { bindPageSaveGuard, syncPageSaveGuardPath } from "./config/page-save-guard";
import { withPageInitialization } from "./config/page-initialization";
import { bindIframeSaveDeployBridge } from "./config/iframe-save-deploy-bridge";
import { bindMarketingScreensaverFullscreenFlow } from "./config/marketing-screensaver-fullscreen";
import { ensureDisplayDemo } from "./marketing-display/demo";
import { isMarketingDisplayPath, renderMarketingDisplayPage, bindMarketingDisplayPage } from "./marketing-display/ui";
import { bindTipOutRulesFullscreenFlow } from "./config/tipout-rules-fullscreen";
import {
  isPageBatchSavePath,
  discardPageDraft,
  resolvePageSaveKey,
  resolveCurrentPageSaveKey,
  setPageDraftFohToggle,
  setPageDraftToggle,
} from "./config/page-settings-draft";
import {
  getActiveSettingEditContext,
  hubSearchEditScopeKey,
  setActiveSettingEditContext,
} from "./config/module-setting-edit-context";
import { MERCHANT_PLATFORM_PRESET_SCOPE, isMerchantPlatformPresetPath, isMPlatformPresetPath } from "./config/platform-preset-scope";
import {
  enterEmenuLocalShell,
  enterKioskLocalShell,
  enterLegacyBShell,
  enterMPlatformShell,
  enterPitShell,
  exitEmenuLocalShell,
  exitKioskLocalShell,
  exitLegacyBShell,
  exitMPlatformShell,
  isEmenuLocalShellMode,
  isKioskLocalShellMode,
  isLegacyBShellMode,
  isMPlatformShellMode,
  isPitShellMode,
  writeAppShellMode,
} from "./shell/app-shell-mode";
import {
  bindViewSwitchControl,
  ensureMvpGroupHqViewSwitchHidden,
  ensureMvpMPlatformViewSwitchHidden,
  switchToBrandView,
} from "./shell/view-switch-control";
import { bindVersionSwitchControl } from "./shell/version-switch-control";
import { mountDemoSwitchFab, unmountDemoSwitchFab } from "./shell/demo-switch-control";
import {
  filterModuleSettingGroupsForProductVersion,
  filterModuleSettingItemsForProductVersion,
  isFutureVersionDiffModuleSettingGroupKey,
  isFutureVersionDiffModuleSettingSeq,
  isFutureVersionDiffNavModule,
  isFutureVersionDiffSettingsNavChild,
  isMvpHiddenModuleSettingSeq,
  isMvpProductVersion,
  shouldShowAiAssistantControl,
  shouldShowFohSettingsViewModeControl,
  shouldShowMPlatformViewSwitchOption,
  shouldShowRestartOnboardingControl,
  syncProductVersionDocumentAttribute,
} from "./config/product-version";
import { bindProviderSessionRevalidation, bindImpersonationBanner, consumeDelegatedBackendEntry, renderImpersonationBanner } from "./config/enterprise-merchant-impersonate";
import { bindChainBrandOrgSyncListener, listMPlatformGroupsForMerchantBackend, resolveChainBrandContext, writeActiveMerchantGroupId } from "./config/merchant-chain-brand-sync";
import {
  bindChainBrandMgmtControls,
  isChainBrandMgmtPath,
  renderChainBrandMgmtPage,
} from "./config/merchant-chain-brand-ui";
import {
  bindBrandStoreListControls,
  isBrandStoreListPath,
  renderBrandStoreListPage,
} from "./config/merchant-brand-store-list-ui";
import {
  bindGroupStoreListControls,
  isGroupStoreListPath,
  renderGroupStoreListPage,
} from "./config/merchant-group-store-list-ui";
import {
  bindMPlatformShell,
  isMPlatformContentPath,
  mountMPlatformShell,
} from "./shell/m-platform-shell";
import {
  bindEmenuLocalShell,
  mountEmenuLocalShell,
} from "./shell/emenu-local-shell";
import {
  EMENU_LOCAL_DEFAULT_PATH,
  isEmenuLocalContentPath,
  normalizeEmenuLocalPath,
} from "./shell/emenu-local-routes";
import { bindKioskLocalShell, mountKioskLocalShell } from "./shell/kiosk-local-shell";
import {
  KIOSK_LOCAL_DEFAULT_PATH,
  isKioskLocalContentPath,
  normalizeKioskLocalPath,
} from "./shell/kiosk-local-routes";
import { beginLegacyBVisit, bindLegacyBShell, mountLegacyBShell } from "./shell/legacy-b-shell";
import {
  isLegacyBContentPath,
  normalizeLegacyBPath,
} from "./shell/legacy-b-routes";
import { bindPitShell, mountPitShell } from "./pit/pit-shell";
import { handlePitInShellNavigation } from "./pit/pit-shell";
import { guardPitRouteMount } from "./pit/pit-navigation-guard";
import {
  isPitContentPath,
  normalizePitPath,
  PIT_DEFAULT_PATH,
} from "./pit/pit-routes";
import { NAV_BLUEPRINT_ROUTE_PREFIX } from "./config/nav-blueprint-ui";
import {
  filterModuleSettingsGroupsForPreset,
  getFirstAllowedModuleSettingsPath,
  isModuleSettingsPathAllowedByPreset,
} from "./config/platform-preset-settings-filter";
import {
  ensureMvpDefaultPlatformPresetOnboardingSkipped,
  isPlatformPresetOnboardingPath,
  mountPlatformPresetOnboardingShell,
  needsPlatformPresetOnboarding,
  ONBOARDING_PATH,
  restartPlatformPresetOnboardingFromStart,
} from "./config/platform-preset-onboarding";
import { filterVisibleNavModules, isMvpHiddenSettingsNavChild, isNavModuleVisible } from "./permissions/nav-access";
import {
  filterNavItemsByPlatformPreset,
  filterNavModulesByPlatformPreset,
  filterSheetSubnavByPlatformPreset,
  getFilteredNavModuleSheetSubnav,
  getFirstAllowedNavPath,
  isPathAllowedByPlatformPreset,
  isPresetL2Enabled,
} from "./config/platform-preset-nav-filter";
import {
  buildHubSearchIndex,
  installMenuSearchPathVisibility,
  clearAllHubSheetSearch,
  clearHubSheetSearch,
  consumeHubSearchFocusTarget,
  consumeHubSheetSearchInputRefocus,
  filterSheetSubnavForHubSearch,
  filterSubnavBySearchPaths,
  getHubSheetDomId,
  getHubSheetSearchKeepPaths,
  getHubSheetSearchQuery,
  isHubSheetSearchEnabled,
  listHubSheetSearchHubIds,
  markHubSheetSearchInputRefocus,
  navPathsToKeepFromHits,
  queryHubSearchIndex,
  renderHubSearchResultsPane,
  renderHubSheetNavEmpty,
  renderHubSheetSearchBox,
  setHubSearchFocusTarget,
  setHubSheetSearchQuery,
  shouldEnterHubSearch,
  type HubSearchHit,
} from "./config/hub-sheet-search";
import { APP_NAV_HOME_PATH, isNavHomePath, readAppHashPath } from "./config/app-routes";
import {
  bindStaffAccountsPage,
  isStaffAccountsPath,
  renderStaffAccountsPage,
} from "./permissions/staff-accounts-ui";
import {
  getModuleSettingFormRow,
  isModuleSettingGenericFormRowSeq,
  readModuleSettingCheckbox,
  readModuleSettingColor,
  readModuleSettingNumber,
  readModuleSettingRadio,
  writeModuleSettingCheckbox,
  writeModuleSettingColor,
  writeModuleSettingNumber,
  writeModuleSettingRadio,
  type ModuleSettingFormRowConfig,
  type ModuleSettingRadioOption,
} from "./config/module-settings-form-ui";
import {
  getModuleSettingNestedGroup,
  isModuleSettingNestedParentSeq,
  readModuleSettingFieldNumber,
  readModuleSettingRadio as readModuleSettingNestedRadio,
  readModuleSettingText,
  writeModuleSettingFieldNumber,
  writeModuleSettingRadio as writeModuleSettingNestedRadio,
  writeModuleSettingText,
  type ModuleSettingNestedCopyFormField,
  type ModuleSettingNestedConditionalDishTagsField,
  type ModuleSettingNestedDishComboField,
  type ModuleSettingNestedDishMutexField,
  type ModuleSettingNestedDishTagsField,
  type ModuleSettingNestedField,
  type ModuleSettingNestedFieldPart,
  type ModuleSettingNestedHintField,
  type ModuleSettingNestedMenuStructureByLineField,
  type ModuleSettingNestedTextInputField,
} from "./config/module-settings-nested-ui";
import {
  bindModuleSettingsDishRules,
  renderDishComboRulesHtml,
  renderDishMutexRulesHtml,
  renderStandaloneDishPickerHtml,
  renderStandaloneMenuStructureByLinePickerHtml,
} from "./config/module-settings-dish-rules-ui";
import {
  bindGuestFacingLocaleControls,
  isModuleSettingLocaleDefaultSeq,
  isModuleSettingLocaleSelectSeq,
  isSystemDefaultLocaleSeq,
  renderGuestFacingLocaleDefaultEditorHtml,
  renderGuestFacingLocaleSelectEditorHtml,
  renderLanguageLocalizationGroupIntroHtml,
  renderSystemDefaultLocaleRadiosHtml,
} from "./config/module-settings-locale-ui";
import {
  bindModuleSettingMenuGroupPickers,
  isModuleSettingMenuGroupSelectSeq,
  menuGroupStorageFieldId,
  renderMenuGroupPickerHtml,
} from "./config/module-settings-menu-group-ui";
import {
  bindGuestMenuGroupByLineUi,
  isGuestMenuGroupByLineSeq,
  renderGuestMenuGroupByLinePanelHtml,
} from "./config/module-settings-guest-menu-group-by-line-ui";
import {
  bindPosOrderToolbarGroups,
  isPosOrderToolbarGridHostSeq,
  renderPosOrderToolbarGroupsGridHtml,
  shouldSkipPosOrderToolbarCatalogRow,
} from "./config/module-settings-pos-order-toolbar-ui";
import {
  bindKitchenTicketMarginControls,
  isKitchenTicketMarginHostSeq,
  renderKitchenTicketMarginRowHtml,
  shouldSkipKitchenTicketMarginRangeRow,
} from "./config/module-settings-kitchen-ticket-margin-ui";
import {
  isKitchenOrderTypeMultiselectSeq,
  kitchenOrderTypeCheckboxFieldId,
  renderKitchenOrderTypeMultiselectHtml,
} from "./config/module-settings-kitchen-order-type-ui";
import {
  isKitchenSettingsPath,
  renderKitchenSettingsGroupHintHtml,
  renderKitchenSettingsHubIntroHtml,
} from "./config/module-settings-kitchen-group-ui";
import {
  isKdsDisplaySettingsPath,
  renderKdsDisplaySettingsGroupHintHtml,
  renderKdsDisplaySettingsHubIntroHtml,
} from "./config/module-settings-kds-display-group-ui";
import {
  isKdsWorkflowSettingsPath,
  renderKdsWorkflowSettingsGroupHintHtml,
  renderKdsWorkflowSettingsHubIntroHtml,
} from "./config/module-settings-kds-workflow-group-ui";
import {
  bindKdsTerminalSettingsControls,
  isKdsCountSuffixSeq,
  isKdsFlowMapHostSeq,
  isKdsLayoutSeq,
  isKdsOrderTypeStyleHostSeq,
  isKdsPartialCompleteHostSeq,
  isKdsReminderHostSeq,
  isKdsRingDefaultHostSeq,
  isKdsRingInstanceSeq,
  isKdsStatusPipelineHostSeq,
  isKdsSubitemFlowHostSeq,
  isKdsThemeColorSeq,
  KDS_SUBITEM_FLOW_HOST_SEQ,
  renderKdsCountSuffixRowHtml,
  renderKdsFlowMapControlsHtml,
  renderKdsLayoutRowHtml,
  renderKdsOrderTypeStylesHtml,
  renderKdsPartialCompleteFlowHtml,
  renderKdsReminderLadderHtml,
  renderKdsRingDefaultHtml,
  renderKdsRingInstanceRulesHtml,
  renderKdsStatusPipelineHtml,
  renderKdsThemeColorRowHtml,
  setKdsPartialFlowSelectEnabled,
  setKdsSubitemDisableMainClickVisible,
  shouldSkipKdsMergedCatalogRow,
} from "./config/module-settings-kds-terminal-ui";
import {
  isPrintSettingsPath,
  renderPrintSettingsGroupHintHtml,
  renderPrintSettingsHubIntroHtml,
} from "./config/module-settings-print-group-ui";
import {
  bindPrintDishCodeByTicketUi,
  isPrintDishCodeByTicketSeq,
  renderPrintDishCodeTicketsMultiselectHtml,
} from "./config/module-settings-print-dish-code-ui";
import {
  bindTakeoutEnhancedDisplayUi,
  isTakeoutEnhancedDisplaySeq,
  renderTakeoutEnhancedDisplayMultiselectHtml,
} from "./config/module-settings-takeout-enhanced-display-ui";
import {
  bindTableSelectionPageUi,
  ensureTableSelectionPageToggleMigrated,
  isTableSelectionPageSeq,
  renderTableSelectionPagePanelHtml,
  setTableSelectionPagePanelVisible,
  shouldSkipTableSelectionPageMergedSeq,
} from "./config/module-settings-table-selection-page-ui";
import {
  bindSingleTableNoMultiOrderUi,
  ensureSingleTableNoMultiOrderToggleMigrated,
  isSingleTableNoMultiOrderSeq,
  renderSingleTableNoMultiOrderPanelHtml,
  setSingleTableNoMultiOrderPanelVisible,
} from "./config/module-settings-single-table-order-limit-ui";
import {
  bindAutoClearTableUi,
  ensureAutoClearTableToggleMigrated,
  isAutoClearTableSeq,
  renderAutoClearTablePanelHtml,
  setAutoClearTablePanelVisible,
} from "./config/module-settings-auto-clear-table-ui";
import {
  bindClearTableButtonUi,
  ensureClearTableButtonLinesDefault,
  ensureClearTableButtonToggleMigrated,
  isClearTableButtonSeq,
  renderClearTableButtonPanelHtml,
  setClearTableButtonPanelVisible,
  syncClearTableButtonLinesWithMaster,
} from "./config/module-settings-clear-table-button-ui";
import {
  bindAllowChangeServerUi,
  ensureAllowChangeServerToggleMigrated,
  isAllowChangeServerSeq,
  renderAllowChangeServerPanelHtml,
  setAllowChangeServerPanelVisible,
} from "./config/module-settings-allow-change-server-ui";
import {
  bindHomePasswordAuthUi,
  ensureHomePasswordAuthToggleMigrated,
  isHomePasswordAuthSeq,
  renderHomePasswordAuthPanelHtml,
  setHomePasswordAuthPanelVisible,
} from "./config/module-settings-home-password-auth-ui";
import {
  bindGuestChangePartySizeUi,
  ensureGuestChangePartySizeToggleMigrated,
  isGuestChangePartySizeSeq,
  renderGuestChangePartySizePanelHtml,
  setGuestChangePartySizePanelVisible,
} from "./config/module-settings-guest-change-party-size-ui";
import {
  isMaxGuestsPerOrderSeq,
  renderMaxGuestsPerOrderPanelHtml,
  bindMaxGuestsPerOrderUi,
} from "./config/module-settings-max-guests-per-order-ui";
import {
  isOrderTimeoutReminderSeq,
  renderOrderTimeoutReminderPanelHtml,
  bindOrderTimeoutReminderUi,
} from "./config/module-settings-order-timeout-reminder-ui";
import {
  bindCustomDividerNameUi,
  ensureCustomDividerNameToggleMigrated,
  isCustomDividerNameSeq,
  renderCustomDividerNamePanelHtml,
  setCustomDividerNamePanelVisible,
} from "./config/module-settings-custom-divider-name-ui";
import {
  isEmenuCustomMessageSeq,
  renderEmenuCustomMessagePanelHtml,
  bindEmenuCustomMessageUi,
} from "./config/module-settings-emenu-custom-message-ui";
import {
  bindChildExcludedFromOrderLimitUi,
  ensureChildExcludedFromOrderLimitToggleMigrated,
  isChildExcludedFromOrderLimitSeq,
  renderChildExcludedFromOrderLimitPanelHtml,
  setChildExcludedFromOrderLimitPanelVisible,
} from "./config/module-settings-child-excluded-from-order-limit-ui";
import {
  bindSendKitchenWholeOrderUi,
  ensureSendKitchenWholeOrderToggleMigrated,
  isSendKitchenWholeOrderSeq,
  renderSendKitchenWholeOrderPanelHtml,
  setSendKitchenWholeOrderPanelVisible,
} from "./config/module-settings-send-kitchen-whole-order-ui";
import {
  bindSendKitchenAfterCheckoutUi,
  ensureSendKitchenAfterCheckoutToggleMigrated,
  isSendKitchenAfterCheckoutSeq,
  renderSendKitchenAfterCheckoutPanelHtml,
  setSendKitchenAfterCheckoutPanelVisible,
} from "./config/module-settings-send-kitchen-after-checkout-ui";
import {
  bindAutoKitchenSendPaymentUi,
  ensureAutoKitchenSendPaymentToggleMigrated,
  isAutoKitchenSendPaymentSeq,
  renderAutoKitchenSendPaymentPanelHtml,
  setAutoKitchenSendPaymentPanelVisible,
} from "./config/module-settings-auto-kitchen-send-payment-ui";
import {
  bindGuestNamePageUi,
  ensureGuestNamePageToggleMigrated,
  isGuestNamePageSeq,
  renderGuestNamePagePanelHtml,
  setGuestNamePagePanelVisible,
} from "./config/module-settings-guest-name-display-page-ui";
import {
  bindGuestPhoneDisplayPageUi,
  ensureGuestPhoneDisplayPageToggleMigrated,
  isGuestPhoneDisplayPageSeq,
  renderGuestPhoneDisplayPagePanelHtml,
  setGuestPhoneDisplayPagePanelVisible,
} from "./config/module-settings-guest-phone-display-page-ui";
import {
  bindGuestPhoneRequiredUi,
  isGuestPhoneRequiredSeq,
  renderGuestPhoneRequiredPanelHtml,
  setGuestPhoneRequiredPanelVisible,
} from "./config/module-settings-guest-phone-required-ui";
import {
  bindTableDeliveryMealCardUi,
  isTableDeliveryMealCardSeq,
  renderTableDeliveryMealCardPanelHtml,
  setTableDeliveryMealCardPanelVisible,
} from "./config/module-settings-table-delivery-meal-card-ui";
import {
  bindWaitTimeDisplayUi,
  isWaitTimeDisplayCurrentOrderSeq,
  isWaitTimeDisplayRangeSeq,
  isWaitTimeDisplayToggleSeq,
  renderWaitTimeDisplayCurrentOrderPanelHtml,
  renderWaitTimeDisplayRangePanelHtml,
  setWaitTimeDisplayLinesPanelVisible,
} from "./config/module-settings-wait-time-display-ui";
import {
  bindWaitTimeDisplayStyleUi,
  isWaitTimeDisplayStyleSeq,
  renderWaitTimeDisplayStylePanelHtml,
} from "./config/module-settings-wait-time-style-ui";
import {
  isWaitTimeCalculationSeq,
  renderWaitTimeCalculationEditorHtml,
} from "./config/module-settings-wait-time-calculation-ui";
import {
  bindFohMenuOrderLimitsUi,
  getMenuOrderLimitTabForSeq,
  getMenuOrderLimitTabHref,
  isMenuOrderLimitDishRuleSeq,
  isMenuOrderLimitPageSettingSeq,
  MENU_ORDER_LIMITS_BASE,
  refreshMenuOrderLimitTabBadges,
  releaseFohMenuOrderLimitsFullscreen,
  renderFohMenuOrderLimitsPanel,
} from "./config/foh-menu-order-limits-ui";
import { MENU_ORDER_OTHER_SETTINGS_PATH } from "./config/menu-order-other-settings-navigation";
import {
  bindFohBuffetRulesUi,
  releaseFohBuffetRulesFullscreen,
  renderFohBuffetRulesPanel,
} from "./config/foh-buffet-rules-ui";
import {
  bindPointsDishAuthOrderUi,
  isPointsDishAuthOrderSeq,
  renderPointsDishAuthOrderPanelHtml,
  setPointsDishAuthOrderPanelVisible,
} from "./config/module-settings-points-dish-auth-order-ui";
import {
  bindRuleHitPasswordAuthUi,
  ensureRuleHitPasswordAuthToggleMigrated,
  isRuleHitPasswordAuthSeq,
  renderRuleHitPasswordAuthPanelHtml,
  setRuleHitPasswordAuthPanelVisible,
} from "./config/module-settings-rule-hit-password-auth-ui";
import {
  bindGuestEmenuAuthPageUi,
  ensureGuestEmenuAuthPageToggleMigrated,
  isGuestEmenuAuthPageSeq,
  renderGuestEmenuAuthPagePanelHtml,
  setGuestEmenuAuthPagePanelVisible,
} from "./config/module-settings-guest-emenu-auth-page-ui";
import {
  bindGuestCategoryModeUi,
  ensureGuestCategoryModeToggleMigrated,
  isGuestCategoryModeSeq,
  renderGuestCategoryModePanelHtml,
  setGuestCategoryModePanelVisible,
} from "./config/module-settings-guest-category-mode-ui";
import {
  bindHotpotBaseRequiredUi,
  ensureHotpotBaseRequiredToggleMigrated,
  isHotpotBaseRequiredSeq,
  renderHotpotBaseRequiredPanelHtml,
  setHotpotBaseRequiredPanelVisible,
} from "./config/module-settings-hotpot-base-required-ui";
import {
  bindHotpotBaseStillShowUi,
  ensureHotpotBaseStillShowToggleMigrated,
  isHotpotBaseStillShowSeq,
  renderHotpotBaseStillShowPanelHtml,
  setHotpotBaseStillShowPanelVisible,
} from "./config/module-settings-hotpot-base-still-show-ui";
import {
  bindGuestDishDetailDisplayUi,
  ensureGuestDishDetailDisplayToggleMigrated,
  isGuestDishDetailDisplaySeq,
  renderGuestDishDetailPanelHtml,
  setGuestDishDetailPanelVisible,
} from "./config/module-settings-guest-dish-detail-display-ui";
import {
  bindGuestDiningDurationUi,
  ensureGuestDiningDurationToggleMigrated,
  isGuestDiningDurationLimitSeq,
  isGuestDiningDurationLineLimitEnabled,
  isGuestDiningDurationSeq,
  refreshGuestDiningDurationLimitDependencies,
  renderGuestDiningDurationLimitPanelHtml,
  renderGuestDiningDurationPanelHtml,
  setGuestDiningDurationPanelVisible,
  type GuestDiningDurationSeq,
} from "./config/module-settings-guest-dining-duration-ui";
import {
  bindGuestOrderPlaceIntervalUi,
  ensureGuestOrderPlaceIntervalToggleMigrated,
  isGuestOrderPlaceIntervalSeq,
  renderGuestOrderPlaceIntervalPanelHtml,
  setGuestOrderPlaceIntervalPanelVisible,
} from "./config/module-settings-guest-order-place-interval-ui";
import {
  bindGuestOrderIntervalAllowCartUi,
  isGuestOrderIntervalAllowCartSeq,
  readGuestOrderPlaceIntervalEnabled,
  renderGuestOrderIntervalAllowCartPanelHtml,
  setGuestOrderIntervalAllowCartPanelVisible,
} from "./config/module-settings-guest-order-interval-allow-cart-ui";
import {
  bindGuestMenuOrderIntervalUi,
  ensureGuestMenuOrderIntervalToggleMigrated,
  isGuestMenuOrderIntervalSeq,
  renderGuestMenuOrderIntervalPanelHtml,
  setGuestMenuOrderIntervalPanelVisible,
} from "./config/module-settings-guest-menu-order-interval-ui";
import {
  bindGuestMenuIntervalAllowCartUi,
  isGuestMenuIntervalAllowCartSeq,
  readGuestMenuOrderIntervalEnabled,
  renderGuestMenuIntervalAllowCartPanelHtml,
  setGuestMenuIntervalAllowCartPanelVisible,
} from "./config/module-settings-guest-menu-interval-allow-cart-ui";
import {
  bindHotpotBaseOrderModeUi,
  ensureHotpotBaseOrderModeToggleMigrated,
  isHotpotBaseOrderModeSeq,
  renderHotpotBaseOrderModePanelHtml,
  setHotpotBaseOrderModePanelVisible,
} from "./config/module-settings-hotpot-base-order-mode-ui";
import {
  bindHotpotHalfSurchargeUi,
  ensureHotpotHalfSurchargeToggleMigrated,
  isHotpotHalfSurchargeSeq,
  renderHotpotHalfSurchargePanelHtml,
  setHotpotHalfSurchargePanelVisible,
} from "./config/module-settings-hotpot-half-surcharge-ui";
import {
  bindGuestKioskFlowPageUi,
  ensureGuestKioskFlowPageToggleMigrated,
  isGuestKioskFlowPageSeq,
  renderGuestKioskFlowPagePanelHtml,
  setGuestKioskFlowPagePanelVisible,
} from "./config/module-settings-order-type-selection-page-ui";
import {
  bindEmenuServerReadonlyDishUi,
  ensureEmenuServerReadonlyDishToggleMigrated,
  isEmenuServerReadonlyDishSeq,
  renderEmenuServerReadonlyDishPanelHtml,
  setEmenuServerReadonlyDishPanelVisible,
} from "./config/module-settings-emenu-server-readonly-dish-ui";
import {
  bindViewonlyDishRulesUi,
  ensureViewonlyDishRuleToggleMigrated,
  isViewonlyDishRuleSeq,
  renderViewonlyDishRulePanelHtml,
  setViewonlyDishRulePanelVisible,
} from "./config/module-settings-viewonly-dish-rules-ui";
import {
  bindGuestMenuCartUi,
  ensureGuestMenuCartToggleMigrated,
  isGuestMenuCartSeq,
  renderGuestMenuCartPanelHtml,
  setGuestMenuCartPanelVisible,
} from "./config/module-settings-guest-menu-cart-ui";
import {
  bindMenusifuBrandLogoUi,
  ensureMenusifuBrandLogoToggleMigrated,
  isMenusifuBrandLogoSeq,
  renderMenusifuBrandLogoPanelHtml,
  setMenusifuBrandLogoPanelVisible,
} from "./config/module-settings-menusifu-brand-logo-ui";
import {
  bindGuestMenuClassificationModeUi,
  ensureGuestMenuClassificationModeToggleMigrated,
  isGuestMenuClassificationModeSeq,
  renderGuestMenuClassificationModePanelHtml,
  setGuestMenuClassificationModePanelVisible,
} from "./config/module-settings-guest-menu-classification-mode-ui";
import {
  bindGuestEmenuProModeUi,
  ensureGuestEmenuProModeLinesDefault,
  ensureGuestEmenuProModeToggleMigrated,
  isGuestEmenuProModeSeq,
  renderGuestEmenuProModePanelHtml,
  setGuestEmenuProModePanelVisible,
} from "./config/module-settings-guest-emenu-pro-mode-ui";
import {
  bindGuestMenuClassNameDisplayUi,
  ensureGuestMenuClassNameDisplayToggleMigrated,
  isGuestMenuClassNameDisplaySeq,
  renderGuestMenuClassNameDisplayPanelHtml,
  setGuestMenuClassNameDisplayPanelVisible,
} from "./config/module-settings-guest-menu-class-name-display-ui";
import {
  bindGuestMenuImageModeUi,
  isGuestMenuImageModeSeq,
  renderGuestMenuImageModePanelHtml,
} from "./config/module-settings-guest-menu-image-mode-ui";
import {
  bindGuestMenuLineToggleUi,
  ensureGuestMenuLineToggleLinesDefault,
  ensureGuestMenuLineToggleMigrated,
  isGuestMenuLineToggleSeq,
  renderGuestMenuLineTogglePanelHtml,
  setGuestMenuLineTogglePanelVisible,
} from "./config/module-settings-guest-menu-line-toggle-ui";
import {
  bindGuestMenuStructureUi,
  ensureGuestMenuStructureLinesDefault,
  ensureGuestMenuStructureToggleMigrated,
  isGuestMenuNavPositionSeq,
  isGuestMenuStructureSeq,
  renderGuestMenuNavPositionByLineEditorHtml,
  renderGuestMenuStructurePanelHtml,
  setGuestMenuStructurePanelVisible,
} from "./config/module-settings-guest-menu-structure-ui";
import {
  bindGuestMenuDishNameFontUi,
  isGuestMenuDishNameFontSeq,
  renderGuestMenuDishNameFontPanelHtml,
} from "./config/module-settings-guest-menu-dish-name-font-ui";
import {
  bindOrderRemarkLinesUi,
  ensureOrderRemarkToggleMigrated,
  isOrderRemarkSeq,
  renderOrderRemarkPanelHtml,
  setOrderRemarkPanelVisible,
} from "./config/module-settings-order-remark-lines-ui";
import {
  bindProductRemarkUi,
  ensureProductRemarkDishesMigrated,
  ensureProductRemarkToggleMigrated,
  isProductRemarkSeq,
  renderProductRemarkPanelHtml,
  setProductRemarkPanelVisible,
} from "./config/module-settings-product-remark-ui";
import {
  bindReceiptSignatureLineUi,
  isReceiptSignatureLineSeq,
  renderReceiptSignatureLineByLineHtml,
} from "./config/module-settings-receipt-signature-line-ui";
import {
  bindComboSubitemRemarkLinesUi,
  ensureComboSubitemRemarkToggleMigrated,
  isComboSubitemRemarkSeq,
  renderComboSubitemRemarkPanelHtml,
  setComboSubitemRemarkPanelVisible,
} from "./config/module-settings-combo-subitem-remark-lines-ui";
import {
  bindPosKitchenSendTriggerUi,
  ensurePosKitchenSendTriggerToggleMigrated,
  isPosKitchenSendTriggerSeq,
  renderPosKitchenSendTriggerPanelHtml,
  setPosKitchenSendTriggerPanelVisible,
} from "./config/module-settings-pos-kitchen-send-trigger-ui";
import {
  bindKitchenLineEditUi,
  ensureKitchenLineEditLinesDefault,
  ensureKitchenLineEditToggleMigrated,
  isKitchenLineEditSeq,
  renderKitchenLineEditPanelHtml,
  setKitchenLineEditPanelVisible,
} from "./config/module-settings-kitchen-line-edit-ui";
import {
  bindPosCheckoutEntryLinesUi,
  ensurePosCheckoutEntryLinesDefault,
  ensurePosCheckoutEntryToggleMigrated,
  isPosCheckoutEntryLinesSeq,
  renderPosCheckoutEntryLinesPanelHtml,
  setPosCheckoutEntryLinesPanelVisible,
} from "./config/module-settings-pos-checkout-entry-lines-ui";
import {
  bindDelayedKitchenSendUi,
  isDelayedKitchenSendSeq,
  renderDelayedKitchenSendEditorHtml,
} from "./config/module-settings-delayed-kitchen-send-ui";
import {
  bindPostOrderKitchenSendModeUi,
  isPostOrderKitchenSendModeSeq,
  renderPostOrderKitchenSendModeRowHtml,
} from "./config/module-settings-post-order-kitchen-send-mode-ui";
import {
  bindKitchenSendPasswordAuthUi,
  ensureKitchenSendPasswordAuthToggleMigrated,
  isKitchenSendPasswordAuthSeq,
  renderKitchenSendPasswordAuthPanelHtml,
  setKitchenSendPasswordAuthPanelVisible,
} from "./config/module-settings-kitchen-send-password-auth-ui";
import {
  bindPosSessionSecurityUi,
  ensurePosSessionSecurityToggleMigrated,
  isAutoLogoutMinutesSeq,
  isPosSessionSecuritySeq,
  isPosSessionSecurityToggleSeq,
  renderAutoLogoutMinutesPanelHtml,
  renderPosSessionSecurityTogglePanelHtml,
  setPosSessionSecurityPanelVisible,
} from "./config/module-settings-pos-session-security-ui";
import {
  bindOrderDisplaySeatUi,
  ensureOrderDisplaySeatToggleMigrated,
  isOrderDisplaySeatSeq,
  renderOrderDisplaySeatPanelHtml,
  setOrderDisplaySeatPanelVisible,
} from "./config/module-settings-order-display-seat-ui";
import {
  bindTimedMenuDisplayUi,
  isTimedMenuDisplaySeq,
  renderTimedMenuDisplayPanelHtml,
} from "./config/module-settings-timed-menu-display-ui";
import {
  bindPosButtonVisibilityUi,
  ensurePosButtonVisibilityToggleMigrated,
  isPosButtonVisibilitySeq,
  renderPosButtonVisibilityPanelHtml,
  setPosButtonVisibilityPanelVisible,
} from "./config/module-settings-pos-button-visibility-ui";
import {
  bindClearTableClientNotificationUi,
  ensureClearTableClientNotificationToggleMigrated,
  isClearTableClientNotificationSeq,
  renderClearTableClientNotificationPanelHtml,
  setClearTableClientNotificationPanelVisible,
} from "./config/module-settings-clear-table-client-notification-ui";
import {
  bindPartySizeSelectionPageUi,
  ensurePartySizeSelectionPageToggleMigrated,
  isPartySizeSelectionPageSeq,
  renderPartySizeSelectionPagePanelHtml,
  setPartySizeSelectionPagePanelVisible,
  shouldSkipPartySizeSelectionPageMergedSeq,
} from "./config/module-settings-party-size-selection-page-ui";
import {
  bindPreOrderTableChangeUi,
  isPreOrderTableChangeSeq,
  renderPreOrderTableChangePanelHtml,
} from "./config/module-settings-pre-order-table-change-ui";
import {
  isLineMergeMatrixHostSeq,
  bindLineMergeMatrixUi,
  renderLineMergeMatrixHtml,
  shouldSkipLineMergeMatrixMemberRow,
} from "./config/module-settings-line-merge-matrix-ui";
import {
  bindCourseSequenceModeUi,
  ensureCourseSequenceModeToggleMigrated,
  isCourseSequenceModeSeq,
  renderCourseSequenceModePanelHtml,
  setCourseSequenceModePanelVisible,
} from "./config/module-settings-course-sequence-mode-ui";
import {
  bindDishSequenceIdDisplayUi,
  ensureDishSequenceIdDisplayToggleMigrated,
  isDishSequenceIdDisplaySeq,
  renderDishSequenceIdDisplayPanelHtml,
  setDishSequenceIdDisplayPanelVisible,
} from "./config/module-settings-dish-sequence-id-display-ui";
import {
  bindPosOrderCartPosLinesUi,
  ensurePosOrderCartPosLinesDefault,
  isPosOrderCartPosLinesSeq,
  renderPosOrderCartPosLinesPanelHtml,
  setPosOrderCartPosLinesPanelVisible,
} from "./config/module-settings-pos-order-cart-pos-lines-ui";
import {
  bindPosFindOrderListUi,
  ensurePosFindOrderListLinesDefault,
  isPosFindOrderListSeq,
  renderPosFindOrderListPanelHtml,
  setPosFindOrderListPanelVisible,
} from "./config/module-settings-pos-find-order-list-ui";
import {
  bindPosMenuScopeLinesUi,
  ensurePosMenuScopeLinesDefault,
  isPosMenuScopeLinesSeq,
  renderPosMenuScopeLinesPanelHtml,
  setPosMenuScopeLinesPanelVisible,
} from "./config/module-settings-pos-menu-scope-lines-ui";
import {
  bindPosMenuUiLayoutLinesUi,
  ensurePosMenuUiLayoutLinesDefault,
  ensurePosMenuUiLayoutToggleMigrated,
  isPosMenuUiLayoutLinesSeq,
  renderPosMenuUiLayoutLinesPanelHtml,
  setPosMenuUiLayoutLinesPanelVisible,
} from "./config/module-settings-pos-menu-ui-layout-lines-ui";
import {
  bindPosComboOrderingUi,
  ensurePosComboOrderingLinesDefault,
  isPosComboOrderingSeq,
  renderPosComboOrderingPanelHtml,
  setPosComboOrderingPanelVisible,
} from "./config/module-settings-pos-combo-ordering-ui";
import {
  bindOrderSameDishDisplayRadios,
  isOrderSameDishDisplayHostSeq,
  renderOrderSameDishDisplayPanelHtml,
  shouldSkipOrderSameDishDisplayMemberRow,
} from "./config/module-settings-order-same-dish-display-ui";
import {
  bindDiscountSurchargePresetEditors,
  isDiscountSurchargePresetSeq,
  renderDiscountSurchargePresetEditorHtml,
} from "./config/module-settings-discount-surcharge-presets-ui";
import {
  bindPaymentMethodsEditor,
  isPaymentMethodsHostSeq,
  renderPaymentMethodsEditorHtml,
  shouldSkipPaymentMethodsMemberRow,
} from "./config/module-settings-payment-methods-ui";
import {
  isPaymentBaseTaxRateSeq,
  isPaymentTaxDiscountBaseSeq,
  isPaymentTaxPolicyToggleSeq,
  renderPaymentBaseTaxRateInputHtml,
  renderPaymentTaxDiscountBaseChoiceHtml,
} from "./config/module-settings-payment-tax-rules-ui";
import {
  bindCheckoutTipCollectionModeEditors,
  bindReceiptTipSuggestionEditors,
  bindTipPercentPresetEditors,
  isCheckoutTipCollectionModeSeq,
  isKioskTipCollectionModeSeq,
  isPaymentTipPolicyToggleSeq,
  isTipAlertRatioSeq,
  isTipCollectionModeSeq,
  isTipPercentPresetSeq,
  isTipReceiptSuggestionSeq,
  renderCheckoutTipCollectionModePanelHtml,
  renderReceiptTipSuggestionPanelHtml,
  renderTipAlertRatioPanelHtml,
  renderTipCollectionModeChoiceHtml,
  renderTipPercentPresetEditorHtml,
  renderTipPolicyGroupIntroHtml,
  setReceiptTipSuggestionPanelVisible,
  setTipAlertRatioPanelVisible,
  shouldSkipTipReceiptPresetMemberRow,
} from "./config/module-settings-payment-tip-policy-ui";
import {
  bindPromoLotteryCustomAnimUpload,
  isPromoLotteryCustomAnimSeq,
  renderPromoLotteryCustomAnimRowHtml,
  setPromoLotteryCustomAnimPanelVisible,
} from "./config/module-settings-promo-lottery-animation-ui";
import {
  isBatchAutoCloseTimeSeq,
  isBatchPostPrintSeq,
  isBatchSettlementDaysSeq,
  isBatchUnbatchedLimitSeq,
  isPaymentBatchToggleSeq,
  renderBatchAutoCloseTimeInputHtml,
  bindBatchPostPrintChoices,
  renderBatchPostPrintChoiceHtml,
  renderBatchSettlementDaysInputHtml,
  renderBatchSettlementGroupIntroHtml,
  renderBatchUnbatchedLimitInputHtml,
} from "./config/module-settings-payment-batch-settlement-ui";
import {
  isMenuSourceModeRadioSeq,
  renderMenuSourceModeRadioHtml,
} from "./config/module-settings-menu-mode-ui";
import {
  bindDefaultMainScreenEditor,
  ensureDefaultMainScreenLinesDefault,
  ensureDefaultMainScreenToggleMigrated,
  isDefaultMainScreenSeq,
  renderDefaultMainScreenPanelHtml,
  renderPosShellLandingGroupIntroHtml,
  setDefaultMainScreenPanelVisible,
} from "./config/module-settings-default-main-screen-ui";
import {
  bindDeliveryRegionEditor,
  isDeliveryRegionSeq,
  renderDeliveryRegionEditorHtml,
} from "./config/module-settings-delivery-regions-ui";
import {
  isDeliveryPlatformSlipsToggleSeq,
  isDeliveryReceiptCopiesSeq,
  renderDeliveryReceiptCopiesControl,
} from "./config/module-settings-delivery-platform-slips-ui";
import {
  bindCardFeesEditors,
  filterCardFeesCatalogItemsForDualPricing,
  isCardMinSpendSeq,
  isCardPricingStrategySeq,
  isCardSignatureThresholdSeq,
  isDualPricingRateSeq,
  isMemberCardMinSpendSeq,
  isMerchantcopySignatureRetentionDaysSeq,
  isReceiptUnpaidPriceDisplaySeq,
  renderCardMinSpendByLineTableHtml,
  renderCardPricingStrategyHtml,
  renderCardSignatureThresholdInputHtml,
  renderDualPricingRateReadonlyHtml,
  renderMemberCardMinSpendByLineTableHtml,
  renderMerchantcopySignatureRetentionDaysInputHtml,
  renderReceiptUnpaidPriceDisplayHtml,
} from "./config/module-settings-payment-card-fees-ui";
import {
  bindCdsCheckoutEditors,
  isCdsCheckoutCardSlipSeq,
  isCdsCheckoutReceiptSeq,
  isCdsCheckoutSignaturePageSeq,
  isCdsCheckoutTipPageSeq,
  renderCardSlipByLineTableHtml,
  renderCdsCheckoutCardSlipPanelHtml,
  renderCdsCheckoutGroupIntroHtml,
  renderCdsCheckoutReceiptPanelHtml,
  renderCdsCheckoutSignaturePagePanelHtml,
  renderCdsCheckoutTipPagePanelHtml,
  renderReceiptPrintByLineTableHtml,
  renderSignaturePageByLineTableHtml,
  renderTipPageByLineTableHtml,
} from "./config/module-settings-payment-cds-checkout-ui";
import {
  bindTipCardOrderEditors,
  isTipCardOrderSeq,
  renderTipCardOrderByLineTableHtml,
} from "./config/module-settings-payment-tip-card-order-ui";
import {
  isFinanceCashPayDiscountSeq,
  renderFinanceCashPayDiscountInputHtml,
} from "./config/module-settings-finance-cash-pay-discount-ui";
import {
  isPaymentGatewayHostSeq,
  renderPaymentGatewaySettingsFormHtml,
} from "./config/module-settings-payment-gateway-ui";
import {
  isLevelUpIntegrationSeq,
  renderLevelUpIntegrationPanelHtml,
  setLevelUpIntegrationPanelVisible,
} from "./config/module-settings-levelup-integration-ui";
import {
  isSevenShiftsIntegrationSeq,
  renderSevenShiftsIntegrationPanelHtml,
  setSevenShiftsIntegrationPanelVisible,
} from "./config/module-settings-7shifts-integration-ui";
import {
  bindIngenicoBluIntegrationUi,
  isIngenicoBluIntegrationSeq,
  renderIngenicoBluIntegrationHtml,
} from "./config/module-settings-ingenico-blu-integration-ui";
import {
  isWorldPayIntegrationSeq,
} from "./config/module-settings-worldpay-integration-ui";
import {
  isDatahubOrderReportSeq,
  renderDatahubOrderReportPanelHtml,
} from "./config/module-settings-datahub-integration-ui";
import {
  isOnlineOrderServiceInputSeq,
  renderOnlineOrderServiceInputHtml,
} from "./config/module-settings-online-order-service-ui";
import {
  bindAdvancedServiceSwitchUi,
  isAdvancedServiceSwitchSeq,
  renderAdvancedServiceSwitchPanelHtml,
  setAdvancedServiceSwitchPanelVisible,
} from "./config/module-settings-advanced-service-switches-ui";
import {
  CLOUD_EMPLOYEE_SYNC_SEQ,
  isCloudEmployeeSyncSeq,
  isExternalIntegrationsInputSeq,
  renderExternalIntegrationsGroupIntroHtml,
  renderExternalIntegrationsInputHtml,
  syncExternalIntegrationsUrlFields,
} from "./config/module-settings-external-integrations-ui";
import {
  isFinanceProcessorFeeRateSeq,
  renderFinanceProcessorCostBasisIntroHtml,
  renderFinanceProcessorFeeInputHtml,
} from "./config/module-settings-finance-processor-fee-ui";
import {
  bindOrderDiscountReasonEditors,
  isOrderDiscountReasonRequireSeq,
  isOrderDiscountReasonSeq,
  renderOrderDiscountReasonEditorHtml,
  renderOrderDiscountReasonRequireSelectHtml,
} from "./config/module-settings-order-discount-reason-ui";
import {
  bindOrderNumberingClassificationControls,
  bindOrderNumberingSelects,
  isOrderNumberingClassificationSeq,
  isOrderNumberingModeSeq,
  isOrderNumberingNumberInputSeq,
  isOrderNumberingResetSeq,
  renderOrderNumberingModeWithClassificationHtml,
  renderOrderNumberingNumberControl,
  renderOrderNumberingResetSelectHtml,
} from "./config/module-settings-order-numbering-ui";
import {
  bindModuleSettingSceneDescHelp,
  renderSettingTitleWithHelpHtml,
} from "./config/module-settings-scene-desc-help-ui";
import {
  isCallerScreenDisplayModeSeq,
  isCallerScreenNumberInputSeq,
  renderCallerScreenDisplayModeChoiceHtml,
  renderCallerScreenNumberControl,
} from "./config/module-settings-caller-screen-display-ui";
import {
  isReservationReminderHoursSeq,
  renderReservationReminderHoursControl,
} from "./config/module-settings-reservation-automation-ui";
import {
  isDailySettlementEnableSeq,
  bindDailyCloseSettlementUi,
  renderDailyCloseOptionsPanelHtml,
  renderDailyCloseSettlementIntroHtml,
  setDailyCloseCashOptionRowsEnabled,
  setDailyCloseEnabledPanelVisible,
  shouldSkipDailyCloseCashOptionCatalogRow,
  syncDailyCloseCashOptionRowsFromMaster,
} from "./config/module-settings-daily-close-settlement-ui";
import {
  bindCashDrawerReconciliationUi,
  isCashDrawerFloatSeq,
  isCashDrawerToleranceSeq,
  isCashDrawerVarianceAlertSeq,
  refreshCashDrawerVarianceAlertThresholdLabels,
  renderCashDrawerFloatAmountInputHtml,
  renderCashDrawerFloatRowControlsHtml,
  renderCashDrawerReconciliationIntroHtml,
  renderCashDrawerVarianceAlertHintPanelHtml,
  renderCashReconciliationToleranceInputHtml,
  setCashDrawerVarianceAlertPanelVisible,
} from "./config/module-settings-cash-drawer-reconciliation-ui";
import {
  bindWaitlistModeUi,
  isWaitlistModeSeq,
  isWaitlistPartyIdentifierSeq,
  isWaitlistPartySizeOptionsSeq,
  renderWaitlistModeLinesPanelHtml,
  renderWaitlistPartyIdentifierChoiceHtml,
  renderWaitlistPartySizeOptionsInputHtml,
} from "./config/module-settings-waitlist-queue-rules-ui";
import {
  isDefaultNewOrderTypeSeq,
  renderDefaultNewOrderTypeSelectHtml,
} from "./config/module-settings-default-order-type-ui";
import {
  isMemberPreOrderLoginPolicySeq,
  bindMemberPreOrderLoginPolicyEditor,
  renderMemberPreOrderLoginPolicyByLineEditorHtml,
} from "./config/module-settings-member-login-policy-ui";
import {
  bindMemberSmsVerificationUi,
  ensureMemberSmsVerificationLinesDefault,
  isMemberSmsVerificationSeq,
  renderMemberSmsVerificationLinesPanelHtml,
} from "./config/module-settings-member-sms-verification-ui";
import {
  bindMemberRegistrationFieldsUi,
  ensureMemberRegistrationFieldLinesDefault,
  isMemberRegistrationFieldSeq,
  renderMemberRegistrationFieldLinesPanelHtml,
  setMemberRegistrationFieldLinesPanelVisible,
  type MemberRegistrationFieldSeq,
} from "./config/module-settings-member-registration-fields-ui";
import {
  bindMemberPointsRewardsUi,
  ensureMemberPointsToggleFieldLinesDefault,
  isMemberPointsDishPositionSeq,
  isMemberPointsToggleFieldSeq,
  isMemberShowPointsDishesSeq,
  renderMemberPointsDishPositionByLineEditorHtml,
  renderMemberPointsToggleFieldLinesPanelHtml,
  renderMemberShowPointsDishesPanelHtml,
  setMemberPointsToggleFieldLinesPanelVisible,
  type MemberPointsToggleFieldSeq,
} from "./config/module-settings-member-points-rewards-ui";
import {
  bindOrderTypeByLineEditor,
  isOrderTypeByLineSeq,
  renderOrderTypeByLineEditorHtml,
} from "./config/module-settings-order-type-by-line-ui";
import {
  isOrderTotalRoundingSeq,
  renderOrderTotalRoundingSelectHtml,
} from "./config/module-settings-order-total-rounding-ui";
import {
  isOrderVoidInvalidationReasonSeq,
  renderOrderVoidInvalidationReasonMultiselectHtml,
} from "./config/module-settings-order-void-ui";
import {
  isStoreBasicInfoHostSeq,
  renderStoreBasicInfoFormHtml,
} from "./config/module-settings-store-basic-info-ui";
import {
  bindStoreBrandManagementControls,
  isStoreBrandManagementSeq,
  renderStoreBrandManagementHtml,
} from "./config/module-settings-store-brand-management-ui";
import {
  bindStoreRestaurantLogoControls,
  isStoreRestaurantLogoSeq,
  renderStoreRestaurantLogoHtml,
} from "./config/module-settings-store-brand-logo-ui";
import {
  bindStoreBusinessHoursControls,
  isStoreBusinessHourExceptionsSeq,
  isStoreBusinessHoursSeq,
  renderStoreBusinessHourExceptionsHtml,
  renderStoreBusinessHoursHtml,
} from "./config/module-settings-store-business-hours-ui";
import {
  bindStoreClosingAlertUi,
  isStoreClosingAlertSeq,
  renderStoreClosingAlertPanelHtml,
  setStoreClosingAlertPanelVisible,
} from "./config/module-settings-store-closing-alert-ui";
import {
  isStoreCountryRegionRadioSeq,
  renderStoreCountryRegionRadioHtml,
} from "./config/module-settings-store-profile-ui";
import {
  isStoreRestaurantModeRadioSeq,
  renderStoreRestaurantModeRadioHtml,
} from "./config/module-settings-store-operation-mode-ui";
import {
  isPackingSlipOrderTypeMultiselectSeq,
  renderPackingSlipOrderTypeMultiselectHtml,
} from "./config/module-settings-packing-slip-order-type-ui";
import {
  bindPrintPrinterPickUi,
  isPrintLogoByTicketSeq,
  isPrintPageHeightSeq,
  isPrintPrinterPickBeforePrintSeq,
  renderPrintLogoByTicketCheckboxHtml,
  renderPrintPageHeightControl,
  renderPrintPrinterPickBeforePrintHtml,
} from "./config/module-settings-print-foundation-ui";
import {
  bindOrderReceiptTriggerUi,
  isOrderReceiptAfterSubmitSeq,
  isOrderReceiptPartialPaymentSeq,
  renderOrderReceiptAfterSubmitByLineHtml,
  renderOrderReceiptPartialPaymentByLineHtml,
} from "./config/module-settings-order-receipt-trigger-ui";
import { isReceiptLineContentToggleSeq } from "./config/module-settings-receipt-line-content-ui";
import {
  isReceiptAutoSurchargeHintTextSeq,
  isReceiptDishSpacingSeq,
  isReceiptLayoutFormatToggleSeq,
  renderReceiptAutoSurchargeHintTextControl,
  renderReceiptDishSpacingControl,
} from "./config/module-settings-receipt-layout-format-ui";
import {
  isFirstReceiptCopiesSeq,
  isReceiptOnlyNewItemsSeq,
  renderFirstReceiptCopiesControl,
} from "./config/module-settings-receipt-print-execution-ui";
import {
  isPackingSlipCopiesSeq,
  isPackingSlipPrintToggleSeq,
  renderPackingSlipCopiesControl,
} from "./config/module-settings-packing-slip-print-ui";
import {
  bindNotificationVoiceAlertUi,
  isNotificationVoiceAlertSeq,
  renderNotificationVoiceAlertByLineHtml,
} from "./config/module-settings-notification-voice-alert-ui";
import {
  bindWaitlistTicketPrintUi,
  isWaitlistTicketPrintSeq,
  renderWaitlistTicketPrintByLineHtml,
} from "./config/module-settings-waitlist-ticket-print-ui";
import {
  bindTablesideServiceCallUi,
  ensureTablesideServiceCallLinesDefault,
  ensureTablesideServiceCallToggleMigrated,
  ensureTablesideServiceCallTogglesMigrated,
  isTablesideServiceCallCooldownSeq,
  isTablesideServiceCallToggleSeq,
  isTablesideServiceRequestTypesSeq,
  renderServiceCallCooldownPanelHtml,
  renderServiceRequestTypesEditorHtml,
  renderTablesideServiceCallPanelHtml,
  setTablesideServiceCallPanelVisible,
} from "./config/module-settings-tableside-service-call-ui";
import {
  isNotificationCenterTopicsMultiselectSeq,
  renderNotificationCenterTopicsMultiselectHtml,
} from "./config/module-settings-notification-topics-ui";
import {
  bindDurationBillingRulesUi,
  renderDurationBillingRulesSectionHtml,
} from "./config/duration-billing-rules-ui";
import {
  isOrderPickupSmsChannelSeq,
  isOrderPickupSmsContentSeq,
  renderOrderPickupSmsChannelMultiselectHtml,
  renderOrderPickupSmsContentInput,
  renderOrderPickupSmsSectionHeaderHtml,
} from "./config/module-settings-order-pickup-messages-ui";
import {
  isNotificationCustomerSmsGroupIntroSeq,
  renderNotificationCustomerSmsGroupIntroHtml,
  wrapModuleSettingGroupIntro,
} from "./config/module-settings-notification-groups-ui";
import {
  bindStaffOrderAlertUi,
  ensureStaffOrderAlertToggleMigrated,
  isStaffOrderAlertSeq,
  renderStaffOrderAlertPanelHtml,
  setStaffOrderAlertPanelVisible,
} from "./config/module-settings-staff-order-alerts-ui";
import {
  isTicketNumberSlipCopiesSeq,
  isTicketNumberSlipTriggerMultiselectSeq,
  renderTicketNumberSlipCopiesControl,
  renderTicketNumberSlipTriggerMultiselectHtml,
} from "./config/module-settings-ticket-number-slip-ui";
import {
  isPackingSlipVoidItemStyleSeq,
  renderPackingSlipVoidItemStylePanelHtml,
  setPackingSlipVoidStylePanelVisible,
} from "./config/module-settings-packing-slip-void-style-ui";
import {
  bindPaymentReceiptFlowUi,
  isDeleteCardReceiptPrintSeq,
  isPaymentReceiptFlowToggleSeq,
  isReceiptPrintByMethodSeq,
  renderDeleteCardReceiptCopiesPanelHtml,
  renderReceiptPrintByMethodHtml,
  setDeleteCardReceiptCopiesPanelVisible,
} from "./config/module-settings-payment-receipt-flow-ui";
import {
  getDefaultModuleSettingToggleOn,
  isFohHubSettingToggleSeq,
  isModuleSettingToggleSeq,
  moduleSettingToggleStorageKey,
  readModuleSettingToggleOn,
  writeModuleSettingToggleOn,
} from "./config/module-settings-toggle-ui";
import { bindFloorPlanEditor, isFloorPlanPath, renderFloorPlanPage } from "./config/floor-plan-ui";
import {
  bindFohCategorySettingsUi,
  FOH_CATEGORY_SETTINGS_BASE,
  getFohCategorySettingsTabPath,
  isFohCategorySettingsPath,
  renderFohCategorySettingsPage,
} from "./config/foh-category-settings-ui";
import {
  bindFohClassificationSettingsUi,
  FOH_CLASSIFICATION_SETTINGS_BASE,
  getFohClassificationSettingsTabPath,
  isFohClassificationSettingsPath,
  renderFohClassificationSettingsPage,
} from "./config/foh-classification-settings-ui";
import {
  bindDeviceManagementEmenuHardware,
  isDeviceManagementEmenuHardwarePath,
  renderDeviceManagementEmenuHardwarePage,
} from "./config/device-management-emenu-hardware-ui";
import {
  bindDeviceManagementKioskHardware,
  isDeviceManagementKioskHardwarePath,
  renderDeviceManagementKioskHardwarePage,
} from "./config/device-management-kiosk-hardware-ui";
import {
  bindDeviceManagementCdsHardware,
  isDeviceManagementCdsHardwarePath,
  renderDeviceManagementCdsHardwarePage,
} from "./config/device-management-cds-hardware-ui";
import {
  bindDeviceManagementPaymentHardware,
  isDeviceManagementPaymentHardwarePath,
  renderDeviceManagementPaymentHardwarePage,
} from "./config/device-management-payment-hardware-ui";
import {
  bindDeviceManagementFiscalHardware,
  isDeviceManagementFiscalHardwarePath,
  renderDeviceManagementFiscalHardwarePage,
} from "./config/device-management-fiscal-hardware-ui";
import {
  bindDeviceManagementCallerIdHardware,
  isDeviceManagementCallerIdHardwarePath,
  renderDeviceManagementCallerIdHardwarePage,
} from "./config/device-management-caller-id-hardware-ui";
import {
  bindDeviceManagementCashDrawerHardware,
  isDeviceManagementCashDrawerHardwarePath,
  renderDeviceManagementCashDrawerHardwarePage,
} from "./config/device-management-cash-drawer-hardware-ui";
import {
  bindDeviceManagementPrinterHardware,
  isDeviceManagementPrinterHardwarePath,
  renderDeviceManagementPrinterHardwarePage,
} from "./config/device-management-printer-hardware-ui";
import {
  bindHardwareGlobalDefaultDevicePickers,
  isHardwareGlobalDefaultDeviceSeq,
  renderHardwareGlobalDefaultDeviceSelect,
} from "./config/module-settings-hardware-global-defaults-ui";
import {
  applyUiLocaleToDocument,
  formatNavModuleKicker,
  getUiLocale,
  type MessageKey,
  pick,
  t,
  tf,
} from "./i18n";
import { bindPromotionPage, PROMOTIONS_PATH, renderPromotionPage } from "./promotions/page";
import { bindCloudPromotions, CLOUD_PROMOTIONS_PATH, renderCloudPromotions } from "./cloud-promotions/page";
import { currentBrandAccess } from "./config/brand-access-store";
import { pageKey } from "./permissions/center-catalog";
import { currentServiceAccess } from "./config/service-entitlement-runtime";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function navChildModuleLine(mod: NavModule, child: NavModule["children"][number]): string {
  return `${formatNavModuleKicker(mod)} — ${pick(child.title, child.titleEn)}`;
}

function sheetModuleAriaFromNav(mod: NavModule): { dialog: string; navFunc: string } {
  const dialog = escapeHtml(`${pick(mod.title, mod.titleEn)}${t("nav.secondarySuffix")}`);
  const navFunc = escapeHtml(tf("nav.sheetNavFunction", { name: pick(mod.title, mod.titleEn) }));
  return { dialog, navFunc };
}

/** 演示用：设置检索/改配走 catalog；其余意图待接入大模型与业务 API */
function aiAssistantReply(query: string): AiAssistantReply {
  const locale = getUiLocale();
  const settingsReply = processAiAssistantSettingsQuery(query, locale);
  if (settingsReply) return settingsReply;

  const q = query.trim();
  if (!q) {
    return { text: "", html: "" };
  }
  if (/权限|角色|RBAC|员工授权/i.test(q)) {
    const text =
      locale === "en"
        ? "[Demo] I can explain RBAC and staff roles, and link you to Access management when APIs are connected."
        : "【演示】可说明权限矩阵、员工与角色绑定，并跳转「权限管理中心」。也可问：谁能改价、店长可见哪些报表。";
    return { text, html: escapeHtml(text) };
  }
  if (/分析|报表|趋势|统计|营业额|收入/i.test(q)) {
    const text =
      locale === "en"
        ? "[Demo] Analytics summaries will use your date range and stores once the data warehouse is connected."
        : "【演示】可按时间、门店、品类做对比与摘要；接入数仓后可拉取真实指标与图表。";
    return { text, html: escapeHtml(text) };
  }
  const fallback =
    locale === "en"
      ? '[Demo] Try "search cash close settings" or "enable daily cash settlement". I can search and toggle catalog settings now.'
      : "【演示】可试「搜索班结相关设置」或「开启启用现金日结班结」——我已支持全站功能设置的检索与开关改配。";
  return { text: fallback, html: escapeHtml(fallback) };
}

/** 顶栏全局 AI 入口（非侧栏一级模块，故不放入 NAV_MODULES / ICONS） */
const AI_ASSISTANT_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3-1.9 5.8a2 2 0 0 1-1.3 1.3L3 12l5.8 1.9a2 2 0 0 1 1.3 1.3L12 21l1.9-5.8a2 2 0 0 1 1.3-1.3L21 12l-5.8-1.9a2 2 0 0 1-1.3-1.3Z"/><path d="M5 3v4"/><path d="M19 17v4"/><path d="M3 5h4"/><path d="M17 19h4"/></svg>`;

let aiAssistantPanelOpen = false;
let aiAssistantPanelEscapeHandler: ((e: KeyboardEvent) => void) | null = null;
type AiAssistantScrollLockEntry = { el: HTMLElement; overflow: string };
let aiAssistantScrollLockEntries: AiAssistantScrollLockEntry[] | null = null;

function setAiAssistantPanelOpen(open: boolean): void {
  aiAssistantPanelOpen = open;
  if (!open && aiAssistantPanelEscapeHandler) {
    window.removeEventListener("keydown", aiAssistantPanelEscapeHandler);
    aiAssistantPanelEscapeHandler = null;
  }
}

/** 浮层打开时锁定背景可滚动区域，避免底层页面跟着滑 */
function getAiPanelScrollLockTargets(): HTMLElement[] {
  const root = document.getElementById("app");
  if (!root) return [];
  const targets: HTMLElement[] = [];
  root.querySelectorAll<HTMLElement>("*").forEach((el) => {
    if (el.closest("#ai-assistant-overlay")) return;
    const oy = getComputedStyle(el).overflowY;
    if (oy === "auto" || oy === "scroll") targets.push(el);
  });
  return targets;
}

function lockAppScrollForAiPanel(): void {
  if (aiAssistantScrollLockEntries) return;
  aiAssistantScrollLockEntries = getAiPanelScrollLockTargets().map((el) => ({
    el,
    overflow: el.style.overflow,
  }));
  for (const entry of aiAssistantScrollLockEntries) {
    entry.el.style.overflow = "hidden";
  }
}

function unlockAppScrollForAiPanel(): void {
  if (!aiAssistantScrollLockEntries) return;
  for (const entry of aiAssistantScrollLockEntries) {
    entry.el.style.overflow = entry.overflow;
  }
  aiAssistantScrollLockEntries = null;
}

function syncAiAssistantOpenButtonUi(): void {
  document.querySelectorAll<HTMLElement>("[data-ai-assistant-open]").forEach((btn) => {
    btn.setAttribute("aria-expanded", aiAssistantPanelOpen ? "true" : "false");
    btn.classList.toggle("ring-2", aiAssistantPanelOpen);
    btn.classList.toggle("ring-primary/30", aiAssistantPanelOpen);
  });
}

/** 仅增删浮层 DOM，避免全量 mount 导致主内容区滚回顶部 */
function syncAiAssistantPanelDom(): void {
  if (!shouldShowAiAssistantControl()) {
    if (aiAssistantPanelOpen) setAiAssistantPanelOpen(false);
    document.getElementById("ai-assistant-overlay")?.remove();
    unlockAppScrollForAiPanel();
    return;
  }
  const existing = document.getElementById("ai-assistant-overlay");
  if (!aiAssistantPanelOpen) {
    existing?.remove();
    unlockAppScrollForAiPanel();
    syncAiAssistantOpenButtonUi();
    return;
  }
  syncAiAssistantOpenButtonUi();
  if (existing) return;
  const shell = document.querySelector<HTMLElement>("#app > div");
  if (!shell) return;
  shell.insertAdjacentHTML("beforeend", renderAiAssistantFloatingPanel());
  lockAppScrollForAiPanel();
  bindAiAssistantPanelInteractions();
  bindAiAssistantHandlers();
}

const ICONS: Record<NavModule["icon"], string> = {
  home: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`,
  orders: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/></svg>`,
  receipt: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z"/><path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8"/><path d="M12 17.5v-11"/></svg>`,
  menu: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 6h16"/><path d="M4 12h16"/><path d="M4 18h16"/></svg>`,
  floorPlan: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/></svg>`,
  kitchenKds: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 13h12"/><path d="M6 9h12"/><path d="M9 5h6v4H9z"/><path d="M8 21h8v-4H8z"/></svg>`,
  queueCall: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 5 6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
  reservations: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="4" rx="2" ry="2"/><line x1="16" x2="16" y1="2" y2="6"/><line x1="8" x2="8" y1="2" y2="6"/><line x1="3" x2="21" y1="10" y2="10"/></svg>`,
  waitlist: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="8" x2="21" y1="6" y2="6"/><line x1="8" x2="21" y1="12" y2="12"/><line x1="8" x2="21" y1="18" y2="18"/><line x1="3" x2="3.01" y1="6" y2="6"/><line x1="3" x2="3.01" y1="12" y2="12"/><line x1="3" x2="3.01" y1="18" y2="18"/></svg>`,
  inventory: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/></svg>`,
  promo: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15.5 7.5 2.3 2.3a1 1 0 0 0 1.4 0l2.1-2.1a1 1 0 0 0 0-1.4L19 4"/><path d="m21 2-9.6 9.6"/><path d="M11.5 11.5 6 17l-4 1 1-4 5.5-5.5"/></svg>`,
  marketing: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/></svg>`,
  members: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`,
  reviews: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M8 10h.01"/><path d="M12 10h.01"/><path d="M16 10h.01"/></svg>`,
  gift: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13"/><path d="M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5"/></svg>`,
  team: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`,
  reports: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/></svg>`,
  capital: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="12" x="2" y="6" rx="2"/><circle cx="12" cy="12" r="2"/><path d="M6 12h.01"/><path d="M18 12h.01"/></svg>`,
  financeCenter: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2v20"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>`,
  notifications: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>`,
  printTemplate: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8" rx="1"/></svg>`,
  deviceManagement: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="16" height="5" x="4" y="4" rx="1"/><rect width="16" height="5" x="4" y="15" rx="1"/><path d="M8 8h.01"/><path d="M8 19h.01"/><path d="M12 8h.01"/><path d="M12 19h.01"/><path d="M16 8h.01"/><path d="M16 19h.01"/></svg>`,
  brandProducts: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2H2v10l9.29 9.29a1 1 0 0 0 1.41 0l6.88-6.88a1 1 0 0 0 0-1.41L12 2Z"/><path d="M7 7h.01"/></svg>`,
  brandMenu: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M8 7h8"/><path d="M8 11h8"/><path d="M8 15h4"/></svg>`,
  brandMgmt: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18Z"/><path d="M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2"/><path d="M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2"/><path d="M10 6h4"/><path d="M10 10h4"/><path d="M10 14h4"/></svg>`,
  storeMgmt: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9 12 2l9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/><path d="M17 14h1"/><path d="M17 18h1"/></svg>`,
  permissionMgmt: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="m9 12 2 2 4-4"/></svg>`,
  assetCenter: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21"/></svg>`,
  configCenter: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/></svg>`,
  logManagement: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/><path d="M14 2v4a2 2 0 0 0 2 2h4"/><path d="M10 12h4"/><path d="M10 16h4"/><path d="M10 8h1"/></svg>`,
  settings: `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/></svg>`,
};

/**
 * 主区内三级侧栏：列表过长时仅该列滚动；依赖 `renderMain` 中 wide 布局的 `min-h-0` 高度链。
 * 小屏为竖排时限制侧栏最大高度，避免占满屏。
 */
const TERTIARY_SUBNAV_SCROLL_CLASSES =
  "tertiary-inline-subnav-scroll min-h-0 max-h-[min(52dvh,26rem)] overflow-y-auto overscroll-y-contain sm:max-h-full sm:self-stretch";

/** 礼品卡中心 · Cards：云端礼品卡工厂（QA），主内容区 iframe */
const GIFT_CARDS_FACTORY_IFRAME_SRC = "https://cloud.menusifucloudqa.com/factory/giftcardb";

function isGiftCardsFactoryPath(path: string): boolean {
  return path === "/gift-cards/cards" || path.startsWith("/gift-cards/cards/");
}

function renderGiftCardsFactoryIframePanel(): string {
  const src = escapeHtml(GIFT_CARDS_FACTORY_IFRAME_SRC);
  return `
    <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background shadow-sm">
      <p class="sr-only">内嵌云端礼品卡工厂。若内容空白，请确认 cloud.menusifucloudqa.com 允许被本后台来源嵌入。</p>
      <iframe
        title="${escapeHtml(t("giftCards.embedTitle"))}"
        class="block h-full min-h-[22rem] w-full flex-1 border-0 sm:min-h-0"
        src="${src}"
        referrerpolicy="no-referrer-when-downgrade"
        allow="clipboard-read; clipboard-write; fullscreen"
      ></iframe>
    </div>`;
}

/** 信贷中心：侧栏点击在新标签页打开 EZ Capital（站内不嵌 iframe） */
const CAPITAL_EXTERNAL_URL = "https://www.ezcapital.com/zh";

/** 本地嵌入页 URL：附带 embedded 与构建版本，避免 GitHub Pages / 浏览器长期缓存旧 iframe 内容 */
const EMBEDDED_PAGE_VERSION = import.meta.env.DEV ? String(Date.now()) : BUILD_STAMP;

function embeddedPageSrc(path: string): string {
  const applicationBaseUrl = import.meta.env.DEV
    ? `${window.location.origin}/`
    : document.baseURI;
  return buildEmbeddedPageSrc(path, EMBEDDED_PAGE_VERSION, applicationBaseUrl);
}

/** 效期管理：WMS 效期分类（主内容区 iframe） */
const INVENTORY_EXPIRY_WMS_IFRAME_SRC =
  "https://wms.menusifuchina.com/platform-expiration-category";

/** 营销中心 → 屏保：复用 Configuration center 屏保功能页（主内容区 iframe） */
const MARKETING_SCREENSAVER_IFRAME_SRC = embeddedPageSrc("./Configuration%20center/kiosk-screensaver.html");
/** 营销中心 → 广告：复用 Configuration center 广告功能页（主内容区 iframe） */
const MARKETING_ADS_IFRAME_SRC = embeddedPageSrc("./Configuration%20center/marketing-ads.html");
/** 营销中心 → 海报 Pro */
const MARKETING_POSTER_PRO_IFRAME_SRC = embeddedPageSrc("./Configuration%20center/marketing-poster-pro.html");
/** 素材中心 → 图片素材：复用 Configuration center 图片素材页（主内容区 iframe） */
const ASSET_CENTER_MATERIALS_IFRAME_SRC = embeddedPageSrc("./Configuration%20center/material.html");
/** 前厅管理中心 → 菜单下单限制：复用 Configuration center 下单限制配置页（主内容区 iframe） */
const FOH_MENU_ORDER_LIMIT_IFRAME_SRC = embeddedPageSrc("./Configuration%20center/order-limit.html");
/** 前厅管理中心 → 自助餐规则：独立配置与数据空间 */
const FOH_BUFFET_RULES_IFRAME_SRC = embeddedPageSrc("./Configuration%20center/buffet-rule.html");
/** 前厅管理中心 → eMenu Pro：嵌入 emenuPro 管理端（主内容区 iframe） */
const FOH_EMENU_PRO_IFRAME_SRC = embeddedPageSrc("./emenu-pro/index.html");
/** eMenu Pro iframe 向父页索取的演示 sessionKey（与 embedded-mock-api.js 一致） */
const FOH_EMENU_PRO_SESSION_KEY = "bplant-emenu-pro-demo";
/** 报表中心 → 员工报表 → 小费分配：嵌入 TipOut 项目 */
const REPORTS_TIPS_ALLOCATION_IFRAME_SRC = embeddedPageSrc("./TipOut/index.html");
/** 团队管理 → 角色与员工：嵌入 TipOut 员工列表 */
function isInventoryExpiryIframePath(path: string): boolean {
  const route = path.split("?")[0].replace(/\/$/, "");
  return route === "/operations/inventory-ordering/expiry" || route === "/operations/inventory-ordering/expiry/categories";
}

function isMarketingScreensaverIframePath(path: string): boolean {
  const route = path.split("?")[0].replace(/\/$/, "");
  return route === "/marketing/screensaver" || isMarketingDisplayPath(path);
}

function isMarketingAdsIframePath(path: string): boolean {
  return path === "/marketing/ads" || path.startsWith("/marketing/ads/");
}

function isMarketingPosterProIframePath(path: string): boolean {
  return path === "/marketing/poster-pro" || path.startsWith("/marketing/poster-pro/");
}

function isAssetCenterMaterialsIframePath(path: string): boolean {
  return path === "/asset-center/materials" || path.startsWith("/asset-center/materials/");
}

function isFohMenuOrderLimitsIframePath(path: string): boolean {
  return (
    path === "/operations/queue-call/menu-order-limits" ||
    path.startsWith("/operations/queue-call/menu-order-limits/")
  );
}

function isFohBuffetRulesIframePath(path: string): boolean {
  return path === "/operations/queue-call/buffet-rules" || path.startsWith("/operations/queue-call/buffet-rules/");
}

function isFohEmenuProIframePath(path: string): boolean {
  return path === "/operations/queue-call/emenu-pro" || path.startsWith("/operations/queue-call/emenu-pro/");
}

let fohEmenuProMessageBridgeBound = false;

/** 响应 eMenu Pro iframe 的 getSessionKey，供模板配置接口使用 */
function bindFohEmenuProIframeBridge(): void {
  if (fohEmenuProMessageBridgeBound) return;
  fohEmenuProMessageBridgeBound = true;
  window.addEventListener("message", (event) => {
    const data = event.data as { type?: string } | null;
    if (!data || data.type !== "getSessionKey") return;
    const frame = document.querySelector<HTMLIFrameElement>("[data-foh-emenu-pro-frame] iframe");
    if (!frame?.contentWindow || event.source !== frame.contentWindow) return;
    frame.contentWindow.postMessage({ type: "sessionKey", data: FOH_EMENU_PRO_SESSION_KEY }, "*");
  });
}

let tipOutScopeStoreBridgeBound = false;

/** 响应 TipOut 员工列表页内门店筛选，写入全局 scope */
function bindTipOutScopeStoreBridge(): void {
  if (tipOutScopeStoreBridgeBound) return;
  tipOutScopeStoreBridgeBound = true;
  window.addEventListener("message", (event) => {
    const data = event.data as { type?: string; storeId?: string } | null;
    if (!data || data.type !== "menusifu:set-scope-store") return;
    const storeId = typeof data.storeId === "string" ? data.storeId.trim() : "";
    if (!storeId) return;
    const scope = readScopeFilters();
    if (scope.store === storeId) {
      syncScopeFilterMetaForEmbeddedPages({ ...scope, store: storeId });
      return;
    }
    writeScopeFilters({ ...scope, store: storeId });
  });
}

function isReportsTipsAllocationIframePath(path: string): boolean {
  return path === "/reports/staff/tips-allocation" || path.startsWith("/reports/staff/tips-allocation/");
}

function isTeamRolesEmployeesPath(path: string): boolean {
  return path === "/team/roles-employees" || path.startsWith("/team/roles-employees/");
}

function isTeamTipsManagementPath(path: string): boolean {
  return path === "/team/tips" || path.startsWith("/team/tips/");
}

function isTeamPayrollReportPath(path: string): boolean {
  return path === "/team/payroll-report" || path.startsWith("/team/payroll-report/");
}

function getModuleDefaultChildPath(moduleId: string, fallbackPath: string): string {
  const mod = NAV_MODULES.find((x) => x.id === moduleId);
  return mod?.defaultChildPath ?? fallbackPath;
}

/** 主区全宽嵌入 WMS 效期分类 */
function renderInventoryExpiryIframeSplit(): string {
  return `
    <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-background shadow-sm">
      <iframe
        title="${escapeHtml(t("inventory.iframeTitle"))}"
        class="block h-full min-h-[22rem] w-full flex-1 border-0 sm:min-h-0"
        src="${INVENTORY_EXPIRY_WMS_IFRAME_SRC}"
        referrerpolicy="no-referrer-when-downgrade"
        allow="clipboard-read; clipboard-write; fullscreen"
      ></iframe>
    </div>`;
}

/** 主区全宽嵌入营销中心屏保功能页 */
function renderMarketingScreensaverIframePanel(): string {
  if (location.hash.slice(1).split("?")[0].replace(/\/$/, "") === "/marketing/screensaver") {
    try { ensureDisplayDemo(true); } catch (error) { console.warn("广告演示数据未初始化", error); }
    return `
    <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <iframe
        title="营销中心广告位管理"
        data-marketing-screensaver-frame
        class="block h-full w-full flex-1 border-0"
        src="${MARKETING_SCREENSAVER_IFRAME_SRC}"
        referrerpolicy="no-referrer-when-downgrade"
        allow="clipboard-read; clipboard-write; fullscreen"
      ></iframe>
    </div>`;
  }
  return renderMarketingDisplayPage(location.hash.replace(/^#/, ""));
}

/** 主区全宽嵌入营销中心广告功能页 */
function renderMarketingAdsIframePanel(): string {
  return `
    <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <iframe
        title="营销中心广告功能"
        class="block h-full w-full flex-1 border-0"
        src="${MARKETING_ADS_IFRAME_SRC}"
        referrerpolicy="no-referrer-when-downgrade"
        allow="clipboard-read; clipboard-write; fullscreen"
      ></iframe>
    </div>`;
}

/** 主区全宽嵌入营销中心海报 Pro 功能页 */
function renderMarketingPosterProIframePanel(): string {
  return `
    <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <iframe
        title="营销中心海报 Pro"
        class="block h-full w-full flex-1 border-0"
        src="${MARKETING_POSTER_PRO_IFRAME_SRC}"
        referrerpolicy="no-referrer-when-downgrade"
        allow="clipboard-read; clipboard-write; fullscreen"
      ></iframe>
    </div>`;
}

/** 主区全宽嵌入素材中心图片素材功能页 */
function renderAssetCenterMaterialsIframePanel(): string {
  return `
    <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <iframe
        title="素材中心图片素材功能"
        class="block h-full w-full flex-1 border-0"
        src="${ASSET_CENTER_MATERIALS_IFRAME_SRC}"
        referrerpolicy="no-referrer-when-downgrade"
        allow="clipboard-read; clipboard-write; fullscreen"
      ></iframe>
    </div>`;
}

/** 前厅管理中心 · 菜单下单限制（数量设计器 + 每轮互斥/组合） */
function renderFohMenuOrderLimitsPagePanel(): string {
  const path = readAppHashPath();
  if (path === FOH_ORDER_AUDIT_PATH) return renderFohOrderAudit();
  return renderFohMenuOrderLimitsPanel(FOH_MENU_ORDER_LIMIT_IFRAME_SRC, path);
}

function renderFohBuffetRulesPagePanel(): string {
  return renderFohBuffetRulesPanel(FOH_BUFFET_RULES_IFRAME_SRC);
}

/** 前厅管理中心 · eMenu Pro 设置（嵌入 emenuPro 管理端） */
function renderFohEmenuProIframePanel(): string {
  return `
    <div class="relative flex h-full min-h-0 min-w-0 flex-1 flex-col overflow-hidden" data-foh-emenu-pro-frame>
      <iframe
        title="${escapeHtml(t("fohEmenuPro.iframeTitle"))}"
        class="block h-full min-h-0 w-full flex-1 border-0"
        src="${FOH_EMENU_PRO_IFRAME_SRC}"
        referrerpolicy="no-referrer-when-downgrade"
        allow="clipboard-read; clipboard-write; fullscreen"
      ></iframe>
    </div>`;
}

/** 主区全宽嵌入报表中心小费分配（TipOut） */
function renderReportsTipsAllocationIframePanel(): string {
  return `
    <div class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      <iframe
        title="报表中心小费分配"
        data-tipout-rules-frame
        class="block h-full w-full flex-1 border-0"
        src="${REPORTS_TIPS_ALLOCATION_IFRAME_SRC}"
        referrerpolicy="no-referrer-when-downgrade"
        allow="clipboard-read; clipboard-write; fullscreen"
      ></iframe>
    </div>`;
}

/** 团队管理原生员工与岗位页：保留主项目导航和账号栏，不加载 TipOut iframe。 */
function renderTeamRolesEmployeesPanel(): string {
  ensureInPageDefaultStoreSelected();
  syncScopeFilterMetaForEmbeddedPages();
  return `
    <div data-team-employees-scroll class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto bg-[#f3f4f6]">
      <div class="block min-h-full min-w-0" data-team-employees-root></div>
    </div>`;
}

/** 团队管理原生小费管理页：保留主项目导航、账号栏与全局作用域。 */
function renderTeamTipsManagementPanel(path: string): string {
  const fullscreen = isTipsFullscreenRoute(parseTipsRoute(path));
  return `
    <div data-team-tips-scroll ${fullscreen ? "data-team-tips-flow-fullscreen" : ""} class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto bg-[#f3f4f6] ${fullscreen ? "team-tips-flow-fullscreen" : ""}">
      <div class="block min-h-full min-w-0" data-team-tips-root></div>
    </div>`;
}

/** 团队管理原生薪资管理页：保留主项目导航和账号栏，不加载 TipOut iframe。 */
function renderTeamPayrollReportPanel(): string {
  return `
    <div data-team-payroll-scroll class="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto bg-[#f3f4f6]">
      <div class="block min-h-full min-w-0" data-team-payroll-root></div>
    </div>`;
}

/** 员工报表主内容：小费汇总/明细与薪资均为独立统计维度，不嵌入小费管理 / 薪资管理 */
function renderTeamReportsMainPanel(path: string, title: string, tabModule?: NavModule): string {
  return `${renderPlaceholder(path, title, tabModule, { teamReportsSubnav: true })}${renderTeamReportsCloudNoticeDialog()}`;
}

/** 非侧栏二级且仅一条子路由时不渲染顶部 Tab（避免单子模块出现一条 Tab） */
function shouldShowModuleTabs(tabModule: NavModule | undefined): boolean {
  if (!tabModule || tabModule.subNavPlacement === "sidebar" || tabModule.subNavPlacement === "sheet") return false;
  /** 库存管理中心、商品中心：二级在侧栏滑出层，主区不展示 Tab */
  if (
    tabModule.id === "inventory-ordering" ||
    tabModule.id === "product-center-main" ||
    tabModule.id === "marketing" ||
    tabModule.id === "promotions" ||
    tabModule.id === "members" ||
    tabModule.id === "gift-cards" ||
    tabModule.id === "reports-finance" ||
    tabModule.id === "print-templates" ||
    tabModule.id === "reservations"
  )
    return false;
  return tabModule.children.length > 1;
}

const INVENTORY_SHEET_OPEN_KEY = "sidebar-inventory-secondary-open";
const PRODUCT_CENTER_MAIN_SHEET_OPEN_KEY = "sidebar-product-center-main-secondary-open";
const MARKETING_SHEET_OPEN_KEY = "sidebar-marketing-secondary-open";
const PROMOTIONS_SHEET_OPEN_KEY = "sidebar-promotions-secondary-open";
const MEMBERS_SHEET_OPEN_KEY = "sidebar-members-secondary-open";
const GIFT_CARDS_SHEET_OPEN_KEY = "sidebar-gift-cards-secondary-open";
const REPORTS_SHEET_OPEN_KEY = "sidebar-reports-secondary-open";
const PRINT_SHEET_OPEN_KEY = "sidebar-print-secondary-open";
const RESERVATIONS_SHEET_OPEN_KEY = "sidebar-reservations-secondary-open";
/** 商品中心滑层内「商品管理」整块子导航的展开/收起（sessionStorage） */
const PCM_SHEET_BP_MGMT_EXPAND_KEY = "pcm-sheet-brand-products-mgmt-expanded";
/** 商品中心滑层内「品牌菜单」下「菜单 / 下发记录」子导航的展开/收起（sessionStorage） */
const PCM_SHEET_BRAND_MENU_EXPAND_KEY = "pcm-sheet-brand-menu-expanded";
/** 商品中心滑层内「门店管理」下门店商品子导航的展开/收起（sessionStorage） */
const PCM_SHEET_STORE_MENU_EXPAND_KEY = "pcm-sheet-store-menu-expanded";

/** 与 `mountPath` 同步：用于在 hash 真正切离库存域时关闭滑层，且不误伤「同路径下仅开关滑层」的 mount */
let lastSidebarMountPathForInventorySheet = "";
/** 商品中心（主导航入口）滑层：离开品牌/门店商品相关路由时关闭 */
let lastSidebarMountPathForProductCenterMainSheet = "";
/** 营销中心滑层：离开 `/marketing` 域时关闭 */
let lastSidebarMountPathForMarketingSheet = "";
/** 促销中心滑层：离开 `/promotions` 域时关闭 */
let lastSidebarMountPathForPromotionsSheet = "";
/** 会员中心滑层：离开 `/members` 域时关闭 */
let lastSidebarMountPathForMembersSheet = "";
/** 礼品卡中心滑层：离开 `/gift-cards` 域时关闭 */
let lastSidebarMountPathForGiftCardsSheet = "";
/** 报表中心滑层：离开报表站内域时关闭 */
let lastSidebarMountPathForReportsSheet = "";
/** 打印中心滑层：离开 `/print-templates` 域时关闭 */
let lastSidebarMountPathForPrintSheet = "";
/** 预约等位中心滑层：离开 `/operations/reservations` 域时关闭 */
let lastSidebarMountPathForReservationsSheet = "";
/** 主壳上一次渲染的路由：用于区分“导航回主页”和“主页内打开二级菜单后的重绘”。 */
let lastPrimaryShellMountPath = "";

/** `subNavPlacement: "sheet"` 的模块：二级滑层打开状态（sessionStorage JSON） */
const NAV_MODULE_SHEETS_OPEN_KEY = "sidebar-nav-module-sheets-open-json-v1";
/** 与 `mountPath` 同步：用于在离开各模块站内域时关闭对应滑层（按模块记录上次站内路径） */
let lastNavHubMountPathByModuleId: Record<string, string> = {};
/** 浅色侧栏白底 + 深色模式深侧栏：选中 / 分隔 / 标题等（避免写死 `text-white` / `border-white`） */
const SBR_ACTIVE = "bg-sidebar-active/12 text-sidebar-foreground dark:bg-white/10 dark:text-white";
const SBR_ACTIVE_FM = "bg-sidebar-active/12 font-medium text-sidebar-foreground dark:bg-white/10 dark:text-white";
const SBR_MUTED_ROW =
  "text-sidebar-muted hover:bg-sidebar-foreground/[0.06] dark:hover:bg-white/5 hover:text-sidebar-foreground";
const SBR_DIVIDER_B = "border-b border-sidebar-foreground/10 dark:border-white/10";
const SBR_DIVIDER_L = "border-l border-sidebar-foreground/10 dark:border-white/10";
const SBR_DIVIDER_T = "border-t border-sidebar-foreground/10 dark:border-white/10";
const SBR_TITLE = "text-sidebar-foreground dark:text-white";
const SBR_ICON_BTN =
  "text-sidebar-muted transition-colors hover:bg-sidebar-foreground/[0.06] dark:hover:bg-white/5 hover:text-sidebar-foreground";
const SBR_SHEET_GROUP_HEAD =
  "text-sidebar-foreground dark:text-white transition-colors hover:bg-sidebar-foreground/[0.06] dark:hover:bg-white/5";
const SBR_SHEET_SHADOW =
  "shadow-[6px_0_28px_rgba(15,23,42,0.07)] dark:shadow-[6px_0_32px_rgba(0,0,0,0.45)]";

function readNavModuleSheetsOpenState(): Record<string, boolean> {
  try {
    const raw = sessionStorage.getItem(NAV_MODULE_SHEETS_OPEN_KEY);
    if (!raw) return {};
    const o = JSON.parse(raw) as unknown;
    if (!o || typeof o !== "object" || Array.isArray(o)) return {};
    const out: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(o as Record<string, unknown>)) {
      if (v === true) out[k] = true;
    }
    return out;
  } catch {
    return {};
  }
}

function readNavModuleSheetOpen(moduleId: string): boolean {
  return readNavModuleSheetsOpenState()[moduleId] === true;
}

/** 仅在滑层真正从关闭变为打开时重置搜索；同一打开周期内的重绘保留查询。 */
function resetHubSearchOnOpenTransition(hubId: string, wasOpen: boolean, open: boolean): void {
  if (!wasOpen && open) clearHubSheetSearch(hubId);
}

function setNavModuleSheetOpen(moduleId: string, open: boolean): void {
  const wasOpen = readNavModuleSheetOpen(moduleId);
  resetHubSearchOnOpenTransition(moduleId, wasOpen, open);
  const next = { ...readNavModuleSheetsOpenState() };
  if (open) next[moduleId] = true;
  else {
    delete next[moduleId];
    clearHubSheetSearch(moduleId);
  }
  try {
    sessionStorage.setItem(NAV_MODULE_SHEETS_OPEN_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

function closeAllNavModuleSheets(): void {
  clearAllHubSheetSearch();
  try {
    sessionStorage.removeItem(NAV_MODULE_SHEETS_OPEN_KEY);
  } catch {
    /* ignore */
  }
}

function closeAllSidebarSecondarySheets(): void {
  activeTertiarySheetTrail = [];
  setInventorySecondarySheetOpen(false);
  setProductCenterMainSecondarySheetOpen(false);
  setMarketingSecondarySheetOpen(false);
  setPromotionsSecondarySheetOpen(false);
  setMembersSecondarySheetOpen(false);
  setGiftCardsSecondarySheetOpen(false);
  setReportsSecondarySheetOpen(false);
  setPrintSecondarySheetOpen(false);
  setReservationsSecondarySheetOpen(false);
  closeAllNavModuleSheets();
}

let inventorySheetEscapeListenerBound = false;

function ensureInventorySheetEscapeListener(): void {
  if (inventorySheetEscapeListenerBound) return;
  inventorySheetEscapeListenerBound = true;
  window.addEventListener("keydown", (ev) => {
    if (ev.key !== "Escape" || aiAssistantPanelOpen) return;
    let closed = false;
    if (readInventorySecondarySheetOpen()) {
      setInventorySecondarySheetOpen(false);
      closed = true;
    }
    if (readProductCenterMainSecondarySheetOpen()) {
      setProductCenterMainSecondarySheetOpen(false);
      closed = true;
    }
    if (readMarketingSecondarySheetOpen()) {
      setMarketingSecondarySheetOpen(false);
      closed = true;
    }
    if (readPromotionsSecondarySheetOpen()) {
      setPromotionsSecondarySheetOpen(false);
      closed = true;
    }
    if (readMembersSecondarySheetOpen()) {
      setMembersSecondarySheetOpen(false);
      closed = true;
    }
    if (readGiftCardsSecondarySheetOpen()) {
      setGiftCardsSecondarySheetOpen(false);
      closed = true;
    }
    if (readReportsSecondarySheetOpen()) {
      setReportsSecondarySheetOpen(false);
      closed = true;
    }
    if (readPrintSecondarySheetOpen()) {
      setPrintSecondarySheetOpen(false);
      closed = true;
    }
    if (readReservationsSecondarySheetOpen()) {
      setReservationsSecondarySheetOpen(false);
      closed = true;
    }
    if (Object.keys(readNavModuleSheetsOpenState()).length > 0) {
      closeAllNavModuleSheets();
      closed = true;
    }
    if (closed) mount();
  });
}

function isInventoryManagementPath(path: string): boolean {
  return path === "/operations/inventory-ordering" || path.startsWith("/operations/inventory-ordering/");
}

function readInventorySecondarySheetOpen(): boolean {
  try {
    return sessionStorage.getItem(INVENTORY_SHEET_OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

function setInventorySecondarySheetOpen(open: boolean): void {
  const wasOpen = readInventorySecondarySheetOpen();
  resetHubSearchOnOpenTransition("inventory-ordering", wasOpen, open);
  try {
    if (open) sessionStorage.setItem(INVENTORY_SHEET_OPEN_KEY, "true");
    else {
      sessionStorage.removeItem(INVENTORY_SHEET_OPEN_KEY);
      clearHubSheetSearch("inventory-ordering");
    }
  } catch {
    /* ignore */
  }
}

function getInventorySecondaryNavItems(): NavModule["children"] {
  const m = NAV_MODULES.find((x) => x.id === "inventory-ordering");
  return filterNavItemsByPlatformPreset("inventory-ordering", m?.children ?? []).filter((item) => item.id !== "inv-settings");
}

function isProductCenterMainHubPath(path: string): boolean {
  if (path === "/product-center-main" || path.startsWith("/product-center-main/")) return true;
  if (path === "/brand-products" || path.startsWith("/brand-products/")) return true;
  if (path === "/brand-menu" || path.startsWith("/brand-menu/")) return true;
  if (path === "/menu" || path.startsWith("/menu/")) return true;
  return false;
}

function readProductCenterMainSecondarySheetOpen(): boolean {
  try {
    return sessionStorage.getItem(PRODUCT_CENTER_MAIN_SHEET_OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

function setProductCenterMainSecondarySheetOpen(open: boolean): void {
  const wasOpen = readProductCenterMainSecondarySheetOpen();
  resetHubSearchOnOpenTransition("product-center-main", wasOpen, open);
  try {
    if (open) sessionStorage.setItem(PRODUCT_CENTER_MAIN_SHEET_OPEN_KEY, "true");
    else {
      sessionStorage.removeItem(PRODUCT_CENTER_MAIN_SHEET_OPEN_KEY);
      clearHubSheetSearch("product-center-main");
    }
  } catch {
    /* ignore */
  }
}

function isMarketingHubPath(path: string): boolean {
  return path === "/marketing" || path.startsWith("/marketing/");
}

function readMarketingSecondarySheetOpen(): boolean {
  try {
    return sessionStorage.getItem(MARKETING_SHEET_OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

function setMarketingSecondarySheetOpen(open: boolean): void {
  const wasOpen = readMarketingSecondarySheetOpen();
  resetHubSearchOnOpenTransition("marketing", wasOpen, open);
  try {
    if (open) sessionStorage.setItem(MARKETING_SHEET_OPEN_KEY, "true");
    else {
      sessionStorage.removeItem(MARKETING_SHEET_OPEN_KEY);
      clearHubSheetSearch("marketing");
    }
  } catch {
    /* ignore */
  }
}

function isPromotionsHubPath(path: string): boolean {
  return path === "/promotions" || path.startsWith("/promotions/");
}

function readPromotionsSecondarySheetOpen(): boolean {
  try {
    return sessionStorage.getItem(PROMOTIONS_SHEET_OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

function setPromotionsSecondarySheetOpen(open: boolean): void {
  const wasOpen = readPromotionsSecondarySheetOpen();
  resetHubSearchOnOpenTransition("promotions", wasOpen, open);
  try {
    if (open) sessionStorage.setItem(PROMOTIONS_SHEET_OPEN_KEY, "true");
    else {
      sessionStorage.removeItem(PROMOTIONS_SHEET_OPEN_KEY);
      clearHubSheetSearch("promotions");
    }
  } catch {
    /* ignore */
  }
}

function isMembersHubPath(path: string): boolean {
  return path === "/members" || path.startsWith("/members/");
}

function readMembersSecondarySheetOpen(): boolean {
  try {
    return sessionStorage.getItem(MEMBERS_SHEET_OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

function setMembersSecondarySheetOpen(open: boolean): void {
  const wasOpen = readMembersSecondarySheetOpen();
  resetHubSearchOnOpenTransition("members", wasOpen, open);
  try {
    if (open) sessionStorage.setItem(MEMBERS_SHEET_OPEN_KEY, "true");
    else {
      sessionStorage.removeItem(MEMBERS_SHEET_OPEN_KEY);
      clearHubSheetSearch("members");
    }
  } catch {
    /* ignore */
  }
}

function isGiftCardsHubPath(path: string): boolean {
  return path === "/gift-cards" || path.startsWith("/gift-cards/");
}

function readGiftCardsSecondarySheetOpen(): boolean {
  try {
    return sessionStorage.getItem(GIFT_CARDS_SHEET_OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

function setGiftCardsSecondarySheetOpen(open: boolean): void {
  const wasOpen = readGiftCardsSecondarySheetOpen();
  resetHubSearchOnOpenTransition("gift-cards", wasOpen, open);
  try {
    if (open) sessionStorage.setItem(GIFT_CARDS_SHEET_OPEN_KEY, "true");
    else {
      sessionStorage.removeItem(GIFT_CARDS_SHEET_OPEN_KEY);
      clearHubSheetSearch("gift-cards");
    }
  } catch {
    /* ignore */
  }
}

function readReportsSecondarySheetOpen(): boolean {
  try {
    return sessionStorage.getItem(REPORTS_SHEET_OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

function setReportsSecondarySheetOpen(open: boolean): void {
  const wasOpen = readReportsSecondarySheetOpen();
  resetHubSearchOnOpenTransition("reports-finance", wasOpen, open);
  try {
    if (open) sessionStorage.setItem(REPORTS_SHEET_OPEN_KEY, "true");
    else {
      sessionStorage.removeItem(REPORTS_SHEET_OPEN_KEY);
      clearHubSheetSearch("reports-finance");
    }
  } catch {
    /* ignore */
  }
}

function isPrintTemplatesHubPath(path: string): boolean {
  return path === "/print-templates" || path.startsWith("/print-templates/");
}

function readPrintSecondarySheetOpen(): boolean {
  try {
    return sessionStorage.getItem(PRINT_SHEET_OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

function setPrintSecondarySheetOpen(open: boolean): void {
  const wasOpen = readPrintSecondarySheetOpen();
  resetHubSearchOnOpenTransition("print-templates", wasOpen, open);
  try {
    if (open) sessionStorage.setItem(PRINT_SHEET_OPEN_KEY, "true");
    else {
      sessionStorage.removeItem(PRINT_SHEET_OPEN_KEY);
      clearHubSheetSearch("print-templates");
    }
  } catch {
    /* ignore */
  }
}

function readReservationsSecondarySheetOpen(): boolean {
  try {
    return sessionStorage.getItem(RESERVATIONS_SHEET_OPEN_KEY) === "true";
  } catch {
    return false;
  }
}

function setReservationsSecondarySheetOpen(open: boolean): void {
  const wasOpen = readReservationsSecondarySheetOpen();
  resetHubSearchOnOpenTransition("reservations", wasOpen, open);
  try {
    if (open) sessionStorage.setItem(RESERVATIONS_SHEET_OPEN_KEY, "true");
    else {
      sessionStorage.removeItem(RESERVATIONS_SHEET_OPEN_KEY);
      clearHubSheetSearch("reservations");
    }
  } catch {
    /* ignore */
  }
}

const PCM_SHEET_GROUP_CHEVRON = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;

/** 当前侧滑层的递归下钻路径。仅保存在内存中，刷新或路由切换不会恢复。 */
let activeTertiarySheetTrail: string[] = [];

/** Navigation-only state: every submenu replaces the current sheet at the same top edge. */
let navigationSheetStack: { hubId: string; levels: Array<{ controls: string; title: string }> } | null = null;

function mountNavigationSubmenuSheet(app: HTMLElement): void {
  const state = navigationSheetStack;
  if (!state?.levels.length) return;
  const sheet = Array.from(app.querySelectorAll<HTMLElement>("[data-hub-sheet-root]"))
    .find((el) => el.dataset.hubSheetRoot === state.hubId && el.getAttribute("aria-hidden") === "false");
  if (!sheet) {
    navigationSheetStack = null;
    return;
  }
  const level = state.levels[state.levels.length - 1];
  const source = Array.from(sheet.querySelectorAll<HTMLElement>("[id]"))
    .find((el) => el.id === level.controls);
  if (!source) {
    navigationSheetStack = null;
    return;
  }
  const contents = source.cloneNode(true) as HTMLElement;
  contents.removeAttribute("id");
  contents.removeAttribute("aria-hidden");
  contents.className = "navigation-submenu-content space-y-1";
  contents.querySelectorAll<HTMLElement>("[tabindex='-1']").forEach((el) => el.removeAttribute("tabindex"));
  const frame = document.createElement("div");
  frame.className = "flex min-h-0 flex-1 flex-col bg-sidebar";
  frame.dataset.navigationSubmenuSheet = state.hubId;
  frame.dataset.navigationMotionDepth = String(state.levels.length);
  frame.innerHTML = `
    <div class="flex h-14 shrink-0 items-center gap-1 ${SBR_DIVIDER_B} px-2">
      <button type="button" data-navigation-sheet-back aria-label="${escapeHtml(state.levels.length > 1 ? `返回${state.levels[state.levels.length - 2].title}` : "返回上一级菜单")}"
        class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${SBR_ICON_BTN} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>
      </button>
      <span class="min-w-0 truncate text-sm font-semibold ${SBR_TITLE}">${escapeHtml(level.title)}</span>
      ${renderNavigationRootButton()}
    </div>
    <nav class="sidebar-primary-nav-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="${escapeHtml(level.title)}子导航"></nav>`;
  frame.querySelector("nav")!.append(contents);
  sheet.replaceChildren(frame);
  sheet.setAttribute("aria-label", `${level.title}子导航`);
}

function syncMerchantNavigationMotion(app: HTMLElement, previous: HTMLElement | null, samePage: boolean): void {
  const selector = '[data-hub-sheet-root][aria-hidden="false"]';
  const current = app.querySelector<HTMLElement>(selector);
  const previousLevel = previous?.querySelector<HTMLElement>("[data-navigation-motion-depth]");
  const currentLevel = current?.querySelector<HTMLElement>("[data-navigation-motion-depth]");

  if (current && (current.id !== previous?.id ||
      Number(currentLevel?.dataset.navigationMotionDepth ?? 0) > Number(previousLevel?.dataset.navigationMotionDepth ?? 0))) {
    slideAdminNavigationIn(currentLevel ?? current);
  } else if (samePage && previous && current?.id === previous.id &&
      Number(currentLevel?.dataset.navigationMotionDepth ?? 0) < Number(previousLevel?.dataset.navigationMotionDepth ?? 0)) {
    slideAdminNavigationOut(previousLevel ?? previous, current);
  } else if (samePage && previous && !current) {
    const closed = document.getElementById(previous.id);
    if (closed?.parentElement && app.contains(closed)) {
      slideAdminNavigationOut(closed, closed.parentElement);
    }
  }
}

function bindNavigationSubmenuSheets(app: HTMLElement): void {
  bindNavigationSubmenuActions(app, {
    returnToRoot: (sheet) => {
      navigationSheetStack = null;
      closeAllSidebarSecondarySheets();
      mount();
      document.querySelector<HTMLElement>(`#nav-tree [aria-controls="${CSS.escape(sheet.id)}"]`)?.focus({ preventScroll: true });
    },
    back: () => {
      navigationSheetStack?.levels.pop();
      if (!navigationSheetStack?.levels.length) navigationSheetStack = null;
      mount();
    },
    open: (hubId, controls, title) => {
      if (navigationSheetStack?.hubId !== hubId) navigationSheetStack = { hubId, levels: [] };
      navigationSheetStack!.levels.push({ controls, title });
      activeTertiarySheetTrail = [];
      clearAllHubSheetSearch();
      mount();
    },
    keepLeaf: () => !!navigationSheetStack,
  });
}

type PcSheetDarkSubnavOpts = {
  /** 品牌商品：显式「商品管理 → 二级 / 分组下 → 三级」层级与 aria */
  brandProductSecondLevel?: boolean;
  /** `brandProductSecondLevel` 为 true 时，可选覆盖外层 `nav` 的 `aria-label`（如品牌菜单子导航） */
  sheetGroupedSubnavAriaLabel?: string;
};

/** 商品中心侧滑层内：深色样式；`brandProductSecondLevel` 时条目为商品管理下二级，分组内为三级 */
function renderPcSheetDarkSubnav(
  path: string,
  items: ProductCenterSidebarSubItem[],
  getActiveSubPath: (p: string) => string,
  getCollapsibleChildActivePath: (p: string, item: ProductCenterSidebarSubItem) => string,
  opts?: PcSheetDarkSubnavOpts,
): string {
  let drilledParent: ProductCenterSidebarSubItem | ProductCenterSidebarSubchild | undefined;
  let drilledNodes: Array<ProductCenterSidebarSubItem | ProductCenterSidebarSubchild> = items;
  for (const nodeId of activeTertiarySheetTrail) {
    const next = drilledNodes.find((node) => (node.id ?? node.path) === nodeId && node.sidebarChildren?.length);
    if (!next?.sidebarChildren?.length) {
      drilledParent = undefined;
      drilledNodes = items;
      break;
    }
    drilledParent = next;
    drilledNodes = next.sidebarChildren;
  }
  if (drilledParent && activeTertiarySheetTrail.length > 0 && !navigationSheetStack) {
    return `
      <div class="space-y-3" data-tertiary-sheet-frame="${escapeHtml(activeTertiarySheetTrail.join("/"))}">
        <button type="button" data-tertiary-sheet-back
          class="flex min-h-10 w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium ${SBR_MUTED_ROW} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active">
          <span aria-hidden="true">←</span>
          <span class="min-w-0 flex-1 truncate">${pick(drilledParent.title, drilledParent.titleEn)}</span>
        </button>
        <ul class="space-y-1 border-l-2 border-transparent pl-2.5" role="list">
          ${drilledNodes
            .map((child) => {
              const childId = child.id ?? child.path;
              if (child.sidebarChildren?.length) {
                return `<li><button type="button" data-tertiary-sidebar-toggle="${escapeHtml(childId)}"
                  class="flex min-h-11 w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${SBR_MUTED_ROW} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active">
                  <span class="min-w-0 flex-1 truncate">${pick(child.title, child.titleEn)}</span><span aria-hidden="true">→</span>
                </button></li>`;
              }
              const selected = path === child.path || path.startsWith(`${child.path}/`);
              return `<li><a href="#${child.path}" data-navigation-sheet-leaf
                class="flex min-h-11 items-center rounded-lg px-3 py-2 text-sm transition-colors duration-200 ${selected ? SBR_ACTIVE_FM : SBR_MUTED_ROW} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active"
                ${selected ? 'aria-current="page"' : ""}>${pick(child.title, child.titleEn)}</a></li>`;
            })
            .join("")}
        </ul>
      </div>`;
  }
  const activeSub = getActiveSubPath(path);
  const bp2 = opts?.brandProductSecondLevel === true;
  const l2ListClass = bp2
    ? "space-y-1 border-l-2 border-transparent pl-2.5"
    : "space-y-0.5";
  /** 二级行：折叠父行与叶子链同一水平内边距，与「套餐组」等叶子项左缘对齐 */
  const l2RowHorizontal = bp2 ? "pl-0.5 pr-2.5" : "px-2.5";
  const l3WrapClass = bp2
    ? "mt-1.5 space-y-0.5 border-l-2 border-sidebar-foreground/20 dark:border-white/25 ml-2 pl-3"
    : "mt-1 space-y-0.5 border-l border-sidebar-foreground/15 dark:border-white/15 ml-3 pl-2";

  const renderItem = (item: ProductCenterSidebarSubItem): string => {
    const children = item.sidebarChildren;
    if (children?.length) {
      const prefix = item.activePrefix ?? item.path;
      const inGroup = path === prefix || path.startsWith(`${prefix}/`);
      const expanded = false;
      const parentSelected = item.path === activeSub && !["team-roles", "team-clock"].includes(item.id);
      const childrenId = `pcm-sheet-tertiary-children-${item.id}`;
      const activeChild = getCollapsibleChildActivePath(path, item);
      const l3Label = `${pick(item.title, item.titleEn)}${t("nav.tertiarySuffix")}`.replace(/"/g, "&quot;");
      return `
        <li class="mb-1">
          <button type="button"
            data-tertiary-sidebar-toggle="${item.id}"
            class="flex w-full min-h-11 items-center gap-2 rounded-lg ${l2RowHorizontal} py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${
              parentSelected ? SBR_ACTIVE : SBR_MUTED_ROW
            }"
            aria-expanded="${expanded}"
            aria-controls="${childrenId}"
          >
            <span class="min-w-0 flex-1 truncate">${pick(item.title, item.titleEn)}</span>

            <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${expanded ? "" : "-rotate-90"}">${PCM_SHEET_GROUP_CHEVRON}</span>
          </button>
          <ul id="${childrenId}" class="${l3WrapClass} ${expanded ? "" : "hidden"}" role="list" aria-label="${l3Label}" ${expanded ? "" : 'aria-hidden="true"'}>
            ${children
              .map((c) => {
                if (c.sidebarChildren?.length) {
                  return renderItem({ ...c, id: c.id ?? encodeURIComponent(c.path), activePrefix: c.path });
                }
                const selected = c.path === activeChild;
                return `
            <li${c.id === "team-clock-live" ? ' data-future-version-diff' : ""}>
              <a href="#${c.path}"
                class="flex min-h-9 items-center rounded-md px-2 py-1.5 text-xs sm:text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${
                  selected ? SBR_ACTIVE_FM : SBR_MUTED_ROW
                }"
                ${selected ? 'aria-current="page"' : ""}
                tabindex="${expanded ? "0" : "-1"}"
              >${pick(c.title, c.titleEn)}</a>
            </li>`;
              })
              .join("")}
          </ul>
        </li>`;
    }

    const selected = item.path === activeSub;
    const futureDiff = isFutureVersionDiffSettingsNavChild(item.id);

    return `
        <li class="mb-0.5"${futureDiff ? " data-future-version-diff" : ""}>
          <a href="#${item.path}"
            class="flex min-h-9 items-center gap-1 rounded-md ${l2RowHorizontal} py-1.5 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${
              selected ? SBR_ACTIVE_FM : SBR_MUTED_ROW
            }"
            ${selected ? 'aria-current="page"' : ""}
          ><span class="min-w-0 flex-1 truncate">${pick(item.title, item.titleEn)}</span></a>
        </li>`;
  };

  const inner = `<ul class="${l2ListClass}" role="list">${items.map(renderItem).join("")}</ul>`;
  if (!bp2) return inner;
  const navAria = (opts?.sheetGroupedSubnavAriaLabel ?? "商品管理 · 二级导航").replace(/"/g, "&quot;");
  return `<nav class="min-w-0" aria-label="${navAria}">${inner}</nav>`;
}

function pcmSheetNavNoChildPath(_path: string, _item: ProductCenterSidebarSubItem): string {
  return "";
}

/** 与库存管理中心同交互：自右滑入叠在一级导航之上；商品管理下为原品牌商品侧栏全部目录作二级导航 */
function renderProductCenterMainSecondarySheet(hash: string, open: boolean): string {
  const pcmHubMod = NAV_MODULES.find((x) => x.id === "product-center-main")!;
  const pcmCh = pcmHubMod.children;
  const pcmLbl0 = pick(pcmCh[0]!.title, pcmCh[0]!.titleEn);
  const pcmLbl1 = pick(pcmCh[1]!.title, pcmCh[1]!.titleEn);
  const pcmLbl2 = pick(pcmCh[2]!.title, pcmCh[2]!.titleEn);
  const pcmDlgAria = escapeHtml(`${pick(pcmHubMod.title, pcmHubMod.titleEn)}${t("nav.secondarySuffix")}`);
  const pcmNavFunc = escapeHtml(tf("nav.sheetNavFunction", { name: pick(pcmHubMod.title, pcmHubMod.titleEn) }));
  const brandMenuSheetAria = `${pcmLbl1} · ${t("nav.subNavQualifier")}`;
  const storeMenuSheetAria = `${pcmLbl2} · ${t("nav.subNavQualifier")}`;
  const sheetClass = open
    ? "translate-x-0 pointer-events-auto opacity-100"
    : "translate-x-full pointer-events-none opacity-0";
  const chevronBack = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
  const bpMgmtExpanded = false;
  const brMenuExpanded = false;
  const storeMgmtExpanded = false;
  /** 与「品牌菜单」「门店管理」同：不设额外水平 padding（由外层 nav `px-2` 统一）；首块无上分隔线 */
  const pcmHubSectionFirst = "pt-0";
  const pcmHubSectionRest = `${SBR_DIVIDER_T} pt-3`;
  const pcmShowBrandProducts = isPresetL2Enabled("product-center-main", "pcm-brand-products");
  const pcmShowBrandMenu = isPresetL2Enabled("product-center-main", "pcm-brand-menu");
  const pcmShowStoreMenu = isPresetL2Enabled("product-center-main", "pcm-store-mgmt");
  const bpSubnav = filterSheetSubnavForHubSearch("product-center-main", BRAND_PRODUCTS_SUBNAV);
  const brandMenuSubnav = filterSheetSubnavForHubSearch("product-center-main", BRAND_MENU_SUBNAV);
  const storeMenuSubnav = filterSheetSubnavForHubSearch("product-center-main", STORE_MENU_SUBNAV);
  const pcmSettings = filterSheetSubnavForHubSearch(
    "product-center-main",
    PRODUCT_CENTER_MAIN_SHEET_SETTINGS_SUBNAV,
  );
  const pcmSearchActive = getHubSheetSearchKeepPaths("product-center-main") != null;
  const showBp = pcmShowBrandProducts && bpSubnav.length > 0;
  const showBrandMenu = pcmShowBrandMenu && brandMenuSubnav.length > 0;
  const showStoreMenu = pcmShowStoreMenu && storeMenuSubnav.length > 0;
  const showPcmSettings = pcmSettings.length > 0;
  let pcmSectionIdx = 0;
  const pcmSectionClass = (): string =>
    pcmSectionIdx++ === 0 ? pcmHubSectionFirst : pcmHubSectionRest;
  const hubBody =
    pcmSearchActive && !showBp && !showBrandMenu && !showStoreMenu && !showPcmSettings
      ? renderHubSheetNavEmpty()
      : `
        <div class="space-y-4">
          ${
            showBp
              ? `<section class="${pcmSectionClass()}">
            <button
              type="button"
              data-pcm-sheet-bp-mgmt-toggle
              class="mb-2 flex w-full min-h-10 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-semibold tracking-tight ${SBR_SHEET_GROUP_HEAD} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
              aria-expanded="${bpMgmtExpanded}"
              aria-controls="pcm-sheet-bp-mgmt-children"
            >
              <span class="min-w-0 flex-1 truncate">${pcmLbl0}</span>
              <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${bpMgmtExpanded ? "" : "-rotate-90"}">${PCM_SHEET_GROUP_CHEVRON}</span>
            </button>
            <div id="pcm-sheet-bp-mgmt-children" class="${bpMgmtExpanded ? "" : "hidden"}" ${bpMgmtExpanded ? "" : 'aria-hidden="true"'}>
              ${renderPcSheetDarkSubnav(hash, bpSubnav, getActiveBrandProductsSubPath, getBrandProductsSidebarChildActivePath, {
                brandProductSecondLevel: true,
              })}
            </div>
          </section>`
              : ""
          }
          ${
            showBrandMenu
              ? `<section class="${pcmSectionClass()}">
            <button
              type="button"
              data-pcm-sheet-brand-menu-toggle
              class="mb-2 flex w-full min-h-10 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-semibold tracking-tight ${SBR_SHEET_GROUP_HEAD} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
              aria-expanded="${brMenuExpanded}"
              aria-controls="pcm-sheet-brand-menu-children"
            >
              <span class="min-w-0 flex-1 truncate">${pcmLbl1}</span>
              <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${brMenuExpanded ? "" : "-rotate-90"}">${PCM_SHEET_GROUP_CHEVRON}</span>
            </button>
            <div id="pcm-sheet-brand-menu-children" class="${brMenuExpanded ? "" : "hidden"}" ${brMenuExpanded ? "" : 'aria-hidden="true"'}>
              ${renderPcSheetDarkSubnav(hash, brandMenuSubnav, getActiveBrandMenuSubPath, pcmSheetNavNoChildPath, {
                brandProductSecondLevel: true,
                sheetGroupedSubnavAriaLabel: brandMenuSheetAria,
              })}
            </div>
          </section>`
              : ""
          }
          ${
            showStoreMenu
              ? `<section class="${pcmSectionClass()}">
            <button
              type="button"
              data-pcm-sheet-store-menu-toggle
              class="mb-2 flex w-full min-h-10 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm font-semibold tracking-tight ${SBR_SHEET_GROUP_HEAD} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
              aria-expanded="${storeMgmtExpanded}"
              aria-controls="pcm-sheet-store-menu-children"
            >
              <span class="min-w-0 flex-1 truncate">${pcmLbl2}</span>
              <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${storeMgmtExpanded ? "" : "-rotate-90"}">${PCM_SHEET_GROUP_CHEVRON}</span>
            </button>
            <div id="pcm-sheet-store-menu-children" class="${storeMgmtExpanded ? "" : "hidden"}" ${storeMgmtExpanded ? "" : 'aria-hidden="true"'}>
              ${renderPcSheetDarkSubnav(hash, storeMenuSubnav, getActiveStoreMenuSubPath, getStoreMenuSidebarChildActivePath, {
                brandProductSecondLevel: true,
                sheetGroupedSubnavAriaLabel: storeMenuSheetAria,
              })}
            </div>
          </section>`
              : ""
          }
          ${
            showPcmSettings
              ? `<section class="${pcmSectionClass()}">
            ${renderPcSheetDarkSubnav(hash, pcmSettings, getActiveProductCenterMainSettingsSubPath, pcmSheetNavNoChildPath, {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: `${pick(pcmHubMod.title, pcmHubMod.titleEn)} · ${t("nav.subNavQualifier")}`,
            })}
          </section>`
              : ""
          }
        </div>`;
  return `
    <div
      id="product-center-main-secondary-sheet"
      class="absolute inset-0 z-[31] flex flex-col ${SBR_DIVIDER_L} bg-sidebar ${SBR_SHEET_SHADOW} ${sheetClass}"
      ${open ? "" : "inert"}
      aria-hidden="${open ? "false" : "true"}"
      role="dialog"
      aria-label="${pcmDlgAria}"
      data-hub-sheet-root="product-center-main"
    >
      <div class="flex h-14 shrink-0 items-center gap-1 ${SBR_DIVIDER_B} px-2">
        <button
          type="button"
          data-product-center-main-secondary-close
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${SBR_ICON_BTN} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          aria-label="${escapeHtml(t("nav.backToPrimaryNav"))}"
        >
          ${chevronBack}
        </button>
        <span class="min-w-0 truncate text-sm font-semibold ${SBR_TITLE}">${pick(pcmHubMod.title, pcmHubMod.titleEn)}</span>
        ${renderNavigationRootButton()}
      </div>
      ${renderHubSheetSearchBox("product-center-main")}
      <nav class="sidebar-primary-nav-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="${pcmNavFunc}">
        ${hubBody}
      </nav>
    </div>`;
}

/** 与促销中心同交互：侧滑层内平铺「营销活动 / 手动营销 / 屏保 / 广告 / 海报 Pro」 */
function renderMarketingSecondarySheet(hash: string, open: boolean): string {
  const mktMod = NAV_MODULES.find((x) => x.id === "marketing")!;
  const { dialog: mktDlg, navFunc: mktNavFunc } = sheetModuleAriaFromNav(mktMod);
  const mktSheetAria = `${pick(mktMod.title, mktMod.titleEn)} · ${t("nav.subNavQualifier")}`;
  const sheetClass = open
    ? "translate-x-0 pointer-events-auto opacity-100"
    : "translate-x-full pointer-events-none opacity-0";
  const chevronBack = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
  const mktSubnav = filterSheetSubnavForHubSearch(
    "marketing",
    filterSheetSubnavByPlatformPreset("marketing", MARKETING_SHEET_SUBNAV),
  );
  const mktSearchActive = getHubSheetSearchKeepPaths("marketing") != null;
  const hubBody =
    mktSearchActive && mktSubnav.length === 0
      ? renderHubSheetNavEmpty()
      : `
        <div class="space-y-4">
          <section class="pt-0">
            ${renderPcSheetDarkSubnav(hash, mktSubnav, getActiveMarketingSheetSubPath,
              (p, item) => item.sidebarChildren?.find((child) => p === child.path || p.startsWith(`${child.path}/`))?.path ?? "", {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: mktSheetAria,
            })}
          </section>
        </div>`;
  return `
    <div
      id="marketing-secondary-sheet"
      class="absolute inset-0 z-[31] flex flex-col ${SBR_DIVIDER_L} bg-sidebar ${SBR_SHEET_SHADOW} ${sheetClass}"
      ${open ? "" : "inert"}
      aria-hidden="${open ? "false" : "true"}"
      role="dialog"
      aria-label="${mktDlg}"
      data-hub-sheet-root="marketing"
    >
      <div class="flex h-14 shrink-0 items-center gap-1 ${SBR_DIVIDER_B} px-2">
        <button
          type="button"
          data-marketing-secondary-close
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${SBR_ICON_BTN} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          aria-label="${escapeHtml(t("nav.backToPrimaryNav"))}"
        >
          ${chevronBack}
        </button>
        <span class="min-w-0 truncate text-sm font-semibold ${SBR_TITLE}">${pick(mktMod.title, mktMod.titleEn)}</span>
        ${renderNavigationRootButton()}
      </div>
      ${renderHubSheetSearchBox("marketing")}
      <nav class="sidebar-primary-nav-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="${mktNavFunc}">
        ${hubBody}
      </nav>
    </div>`;
}

/** 与营销中心同交互；滑层内「本地促销」「云促销」「抽奖活动」 */
function renderPromotionsSecondarySheet(hash: string, open: boolean): string {
  const prMod = NAV_MODULES.find((x) => x.id === "promotions")!;
  const { dialog: prDlg, navFunc: prNavFunc } = sheetModuleAriaFromNav(prMod);
  const promoSheetAria = `${pick(prMod.title, prMod.titleEn)} · ${t("nav.subNavQualifier")}`;
  const sheetClass = open
    ? "translate-x-0 pointer-events-auto opacity-100"
    : "translate-x-full pointer-events-none opacity-0";
  const chevronBack = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
  const promoMain = filterSheetSubnavForHubSearch(
    "promotions",
    filterSheetSubnavByPlatformPreset("promotions", PROMOTIONS_MGMT_SUBNAV),
  );
  const promoSettings = filterSheetSubnavForHubSearch("promotions", PROMOTIONS_SHEET_SETTINGS_SUBNAV);
  const promoSearchActive = getHubSheetSearchKeepPaths("promotions") != null;
  const hubBody =
    promoSearchActive && promoMain.length === 0 && promoSettings.length === 0
      ? renderHubSheetNavEmpty()
      : `
        <div class="space-y-4">
          <section class="pt-0">
            ${renderPcSheetDarkSubnav(hash, promoMain, getActivePromotionsMgmtSubPath, pcmSheetNavNoChildPath, {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: promoSheetAria,
            })}
          </section>
          ${
            promoSettings.length > 0
              ? `<section class="${SBR_DIVIDER_T} pt-3">
            ${renderPcSheetDarkSubnav(hash, promoSettings, getActivePromotionsSettingsSubPath, pcmSheetNavNoChildPath, {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: `${pick(prMod.title, prMod.titleEn)} · ${t("nav.subNavQualifier")}`,
            })}
          </section>`
              : ""
          }
        </div>`;
  return `
    <div
      id="promotions-secondary-sheet"
      class="absolute inset-0 z-[31] flex flex-col ${SBR_DIVIDER_L} bg-sidebar ${SBR_SHEET_SHADOW} ${sheetClass}"
      ${open ? "" : "inert"}
      aria-hidden="${open ? "false" : "true"}"
      role="dialog"
      aria-label="${prDlg}"
      data-hub-sheet-root="promotions"
    >
      <div class="flex h-14 shrink-0 items-center gap-1 ${SBR_DIVIDER_B} px-2">
        <button
          type="button"
          data-promotions-secondary-close
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${SBR_ICON_BTN} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          aria-label="${escapeHtml(t("nav.backToPrimaryNav"))}"
        >
          ${chevronBack}
        </button>
        <span class="min-w-0 truncate text-sm font-semibold ${SBR_TITLE}">${pick(prMod.title, prMod.titleEn)}</span>
        ${renderNavigationRootButton()}
      </div>
      ${renderHubSheetSearchBox("promotions")}
      <nav class="sidebar-primary-nav-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="${prNavFunc}">
        ${hubBody}
      </nav>
    </div>`;
}

/** 与营销中心同交互；「卡券管理」可展开三级，另「积分配置」 */
function renderMembersSecondarySheet(hash: string, open: boolean): string {
  const memMod = NAV_MODULES.find((x) => x.id === "members")!;
  const { dialog: memDlg, navFunc: memNavFunc } = sheetModuleAriaFromNav(memMod);
  const memGroupedAria = `${pick(memMod.title, memMod.titleEn)}${t("nav.secondarySuffix")}`;
  const sheetClass = open
    ? "translate-x-0 pointer-events-auto opacity-100"
    : "translate-x-full pointer-events-none opacity-0";
  const chevronBack = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
  const memMain = filterSheetSubnavForHubSearch(
    "members",
    filterSheetSubnavByPlatformPreset("members", MEMBERS_SHEET_SUBNAV),
  );
  const memSettings = filterSheetSubnavForHubSearch(
    "members",
    filterSheetSubnavByPlatformPreset("members", MEMBERS_SHEET_SETTINGS_SUBNAV),
  );
  const memSearchActive = getHubSheetSearchKeepPaths("members") != null;
  const hubBody =
    memSearchActive && memMain.length === 0 && memSettings.length === 0
      ? renderHubSheetNavEmpty()
      : `
        <div class="space-y-4">
          ${
            memMain.length > 0
              ? `<section class="pt-0">
            ${renderPcSheetDarkSubnav(hash, memMain, getActiveMembersSheetSubPath, getMembersSheetSidebarChildActivePath, {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: memGroupedAria,
            })}
          </section>`
              : ""
          }
          ${
            memSettings.length > 0
              ? `<section class="${memMain.length > 0 ? SBR_DIVIDER_T + " pt-3" : "pt-0"}">
            ${renderPcSheetDarkSubnav(hash, memSettings, getActiveMembersSettingsSubPath, pcmSheetNavNoChildPath, {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: `${pick(memMod.title, memMod.titleEn)} · ${t("nav.subNavQualifier")}`,
            })}
          </section>`
              : ""
          }
        </div>`;
  return `
    <div
      id="members-secondary-sheet"
      class="absolute inset-0 z-[31] flex flex-col ${SBR_DIVIDER_L} bg-sidebar ${SBR_SHEET_SHADOW} ${sheetClass}"
      ${open ? "" : "inert"}
      aria-hidden="${open ? "false" : "true"}"
      role="dialog"
      aria-label="${memDlg}"
      data-hub-sheet-root="members"
    >
      <div class="flex h-14 shrink-0 items-center gap-1 ${SBR_DIVIDER_B} px-2">
        <button
          type="button"
          data-members-secondary-close
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${SBR_ICON_BTN} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          aria-label="${escapeHtml(t("nav.backToPrimaryNav"))}"
        >
          ${chevronBack}
        </button>
        <span class="min-w-0 truncate text-sm font-semibold ${SBR_TITLE}">${pick(memMod.title, memMod.titleEn)}</span>
        ${renderNavigationRootButton()}
      </div>
      ${renderHubSheetSearchBox("members")}
      <nav class="sidebar-primary-nav-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="${memNavFunc}">
        ${hubBody}
      </nav>
    </div>`;
}

/** 与营销中心同交互；滑层内 Cards、Settings */
function renderGiftCardsSecondarySheet(hash: string, open: boolean): string {
  const giftMod = NAV_MODULES.find((x) => x.id === "gift-cards")!;
  const { dialog: gcDlg, navFunc: gcNavFunc } = sheetModuleAriaFromNav(giftMod);
  const gcGroupedAria = `${pick(giftMod.title, giftMod.titleEn)} · ${t("nav.subNavQualifier")}`;
  const sheetClass = open
    ? "translate-x-0 pointer-events-auto opacity-100"
    : "translate-x-full pointer-events-none opacity-0";
  const chevronBack = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
  const gcMain = filterSheetSubnavForHubSearch(
    "gift-cards",
    filterSheetSubnavByPlatformPreset("gift-cards", GIFT_CARDS_SHEET_MAIN_SUBNAV),
  );
  const gcSettings = filterSheetSubnavForHubSearch(
    "gift-cards",
    filterSheetSubnavByPlatformPreset("gift-cards", GIFT_CARDS_SHEET_SETTINGS_SUBNAV),
  );
  const gcSearchActive = getHubSheetSearchKeepPaths("gift-cards") != null;
  const hubBody =
    gcSearchActive && gcMain.length === 0 && gcSettings.length === 0
      ? renderHubSheetNavEmpty()
      : `
        <div class="space-y-4">
          ${
            gcMain.length > 0
              ? `<section class="pt-0">
            ${renderPcSheetDarkSubnav(hash, gcMain, getActiveGiftCardsSheetSubPath, pcmSheetNavNoChildPath, {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: gcGroupedAria,
            })}
          </section>`
              : ""
          }
          ${
            gcSettings.length > 0
              ? `<section class="${gcMain.length > 0 ? SBR_DIVIDER_T + " pt-3" : "pt-0"}">
            ${renderPcSheetDarkSubnav(hash, gcSettings, getActiveGiftCardsSheetSubPath, pcmSheetNavNoChildPath, {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: `${pick(giftMod.title, giftMod.titleEn)} · ${t("nav.subNavQualifier")}`,
            })}
          </section>`
              : ""
          }
        </div>`;
  return `
    <div
      id="gift-cards-secondary-sheet"
      class="absolute inset-0 z-[31] flex flex-col ${SBR_DIVIDER_L} bg-sidebar ${SBR_SHEET_SHADOW} ${sheetClass}"
      ${open ? "" : "inert"}
      aria-hidden="${open ? "false" : "true"}"
      role="dialog"
      aria-label="${gcDlg}"
      data-hub-sheet-root="gift-cards"
    >
      <div class="flex h-14 shrink-0 items-center gap-1 ${SBR_DIVIDER_B} px-2">
        <button
          type="button"
          data-gift-cards-secondary-close
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${SBR_ICON_BTN} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          aria-label="${escapeHtml(t("nav.backToPrimaryNav"))}"
        >
          ${chevronBack}
        </button>
        <span class="min-w-0 truncate text-sm font-semibold ${SBR_TITLE}">${pick(giftMod.title, giftMod.titleEn)}</span>
        ${renderNavigationRootButton()}
      </div>
      ${renderHubSheetSearchBox("gift-cards")}
      <nav class="sidebar-primary-nav-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="${gcNavFunc}">
        ${hubBody}
      </nav>
    </div>`;
}

/** 与营销中心同交互；营业汇总、分组（销售汇总 / 商品报表 / 员工报表 / 走势详情）、月度经营分析 */
function renderReportsSecondarySheet(hash: string, open: boolean): string {
  const rptMod = NAV_MODULES.find((x) => x.id === "reports-finance")!;
  const { dialog: rptDlg, navFunc: rptNavFunc } = sheetModuleAriaFromNav(rptMod);
  const rptGroupedAria = `${pick(rptMod.title, rptMod.titleEn)}${t("nav.secondarySuffix")}`;
  const sheetClass = open
    ? "translate-x-0 pointer-events-auto opacity-100"
    : "translate-x-full pointer-events-none opacity-0";
  const chevronBack = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
  const rptSubnav = filterSheetSubnavForHubSearch(
    "reports-finance",
    filterSheetSubnavByPlatformPreset("reports-finance", REPORTS_SHEET_SUBNAV),
  );
  const rptSearchActive = getHubSheetSearchKeepPaths("reports-finance") != null;
  const hubBody =
    rptSearchActive && rptSubnav.length === 0
      ? renderHubSheetNavEmpty()
      : `
        <div class="space-y-4">
          <section class="pt-0">
            ${renderPcSheetDarkSubnav(hash, rptSubnav, getActiveReportsSheetSubPath, getReportsSheetSidebarChildActivePath, {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: rptGroupedAria,
            })}
          </section>
        </div>`;
  return `
    <div
      id="reports-secondary-sheet"
      class="absolute inset-0 z-[31] flex flex-col ${SBR_DIVIDER_L} bg-sidebar ${SBR_SHEET_SHADOW} ${sheetClass}"
      ${open ? "" : "inert"}
      aria-hidden="${open ? "false" : "true"}"
      role="dialog"
      aria-label="${rptDlg}"
      data-hub-sheet-root="reports-finance"
    >
      <div class="flex h-14 shrink-0 items-center gap-1 ${SBR_DIVIDER_B} px-2">
        <button
          type="button"
          data-reports-secondary-close
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${SBR_ICON_BTN} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          aria-label="${escapeHtml(t("nav.backToPrimaryNav"))}"
        >
          ${chevronBack}
        </button>
        <span class="min-w-0 truncate text-sm font-semibold ${SBR_TITLE}">${pick(rptMod.title, rptMod.titleEn)}</span>
        ${renderNavigationRootButton()}
      </div>
      ${renderHubSheetSearchBox("reports-finance")}
      <nav class="sidebar-primary-nav-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="${rptNavFunc}">
        ${hubBody}
      </nav>
    </div>`;
}

/** 与营销中心同交互；滑层内「打印装修」 */
function renderPrintSecondarySheet(hash: string, open: boolean): string {
  const printMod = NAV_MODULES.find((x) => x.id === "print-templates")!;
  const { dialog: ptDlg, navFunc: ptNavFunc } = sheetModuleAriaFromNav(printMod);
  const ptOnly = PRINT_SHEET_SUBNAV[0]!;
  const ptSheetAria = pick(ptOnly.title, ptOnly.titleEn);
  const sheetClass = open
    ? "translate-x-0 pointer-events-auto opacity-100"
    : "translate-x-full pointer-events-none opacity-0";
  const chevronBack = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
  const ptSubnav = filterSheetSubnavForHubSearch(
    "print-templates",
    filterSheetSubnavByPlatformPreset("print-templates", PRINT_SHEET_SUBNAV),
  );
  const ptSearchActive = getHubSheetSearchKeepPaths("print-templates") != null;
  const hubBody =
    ptSearchActive && ptSubnav.length === 0
      ? renderHubSheetNavEmpty()
      : `
        <div class="space-y-4">
          <section class="pt-0">
            ${renderPcSheetDarkSubnav(hash, ptSubnav, getActivePrintSheetSubPath, pcmSheetNavNoChildPath, {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: ptSheetAria,
            })}
          </section>
        </div>`;
  return `
    <div
      id="print-secondary-sheet"
      class="absolute inset-0 z-[31] flex flex-col ${SBR_DIVIDER_L} bg-sidebar ${SBR_SHEET_SHADOW} ${sheetClass}"
      ${open ? "" : "inert"}
      aria-hidden="${open ? "false" : "true"}"
      role="dialog"
      aria-label="${ptDlg}"
      data-hub-sheet-root="print-templates"
    >
      <div class="flex h-14 shrink-0 items-center gap-1 ${SBR_DIVIDER_B} px-2">
        <button
          type="button"
          data-print-secondary-close
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${SBR_ICON_BTN} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          aria-label="${escapeHtml(t("nav.backToPrimaryNav"))}"
        >
          ${chevronBack}
        </button>
        <span class="min-w-0 truncate text-sm font-semibold ${SBR_TITLE}">${pick(printMod.title, printMod.titleEn)}</span>
        ${renderNavigationRootButton()}
      </div>
      ${renderHubSheetSearchBox("print-templates")}
      <nav class="sidebar-primary-nav-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="${ptNavFunc}">
        ${hubBody}
      </nav>
    </div>`;
}

/** 与营销中心同交互；滑层内 Waitlist / RSV / History 等 */
function renderReservationsSecondarySheet(hash: string, open: boolean): string {
  const resMod = NAV_MODULES.find((x) => x.id === "reservations")!;
  const { dialog: resDlg, navFunc: resNavFunc } = sheetModuleAriaFromNav(resMod);
  const resGroupedAria = `${pick(resMod.title, resMod.titleEn)} · ${t("nav.subNavQualifier")}`;
  const sheetClass = open
    ? "translate-x-0 pointer-events-auto opacity-100"
    : "translate-x-full pointer-events-none opacity-0";
  const chevronBack = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
  const resSubnav = filterSheetSubnavForHubSearch(
    "reservations",
    filterSheetSubnavByPlatformPreset("reservations", RESERVATIONS_SHEET_SUBNAV),
  );
  const resSearchActive = getHubSheetSearchKeepPaths("reservations") != null;
  const hubBody =
    resSearchActive && resSubnav.length === 0
      ? renderHubSheetNavEmpty()
      : `
        <div class="space-y-4">
          <section class="pt-0">
            ${renderPcSheetDarkSubnav(hash, resSubnav, getActiveReservationsSheetSubPath, pcmSheetNavNoChildPath, {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: resGroupedAria,
            })}
          </section>
        </div>`;
  return `
    <div
      id="reservations-secondary-sheet"
      class="absolute inset-0 z-[31] flex flex-col ${SBR_DIVIDER_L} bg-sidebar ${SBR_SHEET_SHADOW} ${sheetClass}"
      ${open ? "" : "inert"}
      aria-hidden="${open ? "false" : "true"}"
      role="dialog"
      aria-label="${resDlg}"
      data-hub-sheet-root="reservations"
    >
      <div class="flex h-14 shrink-0 items-center gap-1 ${SBR_DIVIDER_B} px-2">
        <button
          type="button"
          data-reservations-secondary-close
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${SBR_ICON_BTN} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          aria-label="${escapeHtml(t("nav.backToPrimaryNav"))}"
        >
          ${chevronBack}
        </button>
        <span class="min-w-0 truncate text-sm font-semibold ${SBR_TITLE}">${pick(resMod.title, resMod.titleEn)}</span>
        ${renderNavigationRootButton()}
      </div>
      ${renderHubSheetSearchBox("reservations")}
      <nav class="sidebar-primary-nav-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="${resNavFunc}">
        ${hubBody}
      </nav>
    </div>`;
}

/** 与营销中心同交互；财务中心：业务 + 设置分区，含可展开「收银记录与审计」 */
function renderFinanceSecondarySheet(hash: string, open: boolean): string {
  const finMod = NAV_MODULES.find((x) => x.id === "finance-center")!;
  const { dialog: finDlg, navFunc: finNavFunc } = sheetModuleAriaFromNav(finMod);
  const finGroupedAria = `${pick(finMod.title, finMod.titleEn)} · ${t("nav.subNavQualifier")}`;
  const sheetClass = open
    ? "translate-x-0 pointer-events-auto opacity-100"
    : "translate-x-full pointer-events-none opacity-0";
  const chevronBack = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
  const finMain = filterSheetSubnavForHubSearch(
    "finance-center",
    filterSheetSubnavByPlatformPreset("finance-center", FINANCE_SHEET_SUBNAV),
  );
  const finSettings = filterSheetSubnavForHubSearch("finance-center", FINANCE_SHEET_SETTINGS_SUBNAV);
  const finSearchActive = getHubSheetSearchKeepPaths("finance-center") != null;
  const hubBody =
    finSearchActive && finMain.length === 0 && finSettings.length === 0
      ? renderHubSheetNavEmpty()
      : `
        <div class="space-y-4">
          ${
            finMain.length > 0
              ? `<section class="pt-0">
            ${renderPcSheetDarkSubnav(hash, finMain, getActiveFinanceSheetSubPath, (p, item) =>
              item.sidebarChildren?.find((child) => p === child.path || p.startsWith(`${child.path}/`))?.path ?? "", {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: finGroupedAria,
            })}
          </section>`
              : ""
          }
          ${
            finSettings.length > 0
              ? `<section class="${finMain.length > 0 ? SBR_DIVIDER_T + " pt-3" : "pt-0"}">
            ${renderPcSheetDarkSubnav(hash, finSettings, getActiveFinanceSettingsSubPath, pcmSheetNavNoChildPath, {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: `${pick(finMod.title, finMod.titleEn)} · ${t("nav.subNavQualifier")}`,
            })}
          </section>`
              : ""
          }
        </div>`;
  return `
    <div
      id="finance-center-secondary-sheet"
      class="absolute inset-0 z-[31] flex flex-col ${SBR_DIVIDER_L} bg-sidebar ${SBR_SHEET_SHADOW} ${sheetClass}"
      ${open ? "" : "inert"}
      aria-hidden="${open ? "false" : "true"}"
      role="dialog"
      aria-label="${finDlg}"
      data-hub-sheet-root="finance-center"
    >
      <div class="flex h-14 shrink-0 items-center gap-1 ${SBR_DIVIDER_B} px-2">
        <button
          type="button"
          data-nav-module-sheet-secondary-close="finance-center"
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${SBR_ICON_BTN} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          aria-label="${escapeHtml(t("nav.backToPrimaryNav"))}"
        >
          ${chevronBack}
        </button>
        <span class="min-w-0 truncate text-sm font-semibold ${SBR_TITLE}">${escapeHtml(pick(finMod.title, finMod.titleEn))}</span>
        ${renderNavigationRootButton()}
      </div>
      ${renderHubSheetSearchBox("finance-center")}
      <nav class="sidebar-primary-nav-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="${finNavFunc}">
        ${hubBody}
      </nav>
    </div>`;
}

/** 品牌 / 门店 / 团队 / 订单 / 支付 / 评价 / 财务 / 硬件 / 权限 / 素材：与营销中心同交互的二级滑层 */
function renderNavModuleSecondarySheet(
  m: NavModule,
  hash: string,
  open: boolean,
): string {
  const { dialog: nmDlg, navFunc: nmNavFunc } = sheetModuleAriaFromNav(m);
  const nmGroupedAria = `${pick(m.title, m.titleEn)} · ${t("nav.subNavQualifier")}`;
  const sheetClass = open
    ? "translate-x-0 pointer-events-auto opacity-100"
    : "translate-x-full pointer-events-none opacity-0";
  const chevronBack = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
  let subnav = getFilteredNavModuleSheetSubnav(m);
  const searchQ = isHubSheetSearchEnabled(m.id) ? getHubSheetSearchQuery(m.id) : "";
  const searchActive = shouldEnterHubSearch(searchQ);
  if (searchActive) {
    subnav = filterSheetSubnavForHubSearch(m.id, subnav);
  }
  const hubBody =
    searchActive && subnav.length === 0
      ? renderHubSheetNavEmpty()
      : `
        <div class="space-y-4">
          <section class="pt-0">
            ${renderPcSheetDarkSubnav(hash, subnav, (p) => getActiveNavModuleSheetSubPath(p, m), (p, item) =>
              item.sidebarChildren && [...item.sidebarChildren].sort((a,b) => b.path.length-a.path.length).find((child) => p === child.path || p.startsWith(`${child.path}/`))?.path || "", {
              brandProductSecondLevel: true,
              sheetGroupedSubnavAriaLabel: nmGroupedAria,
            })}
          </section>
        </div>`;
  const sheetId = `${m.id}-secondary-sheet`;
  return `
    <div
      id="${sheetId}"
      class="absolute inset-0 z-[31] flex flex-col ${SBR_DIVIDER_L} bg-sidebar ${SBR_SHEET_SHADOW} ${sheetClass}"
      ${open ? "" : "inert"}
      aria-hidden="${open ? "false" : "true"}"
      role="dialog"
      aria-label="${nmDlg}"
      data-hub-sheet-root="${m.id}"
    >
      <div class="flex h-14 shrink-0 items-center gap-1 ${SBR_DIVIDER_B} px-2">
        <button
          type="button"
          data-nav-module-sheet-secondary-close="${m.id}"
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${SBR_ICON_BTN} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          aria-label="${escapeHtml(t("nav.backToPrimaryNav"))}"
        >
          ${chevronBack}
        </button>
        <span class="min-w-0 truncate text-sm font-semibold ${SBR_TITLE}">${escapeHtml(pick(m.title, m.titleEn))}</span>
        ${renderNavigationRootButton()}
      </div>
      ${renderHubSheetSearchBox(m.id)}
      <nav class="sidebar-primary-nav-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="${nmNavFunc}">
        ${hubBody}
      </nav>
    </div>`;
}

/** 当前打开且处于搜索态的 Hub（主区结果面板） */
function getActiveHubSheetSearchContext(): { hubId: string; q: string } | null {
  const openDedicated: Array<[string, boolean]> = [
    ["marketing", readMarketingSecondarySheetOpen()],
    ["promotions", readPromotionsSecondarySheetOpen()],
    ["members", readMembersSecondarySheetOpen()],
    ["gift-cards", readGiftCardsSecondarySheetOpen()],
    ["reports-finance", readReportsSecondarySheetOpen()],
    ["print-templates", readPrintSecondarySheetOpen()],
    ["reservations", readReservationsSecondarySheetOpen()],
    ["product-center-main", readProductCenterMainSecondarySheetOpen()],
    ["inventory-ordering", readInventorySecondarySheetOpen()],
    ["finance-center", readNavModuleSheetOpen("finance-center")],
  ];
  for (const [hubId, open] of openDedicated) {
    if (!open || !isHubSheetSearchEnabled(hubId)) continue;
    const q = getHubSheetSearchQuery(hubId);
    if (!shouldEnterHubSearch(q)) continue;
    return { hubId, q };
  }
  for (const m of NAV_MODULES) {
    if (m.subNavPlacement !== "sheet") continue;
    if (m.id === "finance-center") continue; // 已在专用壳处理
    if (!isHubSheetSearchEnabled(m.id)) continue;
    if (!readNavModuleSheetOpen(m.id)) continue;
    const q = getHubSheetSearchQuery(m.id);
    if (!shouldEnterHubSearch(q)) continue;
    return { hubId: m.id, q };
  }
  return null;
}

function applyHubSearchFocusHighlight(): void {
  const target = consumeHubSearchFocusTarget();
  if (!target?.seq) return;
  const seq = target.seq;
  const tryFocus = (): void => {
    const el = document.querySelector<HTMLElement>(`[data-module-setting-row-seq="${seq}"]`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.add("ring-2", "ring-primary", "ring-offset-2", "ring-offset-background");
    window.setTimeout(() => {
      el.classList.remove("ring-2", "ring-primary", "ring-offset-2", "ring-offset-background");
    }, 1600);
  };
  requestAnimationFrame(() => {
    tryFocus();
    requestAnimationFrame(tryFocus);
    window.setTimeout(tryFocus, 120);
  });
}

function navigateFromHubSearchHit(hubId: string, path: string, seqRaw: string): void {
  clearHubSheetSearch(hubId);
  const seq = seqRaw ? Number(seqRaw) : NaN;
  if (Number.isFinite(seq) && seq > 0) {
    setHubSearchFocusTarget({ path, seq });
  }
  replaceHashPath(path);
  mount();
}

/** 侧栏内自右向左滑入、叠在一级导航之上的库存二级导航层 */
function renderInventorySecondarySheet(hash: string, open: boolean): string {
  const invMod = NAV_MODULES.find((x) => x.id === "inventory-ordering")!;
  const invDlg = escapeHtml(t("inventory.sheetTitle"));
  const invNavFunc = escapeHtml(t("inventory.sheetNav"));
  let items = getInventorySecondaryNavItems();
  const invKeep = getHubSheetSearchKeepPaths("inventory-ordering");
  const invSearchActive = invKeep != null;
  if (invKeep) {
    items = items.filter((item) => invKeep.has(item.path));
  }
  const sheetClass = open
    ? "translate-x-0 pointer-events-auto opacity-100"
    : "translate-x-full pointer-events-none opacity-0";
  const chevronBack = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>`;
  const subnav = navModuleChildrenAsSheetSubnav({ ...invMod, children: items });
  const hubBody =
    invSearchActive && items.length === 0
      ? renderHubSheetNavEmpty()
      : renderPcSheetDarkSubnav(hash, subnav,
          (p) => getActiveNavModuleSheetSubPath(p, invMod),
          (p, item) => item.sidebarChildren?.find((child) => p === child.path || p.startsWith(`${child.path}/`))?.path ?? "",
          { brandProductSecondLevel: true, sheetGroupedSubnavAriaLabel: "库存管理中心 · 子导航" });
  return `
    <div
      id="inventory-secondary-sheet"
      class="absolute inset-0 z-30 flex flex-col ${SBR_DIVIDER_L} bg-sidebar ${SBR_SHEET_SHADOW} ${sheetClass}"
      ${open ? "" : "inert"}
      aria-hidden="${open ? "false" : "true"}"
      role="dialog"
      aria-label="${invDlg}"
      data-hub-sheet-root="inventory-ordering"
    >
      <div class="flex h-14 shrink-0 items-center gap-1 ${SBR_DIVIDER_B} px-2">
        <button
          type="button"
          data-inventory-secondary-close
          class="inline-flex size-10 shrink-0 items-center justify-center rounded-lg ${SBR_ICON_BTN} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar"
          aria-label="${escapeHtml(t("nav.backToPrimaryNav"))}"
        >
          ${chevronBack}
        </button>
        <span class="min-w-0 truncate text-sm font-semibold ${SBR_TITLE}">${pick(invMod.title, invMod.titleEn)}</span>
        ${renderNavigationRootButton()}
      </div>
      ${renderHubSheetSearchBox("inventory-ordering")}
      <nav class="sidebar-primary-nav-scroll min-h-0 flex-1 overflow-y-auto px-2 py-3" aria-label="${invNavFunc}">
        ${hubBody}
      </nav>
    </div>`;
}

function findTitle(path: string): { title: string; module?: string } {
  if (path === FOH_ORDER_AUDIT_PATH) return { title: "操作记录", module: "前厅管理中心" };
  if (isMerchantServiceCenterPath(path)) return { title: '服务与订阅' };
  if (isTeamPayrollReportPath(path)) {
    const payroll = NAV_MODULES.find(m => m.id === 'team')?.children.find(c => c.id === 'team-tax-payroll');
    const leaf = payroll?.children && [...payroll.children].sort((a,b) => b.path.length-a.path.length).find(c => path === c.path || path.startsWith(`${c.path}/`));
    if (leaf) return { title: pick(leaf.title,leaf.titleEn), module: pick(payroll!.title,payroll!.titleEn) };
  }
  if (isNavHomePath(path)) {
    return { title: t("shell.navHomeTitle"), module: t("shell.appName") };
  }
  if (path === "/permissions/overview") {
    return { title: "角色与功能权限", module: "权限管理中心" };
  }
  if (path === "/permissions/roles") {
    return { title: "角色与功能权限", module: "权限管理中心" };
  }
  if (path === "/permissions/staff") {
    return { title: "员工与账号", module: "权限管理中心" };
  }
  if (path === "/permissions/staff-accounts") {
    return { title: "员工与账号", module: "权限管理中心" };
  }
  if (path.startsWith("/permissions/staff/")) {
    return { title: "员工管理", module: "权限管理中心" };
  }
  if (path === "/permissions/change-log") {
    return { title: "变更记录", module: "权限管理中心" };
  }
  if (path === "/permissions/roles/new") {
    return { title: "新建角色", module: "权限管理中心" };
  }
  if (path.startsWith("/permissions/roles/edit/")) {
    const id = decodeURIComponent(path.replace("/permissions/roles/edit/", ""));
    const name = id ? `编辑角色 · ${id}` : "编辑角色";
    return { title: name, module: "权限管理中心" };
  }
  if (path.startsWith("/permissions/roles/view/")) {
    return { title: "查看角色权限", module: "权限管理中心" };
  }
  if (path.startsWith("/gift-cards")) {
    const giftMod = NAV_MODULES.find((x) => x.id === "gift-cards")!;
    const sortedGc = [...GIFT_CARDS_SHEET_SUBNAV].sort((a, b) => b.path.length - a.path.length);
    let gcMatch: ProductCenterSidebarSubItem | undefined;
    for (const c of sortedGc) {
      if (path === c.path || path.startsWith(`${c.path}/`)) {
        gcMatch = c;
        break;
      }
    }
    return {
      title: gcMatch ? pick(gcMatch.title, gcMatch.titleEn) : pick(giftMod.title, giftMod.titleEn),
      module: t("findTitle.moduleGiftCards"),
    };
  }
  if (path.startsWith("/members")) {
    const memMod = NAV_MODULES.find((x) => x.id === "members")!;
    const memberNode = flattenMemberNavigation().sort((a, b) => b.path.length - a.path.length)
      .find(item => path === item.path || path.startsWith(`${item.path}/`));
    if (memberNode) return { title: pick(memberNode.title, memberNode.titleEn), module: t("findTitle.moduleMembers") };
    return { title: pick(memMod.title, memMod.titleEn), module: t("findTitle.moduleMembers") };
  }
  const mktNav = findMarketingNavTitle(path);
  if (mktNav) {
    const sortedMkt = [...MARKETING_SHEET_SUBNAV].sort((a, b) => b.path.length - a.path.length);
    let mktMatch: ProductCenterSidebarSubItem | undefined;
    for (const c of sortedMkt) {
      if (path === c.path || path.startsWith(`${c.path}/`)) {
        mktMatch = c;
        break;
      }
    }
    const mktMod = NAV_MODULES.find((x) => x.id === "marketing")!;
    return {
      title: pick(mktNav.title, mktNav.titleEn),
      module: mktNav.module,
    };
  }
  if (isReportsCenterHubPath(path)) {
    for (const item of REPORTS_SHEET_SUBNAV) {
      if (item.sidebarChildren?.length) {
        const sortedR = [...item.sidebarChildren].sort((a, b) => b.path.length - a.path.length);
        for (const c of sortedR) {
          if (path === c.path || path.startsWith(`${c.path}/`)) {
            return {
              title: pick(c.title, c.titleEn),
              module: tf("findTitle.moduleReportsPrefix", { name: pick(item.title, item.titleEn) }),
            };
          }
        }
      }
      if (path === item.path || path.startsWith(`${item.path}/`)) {
        return { title: pick(item.title, item.titleEn), module: t("findTitle.moduleReportsBase") };
      }
    }
    const rptMod = NAV_MODULES.find((x) => x.id === "reports-finance");
    return {
      title: pick(rptMod?.title ?? "报表中心", rptMod?.titleEn),
      module: t("findTitle.moduleReportsBase"),
    };
  }
  const printNav = findPrintNavTitle(path);
  if (printNav) {
    const sortedPt = [...PRINT_SHEET_SUBNAV].sort((a, b) => b.path.length - a.path.length);
    let ptMatch: ProductCenterSidebarSubItem | undefined;
    for (const c of sortedPt) {
      if (path === c.path || path.startsWith(`${c.path}/`)) {
        ptMatch = c;
        break;
      }
    }
    const printMod = NAV_MODULES.find((x) => x.id === "print-templates")!;
    return {
      title: ptMatch ? pick(ptMatch.title, ptMatch.titleEn) : pick(printMod.title, printMod.titleEn),
      module: t("findTitle.modulePrint"),
    };
  }
  const resvNav = findReservationsNavTitle(path);
  if (resvNav) {
    const sortedRv = [...RESERVATIONS_SHEET_SUBNAV].sort((a, b) => b.path.length - a.path.length);
    let rvMatch: ProductCenterSidebarSubItem | undefined;
    for (const c of sortedRv) {
      if (path === c.path || path.startsWith(`${c.path}/`)) {
        rvMatch = c;
        break;
      }
    }
    const resMod = NAV_MODULES.find((x) => x.id === "reservations")!;
    return {
      title: rvMatch ? pick(rvMatch.title, rvMatch.titleEn) : pick(resMod.title, resMod.titleEn),
      module: t("findTitle.moduleReservations"),
    };
  }
  const menuTaxSub = getActiveMenuTaxSubPath(path);
  if (menuTaxSub) {
    const mt = MENU_TAX_TYPES_SUBNAV.find((x) => x.path === menuTaxSub);
    if (mt) return { title: pick(mt.title, mt.titleEn), module: t("findTitle.moduleTax") };
  }
  const brandSmSub = getActiveBrandSeasoningMgmtSubPath(path);
  if (brandSmSub) {
    const sm = BRAND_SEASONING_MGMT_SUBNAV.find((x) => x.path === brandSmSub);
    if (sm) return { title: pick(sm.title, sm.titleEn), module: t("findTitle.moduleSeasoning") };
  }
  const brandTagsSub = getActiveBrandTagsMgmtSubPath(path);
  if (brandTagsSub) {
    const tg = BRAND_TAGS_MGMT_SUBNAV.find((x) => x.path === brandTagsSub);
    if (tg) return { title: pick(tg.title, tg.titleEn), module: t("findTitle.moduleTags") };
  }
  const brandRecipesSub = getActiveBrandRecipesMgmtSubPath(path);
  if (brandRecipesSub) {
    const rp = BRAND_RECIPES_MGMT_SUBNAV.find((x) => x.path === brandRecipesSub);
    if (rp) return { title: pick(rp.title, rp.titleEn), module: t("findTitle.moduleRecipes") };
  }
  const dmHwSub = getActiveDeviceManagementHardwareSubPath(path);
  if (dmHwSub) {
    const dh = DEVICE_MANAGEMENT_HARDWARE_SUBNAV.find((x) => x.path === dmHwSub);
    if (dh) return { title: pick(dh.title, dh.titleEn), module: t("findTitle.moduleDmHw") };
  }
  const tipsSub = getActiveTipsManagementSubPath(path);
  if (tipsSub) {
    const tips = TIPS_MANAGEMENT_SUBNAV.find((x) => x.path === tipsSub);
    if (tips) return { title: pick(tips.title, tips.titleEn), module: t("findTitle.moduleTips") };
  }
  const teamRptSub = getActiveTeamReportsSubPath(path);
  if (teamRptSub) {
    const tr = TEAM_REPORTS_SUBNAV.find((x) => x.path === teamRptSub);
    if (tr) return { title: pick(tr.title, tr.titleEn), module: t("findTitle.moduleTeamReports") };
  }
  if (isTeamShiftSchedulingPath(path)) {
    return { title: "排班", module: t("findTitle.moduleTeamShifts") };
  }
  if (
    path === "/operations/inventory-ordering/inventory-change-log" ||
    path.startsWith("/operations/inventory-ordering/inventory-change-log/")
  ) {
    return { title: t("findTitle.inventoryChangeTitle"), module: t("findTitle.inventoryChangeModule") };
  }
  const finRegTitle = findFinanceRegisterAuditTitle(path);
  if (finRegTitle) return finRegTitle;
  const ppTitle = findPlatformPresetPageTitle(path);
  if (ppTitle) return ppTitle;
  const sortedPcNav = [...PRODUCT_CENTER_DEEP_NAV].sort((a, b) => b.path.length - a.path.length);
  for (const item of sortedPcNav) {
    if (path === item.path || path.startsWith(`${item.path}/`)) {
      const module =
        path.startsWith("/brand-products") || path === "/brand-products"
          ? t("findTitle.moduleBrandProducts")
          : path.startsWith("/brand-menu") || path === "/brand-menu"
            ? t("findTitle.moduleBrandMenu")
            : t("findTitle.moduleStoreProducts");
      return { title: pick(item.title, item.titleEn), module };
    }
  }
  for (const m of NAV_MODULES) {
    if (m.path === path) return { title: pick(m.title, m.titleEn), module: formatNavModuleKicker(m) };
    const sortedChildren = [...m.children].sort((a, b) => b.path.length - a.path.length);
    for (const c of sortedChildren) {
      if (path === c.path || path.startsWith(`${c.path}/`)) {
        const leaf = c.children && [...c.children].sort((a,b) => b.path.length - a.path.length).find((child) => path === child.path || path.startsWith(`${child.path}/`));
        if (leaf) return { title: pick(leaf.title, leaf.titleEn), module: navChildModuleLine(m, c) };
        return { title: pick(c.title, c.titleEn), module: navChildModuleLine(m, c) };
      }
    }
  }
  return { title: t("findTitle.page"), module: undefined };
}

/** 当前路由是否落在该导航模块下（支持 `matchPrefixes` 聚合模块，如商品中心） */
function pathBelongsToModule(path: string, m: NavModule): boolean {
  const prefixes = m.matchPrefixes?.length ? m.matchPrefixes : [m.path];
  return prefixes.some((p) => path === p || path.startsWith(`${p}/`));
}

function syncNavModuleSheetsOnRouteChange(mountPath: string): void {
  for (const m of NAV_MODULES) {
    if (m.subNavPlacement !== "sheet") continue;
    const prev = lastNavHubMountPathByModuleId[m.id];
    if (
      prev !== undefined &&
      pathBelongsToModule(prev, m) &&
      !pathBelongsToModule(mountPath, m)
    ) {
      setNavModuleSheetOpen(m.id, false);
      delete lastNavHubMountPathByModuleId[m.id];
    }
    if (pathBelongsToModule(mountPath, m)) {
      lastNavHubMountPathByModuleId[m.id] = mountPath;
    }
  }
}

/**
 * 仅当从模块外进入站内域时自动打开滑层；站内切换子路由或用户点返回关闭后不再强制重开。
 */
function ensureNavModuleSheetsOpenForPath(
  mountPath: string,
  prevHubPaths: Record<string, string> = lastNavHubMountPathByModuleId,
): void {
  for (const m of NAV_MODULES) {
    if (m.subNavPlacement !== "sheet") continue;
    if (!pathBelongsToModule(mountPath, m)) continue;
    const prev = prevHubPaths[m.id];
    const wasInModule = prev !== undefined && pathBelongsToModule(prev, m);
    if (!wasInModule) {
      setNavModuleSheetOpen(m.id, true);
    }
  }
}

/** 按最长 path 前缀匹配，避免 `/orders` 与 `/ordering` 等歧义 */
function getTabModule(path: string): NavModule | undefined {
  let best: NavModule | undefined;
  let bestLen = -1;
  for (const m of NAV_MODULES) {
    const prefixes = m.matchPrefixes?.length ? m.matchPrefixes : [m.path];
    for (const p of prefixes) {
      if (path === p || path.startsWith(`${p}/`)) {
        if (p.length > bestLen) {
          bestLen = p.length;
          best = m;
        }
      }
    }
  }
  return best;
}

/**
 * 将地址栏 hash 规范为 `path`（须以 `/` 开头），且不触发 `hashchange`。
 * 用于侧栏入口与默认子路由一致时的「静默」规范化，避免连续两次 `mount()` 在第一次 rAF
 * 恢复滚动前就二次渲染，导致主导航 `#nav-tree` 的 `scrollTop` 被读成 0、滚回顶部。
 */
function replaceHashPath(path: string): void {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  const nextHash = `#${normalized}`;
  if (location.hash === nextHash) return;
  const url = `${location.pathname}${location.search}${nextHash}`;
  try {
    history.replaceState(history.state, "", url);
  } catch {
    location.replace(nextHash);
  }
}

const SIDEBAR_NAV_SCROLL_KEY = "sidebar-primary-nav-scrollTop";

/** 顶栏品牌 / 区域 / 门店筛选，与 `bindHeaderScopeFilters` 同步 */

function readSidebarNavScrollMemory(): number {
  try {
    const v = sessionStorage.getItem(SIDEBAR_NAV_SCROLL_KEY);
    if (v == null) return 0;
    const n = Number(v);
    return Number.isFinite(n) && n >= 0 ? n : 0;
  } catch {
    return 0;
  }
}

function rememberSidebarNavScroll(scrollTop: number): void {
  try {
    sessionStorage.setItem(SIDEBAR_NAV_SCROLL_KEY, String(Math.max(0, Math.floor(scrollTop))));
  } catch {
    /* ignore */
  }
}

/** 将 `#/menu`、`#/reports` 等仅一级路径规范为各自 defaultChildPath（单页模块 path===default 时不跳转） */
function normalizeTabModuleHashes(): void {
  const raw = location.hash.slice(1);
  if (raw === "/marketing/display-content" || raw === "/marketing/display-content/") {
    replaceHashPath("/marketing/display-content/contents");
    return;
  }
  const permissionPath=normalizePermissionCenterPath(raw);
  if(permissionPath!==raw){replaceHashPath(permissionPath);return;}
  if (raw === "/team/roles-employees" || raw === "/team/roles-employees/") {
    replaceHashPath("/team/roles-employees/employees");
    return;
  }
  if (!raw || raw === "/") {
    replaceHashPath(APP_NAV_HOME_PATH);
    return;
  }
  const normalizedFohSettingsPath = normalizeLegacyFohSettingsPath(raw);
  if (normalizedFohSettingsPath !== raw) {
    replaceHashPath(normalizedFohSettingsPath);
    return;
  }
  /* 侧栏已移除一级「配置中心」，旧书签统一到系统设置 · 区域与显示 */
  if (raw === "/config-center" || raw.startsWith("/config-center/")) {
    replaceHashPath("/settings/locale-display");
    return;
  }
  if (raw === "/settings/basic" || raw.startsWith("/settings/basic/")) {
    replaceHashPath(raw.replace(/^\/settings\/basic/, "/settings/locale-display"));
    return;
  }
  if (raw === "/settings/integrations" || raw.startsWith("/settings/integrations/")) {
    replaceHashPath(raw.replace(/^\/settings\/integrations/, "/settings/connections"));
    return;
  }
  /* 侧栏已移除一级「商品中心B」，旧书签回到工作台 */
  if (raw === "/product-center-a" || raw.startsWith("/product-center-a/")) {
    replaceHashPath("/dashboard/overview");
    return;
  }
  /* 侧栏已移除一级「商品中心A」占位 path，旧书签落到商品中心默认子路由 */
  if (raw === "/product-center" || raw === "/product-center/") {
    replaceHashPath("/brand-products/products");
    return;
  }
  /* 商品中心：二级入口仅一级 path 时落到各自默认子路由 */
  if (raw === "/brand-products" || raw === "/brand-products/") {
    replaceHashPath("/brand-products/products");
    return;
  }
  if (raw === "/brand-menu" || raw === "/brand-menu/") {
    replaceHashPath("/brand-menu/menus");
    return;
  }
  if (raw === "/menu" || raw === "/menu/") {
    replaceHashPath("/menu/store-menu");
    return;
  }
  if (raw === "/gift-cards" || raw === "/gift-cards/") {
    replaceHashPath("/gift-cards/cards");
    return;
  }
  if (raw === "/gift-cards/design" || raw === "/gift-cards/design/" || raw.startsWith("/gift-cards/design/")) {
    replaceHashPath("/gift-cards/cards");
    return;
  }
  if (raw === "/marketing/ai/ads" || raw.startsWith("/marketing/ai/ads/")) {
    replaceHashPath("/marketing/ads");
    return;
  }
  if (raw === "/marketing" || raw === "/marketing/") {
    replaceHashPath("/marketing/campaigns");
    return;
  }
  if (raw === "/marketing/settings" || raw.startsWith("/marketing/settings/")) {
    replaceHashPath("/marketing/ads");
    return;
  }
  if (raw === "/dashboard/settings" || raw.startsWith("/dashboard/settings/")) {
    replaceHashPath("/operations/queue-call/brand-menu");
    return;
  }
  if (
    raw === "/promotions/settings/lottery-activity" ||
    raw.startsWith("/promotions/settings/lottery-activity/") ||
    raw === "/promotions/settings/lottery-activity-settings" ||
    raw.startsWith("/promotions/settings/lottery-activity-settings/") ||
    raw === "/promotions/settings/lottery-animation-settings" ||
    raw.startsWith("/promotions/settings/lottery-animation-settings/")
  ) {
    replaceHashPath("/promotions/lottery");
    return;
  }
  if (raw === "/promotions/settings" || raw.startsWith("/promotions/settings/")) {
    replaceHashPath("/promotions/campaigns");
    return;
  }
  if (raw === "/promotions/lottery/lottery-activity" || raw.startsWith("/promotions/lottery/lottery-activity/")) {
    replaceHashPath("/promotions/lottery/lottery-activity-settings");
    return;
  }
  if (
    raw === "/asset-center/overview" ||
    raw === "/asset-center/overview/" ||
    raw.startsWith("/asset-center/overview/") ||
    raw === "/asset-center/images" ||
    raw === "/asset-center/images/" ||
    raw.startsWith("/asset-center/images/") ||
    raw === "/asset-center/templates" ||
    raw === "/asset-center/templates/" ||
    raw.startsWith("/asset-center/templates/") ||
    raw === "/asset-center/settings" ||
    raw === "/asset-center/settings/" ||
    raw.startsWith("/asset-center/settings/")
  ) {
    replaceHashPath("/asset-center/materials");
    return;
  }
  if (raw === "/reports" || raw === "/reports/") {
    replaceHashPath("/reports/revenue");
    return;
  }
  if (raw === "/members" || raw === "/members/") {
    replaceHashPath("/members/card/coupon-mgmt");
    return;
  }
  if (raw === "/print-templates" || raw === "/print-templates/") {
    replaceHashPath("/print-templates/decoration");
    return;
  }
  if (raw === "/print-templates/list" || raw === "/print-templates/list/" || raw.startsWith("/print-templates/list/")) {
    replaceHashPath("/print-templates/decoration");
    return;
  }
  if (raw === "/operations/reservations" || raw === "/operations/reservations/") {
    replaceHashPath("/operations/reservations/waitlist");
    return;
  }
  if (
    raw === "/operations/reservations/language" ||
    raw === "/operations/reservations/language/" ||
    raw.startsWith("/operations/reservations/language/") ||
    raw === "/operations/reservations/refresh" ||
    raw === "/operations/reservations/refresh/" ||
    raw.startsWith("/operations/reservations/refresh/")
  ) {
    replaceHashPath("/operations/reservations/waitlist");
    return;
  }
  if (raw === "/operations/inventory-ordering" || raw === "/operations/inventory-ordering/") {
    replaceHashPath("/operations/inventory-ordering/expiry");
    return;
  }
  if (
    raw === "/finance/register-audit" ||
    raw === "/finance/register-audit/" ||
    raw.startsWith("/finance/register-audit/?")
  ) {
    replaceHashPath("/finance/register-audit/payments");
    return;
  }
  if (raw === "/finance" || raw === "/finance/") {
    replaceHashPath("/finance/register-audit/payments");
    return;
  }
  const legacyFinancePaths = [
    "/finance/overview",
    "/finance/cash-flow",
    "/finance/reconciliation",
    "/finance/invoices",
  ];
  for (const legacy of legacyFinancePaths) {
    if (raw === legacy || raw === `${legacy}/` || raw.startsWith(`${legacy}/`)) {
      replaceHashPath("/finance/register-audit/payments");
      return;
    }
  }
  /* 权限管理 · 旧食客限流入口 → 前厅菜单下单限制 */
  if (
    raw === "/permissions/order-limit" ||
    raw.startsWith("/permissions/order-limit/") ||
    raw === "/permissions/settings/guest-order-limits" ||
    raw.startsWith("/permissions/settings/guest-order-limits/")
  ) {
    replaceHashPath("/operations/queue-call/menu-order-limits");
    return;
  }
  /* 设置滑层旧书签 · 下单规则与授权组 → 菜单下单限制业务页 */
  if (raw === "/operations/queue-call/settings/foh-guest-order-guard" || raw.startsWith("/operations/queue-call/settings/foh-guest-order-guard/")) {
    const seqMatch = raw.match(/\/s(\d+)(?:\/|$)/);
    if (seqMatch) {
      const tab = getMenuOrderLimitTabForSeq(Number(seqMatch[1]));
      replaceHashPath(tab ? getMenuOrderLimitTabHref(tab) : MENU_ORDER_LIMITS_BASE);
      return;
    }
    replaceHashPath(MENU_ORDER_LIMITS_BASE);
    return;
  }
  if (raw === "/operations/queue-call/settings/guest-order-auth" || raw.startsWith("/operations/queue-call/settings/guest-order-auth/")) {
    replaceHashPath(`${MENU_ORDER_LIMITS_BASE}/other`);
    return;
  }
  if (
    raw === "/operations/queue-call/settings/guest-order-throttle" ||
    raw.startsWith("/operations/queue-call/settings/guest-order-throttle/")
  ) {
    replaceHashPath(`${MENU_ORDER_LIMITS_BASE}/other`);
    return;
  }
  if (raw === `${MENU_ORDER_LIMITS_BASE}/quantity` || raw.startsWith(`${MENU_ORDER_LIMITS_BASE}/quantity/`)) {
    replaceHashPath(MENU_ORDER_LIMITS_BASE);
    return;
  }
  /* 菜单下单限制 · 旧 Tab 路径 → 合并后的 dish-round / other */
  if (
    raw === `${MENU_ORDER_LIMITS_BASE}/mutex` ||
    raw.startsWith(`${MENU_ORDER_LIMITS_BASE}/mutex/`) ||
    raw === `${MENU_ORDER_LIMITS_BASE}/combo` ||
    raw.startsWith(`${MENU_ORDER_LIMITS_BASE}/combo/`)
  ) {
    replaceHashPath(`${MENU_ORDER_LIMITS_BASE}/dish-round`);
    return;
  }
  if (
    raw === `${MENU_ORDER_LIMITS_BASE}/interval` ||
    raw.startsWith(`${MENU_ORDER_LIMITS_BASE}/interval/`) ||
    raw === `${MENU_ORDER_LIMITS_BASE}/auth` ||
    raw.startsWith(`${MENU_ORDER_LIMITS_BASE}/auth/`) ||
    raw === `${MENU_ORDER_LIMITS_BASE}/points` ||
    raw.startsWith(`${MENU_ORDER_LIMITS_BASE}/points/`)
  ) {
    replaceHashPath(`${MENU_ORDER_LIMITS_BASE}/other`);
    return;
  }
  /* 前厅设置 · 旧「点餐首页与语言」组 → 方案 B 三组 */
  const FOH_MENU_SHELL_SEQ_TO_GROUP: Record<number, string> = {
    509: "foh-guest-menu-body",
    606: "foh-guest-menu-body",
    607: "foh-guest-menu-body",
    608: "foh-guest-menu-body",
    645: "foh-guest-menu-body",
    652: "foh-guest-facing-locale",
    653: "foh-guest-facing-locale",
  };
  if (raw === "/operations/queue-call/settings/foh-guest-menu-shell" || raw.startsWith("/operations/queue-call/settings/foh-guest-menu-shell/")) {
    const seqMatch = raw.match(/\/s(\d+)(?:\/|$)/);
    if (seqMatch) {
      const seq = Number(seqMatch[1]);
      const group = FOH_MENU_SHELL_SEQ_TO_GROUP[seq] ?? "foh-guest-menu-home";
      replaceHashPath(`/operations/queue-call/settings/${group}/s${seq}`);
      return;
    }
    replaceHashPath("/operations/queue-call/settings/foh-guest-menu-home");
    return;
  }
  /* 前厅设置 · 记忆上次查看方式（按产线）；MVP 默认按场景，忽略本地记忆 */
  if (
    shouldShowFohSettingsViewModeControl() &&
    (raw === FOH_SETTINGS_PATH || raw === `${FOH_SETTINGS_PATH}/`)
  ) {
    try {
      if (localStorage.getItem(FOH_VIEW_MODE_STORAGE_KEY) === "by-line") {
        replaceHashPath(getFohSettingsByLinePath(readFohSettingsLastLineId()));
        return;
      }
    } catch {
      /* ignore */
    }
  }
  /* 前厅设置 · 按产线路由补全 / 校验 lineId */
  if (raw === FOH_BY_LINE_PREFIX || raw === `${FOH_BY_LINE_PREFIX}/`) {
    replaceHashPath(getFohSettingsByLinePath(readFohSettingsLastLineId()));
    return;
  }
  if (isFohSettingsByLinePath(raw) && !getFohSettingsByLineId(raw)) {
    replaceHashPath(getFohSettingsByLinePath(readFohSettingsLastLineId()));
    return;
  }
  if (isFohSettingsByLinePath(raw)) {
    const lineId = getFohSettingsByLineId(raw);
    const catalog = lineId ? getModuleSettingsCatalog(raw) : undefined;
    if (lineId && catalog) {
      const groups = buildModuleSettingsGroupsForPreset(catalog, lineId);
      if (groups.length === 0) {
        replaceHashPath(FOH_SETTINGS_PATH);
        return;
      }
      const slug = getFohSettingsByLineGroupSlugFromPath(raw);
      if (!slug || !getFohSettingsByLineActiveGroup(raw, lineId, groups)) {
        replaceHashPath(getFohSettingsByLineCategoryPath(lineId, groups[0].groupKey));
        return;
      }
    }
  }
  /* 方案 F：权限中心无 settings catalog；旧书签 → 前厅 POS 会话安全或 RBAC 总览 */
  const FOH_POS_SHELL_SETTINGS = "/operations/queue-call/settings/foh-pos-shell";
  if (
    raw === "/permissions/account-session" ||
    raw.startsWith("/permissions/account-session/") ||
    raw === "/permissions/store-security" ||
    raw.startsWith("/permissions/store-security/")
  ) {
    replaceHashPath(FOH_POS_SHELL_SETTINGS);
    return;
  }
  if (
    raw === "/permissions/settings/order-operation-guardrails" ||
    raw.startsWith("/permissions/settings/order-operation-guardrails/")
  ) {
    replaceHashPath("/operations/queue-call/settings/foh-guest-pre-order");
    return;
  }
  if (
    raw === "/permissions/settings" ||
    raw === "/permissions/settings/" ||
    raw.startsWith("/permissions/settings/")
  ) {
    replaceHashPath("/permissions/roles");
    return;
  }
  if (raw === "/product-center-main" || raw === "/product-center-main/") {
    replaceHashPath("/brand-products/products");
    return;
  }
  if (
    raw === "/product-center-main/settings" ||
    raw === "/product-center-main/settings/" ||
    raw.startsWith("/product-center-main/settings/")
  ) {
    replaceHashPath("/brand-products/products");
    return;
  }
  /* 信贷中心改为外链新窗口打开，旧 #/reports/capital 书签回到工作台 */
  if (raw === "/reports/capital" || raw === "/reports/capital/" || raw.startsWith("/reports/capital/")) {
    replaceHashPath("/dashboard/overview");
    return;
  }
  // 旧店中店入口／设置分组书签归一到新子页面；保留字段定位锚点。
  if (raw === "/operations/queue-call/brand-menu" || raw === "/operations/queue-call/brand-menu/" ||
      raw.startsWith("/operations/queue-call/brand-menu/brand-menu-")) {
    const settings = raw.includes("brand-menu-settings") || /#s53[01]-/.test(window.location.hash);
    const anchor = window.location.hash.slice(1).split("#")[1];
    replaceHashPath(`/operations/queue-call/brand-menu/${settings ? "settings" : "brands"}${anchor ? `#${anchor}` : ""}`);
    return;
  }
  const storeInformationRedirect = storeInformationLegacyRedirect(raw, window.location.hash);
  if (storeInformationRedirect) {
    replaceHashPath(storeInformationRedirect);
    return;
  }
  /* 品牌与菜单已迁前厅管理中心；旧门店管理书签重定向 */
  if (raw === "/stores/brand-menu" || raw === "/stores/brand-menu/" || raw.startsWith("/stores/brand-menu/")) {
    replaceHashPath(raw.replace(/^\/stores\/brand-menu/, "/operations/queue-call/brand-menu"));
    return;
  }
  if (
    raw === "/stores/settings/brand-menu-presentation" ||
    raw.startsWith("/stores/settings/brand-menu-presentation/")
  ) {
    replaceHashPath("/operations/queue-call/brand-menu");
    return;
  }
  /* 侧栏已移除：门店总览、门店列表、门店状态 — 旧书签重定向 */
  if (
    raw === "/stores/overview" ||
    raw === "/stores/overview/" ||
    raw.startsWith("/stores/overview/") ||
    raw === "/stores/list" ||
    raw === "/stores/list/" ||
    raw.startsWith("/stores/list/") ||
    raw === "/stores/status" ||
    raw === "/stores/status/" ||
    raw.startsWith("/stores/status/")
  ) {
    replaceHashPath("/stores/settings");
    return;
  }
  /* 旧三级路由的更深地址兼容到门店信息独立页面 */
  if (raw === "/store/basic" || raw === "/store/basic/" || raw.startsWith("/store/basic/")) {
    replaceHashPath("/stores/profile");
    return;
  }
  if (raw === "/store/logo" || raw === "/store/logo/" || raw.startsWith("/store/logo/")) {
    replaceHashPath("/stores/profile#s433-brand-identity-assets-餐厅LOGO");
    return;
  }
  if (
    raw === "/store/business-hours" ||
    raw === "/store/business-hours/" ||
    raw.startsWith("/store/business-hours/")
  ) {
    replaceHashPath("/stores/hours");
    return;
  }
  /* 侧栏已移除：门店信息旧前缀 /store、智能点餐、支付服务、费用加收 — 旧书签重定向 */
  if (raw === "/store" || raw === "/store/" || raw.startsWith("/store/")) {
    replaceHashPath("/stores/settings");
    return;
  }
  if (raw === "/ordering" || raw === "/ordering/" || raw.startsWith("/ordering/")) {
    location.replace("#/dashboard/overview");
    return;
  }
  if (raw === "/payment-services" || raw === "/payment-services/" || raw.startsWith("/payment-services/")) {
    location.replace("#/dashboard/overview");
    return;
  }
  if (raw === "/surcharge-fees" || raw === "/surcharge-fees/" || raw.startsWith("/surcharge-fees/")) {
    location.replace("#/dashboard/overview");
    return;
  }
  /* 已移除一级「区域管理」，旧书签统一到门店管理设置 */
  if (raw === "/regions" || raw === "/regions/" || raw.startsWith("/regions/")) {
    location.replace("#/stores/settings");
    return;
  }
  /* 已移除一级「设备」`/operations/devices`，旧书签重定向到「硬件管理中心」 */
  if (raw === "/operations/devices" || raw === "/operations/devices/") {
    location.replace(`#${getDeviceManagementHardwareDefaultPath()}`);
    return;
  }
  const legacyDev = raw.match(/^\/operations\/devices\/([^/]+)(.*)$/);
  if (legacyDev) {
    const seg = legacyDev[1];
    const rest = legacyDev[2] ?? "";
    const hw: Record<string, string> = {
      payments: "payments",
      "cash-drawer": "cash-drawer",
      "caller-id": "caller-id",
      fiscal: "fiscal",
      router: "router",
      pos: "pos",
      "pos-go": "pos-go",
      kds: "kds",
      "queue-display": "queue-display",
      printers: "printers",
      kiosk: "kiosk",
      cds: "cds",
      emenu: "emenu",
    };
    const key = hw[seg];
    if (key) {
      location.replace(`#/device-management/hardware/${key}${rest}`);
      return;
    }
    location.replace(`#${getDeviceManagementHardwareDefaultPath()}`);
    return;
  }
  /* 主页侧栏已移除快捷入口与多门店切换，旧链接统一到今日概览 */
  const legacyDashboardPaths = ["/dashboard/shortcuts", "/dashboard/locations"];
  if (legacyDashboardPaths.some((p) => raw === p || raw.startsWith(`${p}/`))) {
    location.replace("#/dashboard/overview");
    return;
  }
  /* 侧栏已移除：客显系统管理、巡店与巡检 — 旧书签重定向（`/ordering/*` 已在上方统一处理） */
  if (raw === "/operations/customer-display" || raw.startsWith("/operations/customer-display/")) {
    location.replace("#/device-management/hardware/cds");
    return;
  }
  if (raw === "/operations/store-patrol" || raw.startsWith("/operations/store-patrol/")) {
    location.replace("#/dashboard/overview");
    return;
  }
  /* 原侧栏一级「桌台平面图」→ 前厅 · 餐位平面图 */
  if (raw === "/operations/floor-plan" || raw.startsWith("/operations/floor-plan/")) {
    location.replace("#/operations/queue-call/floor-plan");
    return;
  }
  if (raw === FOH_CATEGORY_SETTINGS_BASE || raw === `${FOH_CATEGORY_SETTINGS_BASE}/`) {
    replaceHashPath(getFohCategorySettingsTabPath("age-category"));
    return;
  }
  if (
    raw === `${FOH_CATEGORY_SETTINGS_BASE}/hours` ||
    raw.startsWith(`${FOH_CATEGORY_SETTINGS_BASE}/hours/`)
  ) {
    replaceHashPath(getFohCategorySettingsTabPath("age-category"));
    return;
  }
  if (
    raw === FOH_CLASSIFICATION_SETTINGS_BASE ||
    raw === `${FOH_CLASSIFICATION_SETTINGS_BASE}/` ||
    raw === `${FOH_CLASSIFICATION_SETTINGS_BASE}/category` ||
    raw === `${FOH_CLASSIFICATION_SETTINGS_BASE}/menu` ||
    raw === `${FOH_CLASSIFICATION_SETTINGS_BASE}/hours` ||
    raw.startsWith(`${FOH_CLASSIFICATION_SETTINGS_BASE}/category/`) ||
    raw.startsWith(`${FOH_CLASSIFICATION_SETTINGS_BASE}/menu/`) ||
    raw.startsWith(`${FOH_CLASSIFICATION_SETTINGS_BASE}/hours/`)
  ) {
    replaceHashPath(getFohClassificationSettingsTabPath("category"));
    return;
  }
  /* 品类与场景菜单已迁至「品类管理」功能页，旧设置分组书签重定向 */
  if (
    raw === "/operations/queue-call/settings/guest-menu-scenarios" ||
    raw.startsWith("/operations/queue-call/settings/guest-menu-scenarios/")
  ) {
    replaceHashPath(`${FOH_CATEGORY_SETTINGS_BASE}/age-category`);
    return;
  }
  /* AI 助手：旧书签打开全局浮层，不再占用独立路由页 */
  if (raw === "/ai-assistant" || raw === "/ai-assistant/" || raw.startsWith("/ai-assistant/")) {
    if (shouldShowAiAssistantControl()) {
      setAiAssistantPanelOpen(true);
    }
    replaceHashPath("/dashboard/overview");
    return;
  }
  /* 订单中心滑层已移除全部订单/退单/订单历史，旧链接统一到设置 */
  const legacyOrderPaths = [
    "/orders/all",
    "/orders/refunds",
    "/orders/history",
    "/orders/dine-in",
    "/orders/online",
    "/orders/delivery",
    "/orders/pickup",
  ];
  const isDemoOrderPage = isMerchantDemoAccount() && isOrderListPath(raw);
  if (!isDemoOrderPage && legacyOrderPaths.some((p) => raw === p || raw.startsWith(`${p}/`))) {
    location.replace("#/orders/settings");
    return;
  }
  const orderLegacyRedirect = orderCenterLegacyRedirect(raw, window.location.hash);
  if (orderLegacyRedirect) {
    replaceHashPath(orderLegacyRedirect);
    return;
  }
  /* 订单中心设置 · 迁出项旧书签（方案 A：141/150/155） */
  const orderSettingsMovedSeqPath: Record<number, string> = {
    141: "/operations/queue-call/settings/foh-kitchen-send-timing",
    150: "/promotions/settings/promo-strategy",
    155: "/operations/kitchen-kds/settings/kitchen-void-notify",
  };
  const orderMovedSeqMatch = raw.match(/^\/orders\/settings\/[^/]+\/s(\d+)(?:\/|$)/);
  if (orderMovedSeqMatch) {
    const seq = Number(orderMovedSeqMatch[1]);
    const targetBase = orderSettingsMovedSeqPath[seq];
    if (targetBase) {
      replaceHashPath(`${targetBase}/s${seq}`);
      return;
    }
  }
  /* 订单中心设置 · 旧 groupKey 书签 → 方案 A 六组 */
  const orderSettingsLegacyGroup: Record<string, string> = {
    "order-init-scenario": "order-basics",
    "order-numbering": "order-basics",
    "split-merge-edit": "order-edit-split-merge",
    "order-surcharge": "order-surcharge-fees",
    "order-settlement": "order-settlement-rounding",
    "order-void": "order-void-refund",
  };
  for (const [legacy, next] of Object.entries(orderSettingsLegacyGroup)) {
    const legacyBase = `/orders/settings/${legacy}`;
    if (raw === legacyBase || raw.startsWith(`${legacyBase}/`)) {
      const suffix = raw.slice(legacyBase.length);
      replaceHashPath(`/orders/settings/${next}${suffix}`);
      return;
    }
  }
  /* 支付中心滑层已移除交易流水/支付方式/对账，旧链接统一到设置 */
  const legacyTransactionPaths = ["/transactions/ledger", "/transactions/payments", "/transactions/reconcile"];
  if (legacyTransactionPaths.some((p) => raw === p || raw.startsWith(`${p}/`))) {
    location.replace("#/transactions/settings");
    return;
  }
  /* 支付中心设置 · 迁出/合并项旧书签（方案 A） */
  const paymentSettingsMovedSeqPath: Record<number, string> = {
    159: "/orders/settings/order-void-refund",
    290: "/print-templates/settings/order-receipt",
  };
  const paymentMovedSeqMatch = raw.match(/^\/transactions\/settings\/[^/]+\/s(\d+)(?:\/|$)/);
  if (paymentMovedSeqMatch) {
    const seq = Number(paymentMovedSeqMatch[1]);
    const targetBase = paymentSettingsMovedSeqPath[seq];
    if (targetBase) {
      replaceHashPath(`${targetBase}/s${seq}`);
      return;
    }
  }
  const paymentSettingsLegacyGroup: Record<string, string> = {
    "checkout-tip-card-order": "cds-checkout-ux",
  };
  for (const [legacy, next] of Object.entries(paymentSettingsLegacyGroup)) {
    const legacyBase = `/transactions/settings/${legacy}`;
    if (raw === legacyBase || raw.startsWith(`${legacyBase}/`)) {
      const suffix = raw.slice(legacyBase.length);
      replaceHashPath(`/transactions/settings/${next}${suffix}`);
      return;
    }
  }
  if (raw === "/transactions/settings/payment-refund-rules" || raw.startsWith("/transactions/settings/payment-refund-rules/")) {
    const suffix = raw.slice("/transactions/settings/payment-refund-rules".length);
    replaceHashPath(`/orders/settings/order-void-refund${suffix}`);
    return;
  }
  /* 打印中心设置 · 旧 groupKey 书签 → 票种方案五组 */
  const printSettingsLegacyGroup: Record<string, string> = {
    "print-foundation-devices": "print-engine-device",
    "order-receipt-trigger": "order-receipt",
    "receipt-print-execution": "order-receipt",
    "receipt-line-content": "order-receipt",
    "receipt-layout-format": "order-receipt",
    "payment-receipt-flow": "payment-signature-slip",
    "packing-slip-print": "packing-slip",
    "ticket-number-slip": "pickup-number-slip",
  };
  for (const [legacy, next] of Object.entries(printSettingsLegacyGroup)) {
    const legacyBase = `/print-templates/settings/${legacy}`;
    if (raw === legacyBase || raw.startsWith(`${legacyBase}/`)) {
      const suffix = raw.slice(legacyBase.length);
      replaceHashPath(`/print-templates/settings/${next}${suffix}`);
      return;
    }
  }
  const printSettingsMovedSeqPath: Record<number, string> = {
    281: "/print-templates/settings/order-receipt",
  };
  const printMovedSeqMatch = raw.match(/^\/print-templates\/settings\/[^/]+\/s(\d+)(?:\/|$)/);
  if (printMovedSeqMatch) {
    const seq = Number(printMovedSeqMatch[1]);
    const targetBase = printSettingsMovedSeqPath[seq];
    if (targetBase) {
      replaceHashPath(`${targetBase}/s${seq}`);
      return;
    }
  }
  /* 系统设置滑层已移除总揽/报表/打印等，旧链接统一到区域与显示 */
  const legacySettingsPaths = [
    "/settings/overview",
    "/settings/reports",
    "/settings/printing",
    "/settings/tips",
    "/settings/service-flow",
    "/settings/security",
    "/settings/accounts",
    "/settings/audit-log",
    "/settings/data-scope",
  ];
  if (legacySettingsPaths.some((p) => raw === p || raw.startsWith(`${p}/`))) {
    location.replace("#/settings/locale-display");
    return;
  }
  /* 菜单侧栏已移除「菜单与分组」等三项，旧链接统一到默认子路由「门店菜单」 */
  const legacyMenuPaths = ["/menu/groups", "/menu/items", "/menu/availability"];
  if (legacyMenuPaths.some((p) => raw === p || raw.startsWith(`${p}/`))) {
    location.replace("#/menu/store-menu");
    return;
  }
  if (raw === "/menu/inventory-change-log" || raw.startsWith("/menu/inventory-change-log/")) {
    const rest = raw.startsWith("/menu/inventory-change-log/") ? raw.slice("/menu/inventory-change-log".length) : "";
    replaceHashPath(rest ? `/menu/inventory-changes${rest}` : "/menu/inventory-changes");
    return;
  }
  if (raw === "/menu/product-recipe" || raw.startsWith("/menu/product-recipe/")) {
    const rest = raw.startsWith("/menu/product-recipe/") ? raw.slice("/menu/product-recipe".length) : "";
    replaceHashPath(rest ? `/menu/recipe-list${rest}` : "/menu/recipe-list");
    return;
  }
  if (raw === "/team/tips" || raw === "/team/tips/") {
    replaceHashPath(getTipsManagementDefaultPath());
    return;
  }
  if (raw === "/team/reports" || raw === "/team/reports/") {
    requestTeamReportsCloudNotice();
    replaceHashPath(getTeamReportsDefaultPath());
    return;
  }
  if (raw === "/team/reports/overview" || raw.startsWith("/team/reports/overview/")) {
    replaceHashPath("/team/reports/summary");
    return;
  }
  if (raw === "/team/reports/tips" || raw.startsWith("/team/reports/tips/")) {
    replaceHashPath("/team/reports/tip-summary");
    return;
  }
  if (raw === "/team/breaks-overtime" || raw === "/team/breaks-overtime/") {
    replaceHashPath("/team/breaks-overtime/custom-breaks");
    return;
  }
  if (/^\/team\/breaks-overtime\/(break-rules|work-week)\/?$/.test(raw)) {
    replaceHashPath(`/team/breaks-overtime/settings/${raw.includes("work-week") ? "work-week" : "break-rules"}`);
    return;
  }
  if (raw === "/team/shift-scheduling" || raw === "/team/shift-scheduling/") {
    replaceHashPath("/team/shift-scheduling/schedule");
    return;
  }
  if (raw === "/team/clock-in" || raw === "/team/clock-in/") {
    replaceHashPath("/team/clock-in/live");
    return;
  }
  if (raw === "/team/scheduling" || raw === "/team/scheduling/") {
    replaceHashPath("/team/clock-in");
    return;
  }
  if (raw.startsWith("/team/scheduling/")) {
    if (raw.startsWith("/team/scheduling/overtime-rules")) {
      replaceHashPath("/team/breaks-overtime/overtime-rules");
      return;
    }
    requestTeamClockInRecordsTab();
    replaceHashPath("/team/clock-in/records");
    return;
  }
  if (raw === "/menu/tax-types" || raw === "/menu/tax-types/") {
    location.replace("#/menu/tax-types/settings");
    return;
  }
  if (raw === "/device-management/hardware" || raw === "/device-management/hardware/") {
    location.replace(`#${getDeviceManagementHardwareDefaultPath()}`);
    return;
  }
  if (
    raw === "/device-management/settings" ||
    raw === "/device-management/settings/" ||
    raw.startsWith("/device-management/settings/")
  ) {
    const dmSettingsGroupRedirect: Record<string, string> = {
      "device-integration-basics": "/device-management/hardware/caller-id",
      "printer-output-devices": "/device-management/hardware/printers",
      "cash-payment-terminals": "/device-management/hardware/cash-drawer",
      "client-device-binding": "/device-management/hardware/pos",
      "fiscal-bluetooth": "/device-management/hardware/fiscal",
      "emenu-device-display": "/device-management/hardware/emenu",
    };
    if (raw === "/device-management/settings" || raw === "/device-management/settings/") {
      replaceHashPath("/device-management/settings/global-default-devices");
      return;
    }
    const slug = raw.slice("/device-management/settings/".length).split("/")[0] ?? "";
    let decoded = slug;
    try {
      decoded = decodeURIComponent(slug);
    } catch {
      /* keep slug */
    }
    const key = slugifyModuleSettingsGroupKey(decoded);
    const legacyTarget = dmSettingsGroupRedirect[key];
    if (legacyTarget) {
      location.replace(`#${legacyTarget}`);
      return;
    }
    return;
  }
  const legacyDeviceManagementPaths = [
    "/device-management/overview",
    "/device-management/terminals",
    "/device-management/binding",
    "/device-management/alerts",
  ];
  for (const legacy of legacyDeviceManagementPaths) {
    if (raw === legacy || raw === `${legacy}/` || raw.startsWith(`${legacy}/`)) {
      location.replace(`#${getDeviceManagementHardwareDefaultPath()}`);
      return;
    }
  }
  if (raw === "/brand-products/seasoning-mgmt" || raw === "/brand-products/seasoning-mgmt/") {
    replaceHashPath(getBrandSeasoningMgmtDefaultPath());
    return;
  }
  if (raw === "/brand-products/tags" || raw === "/brand-products/tags/") {
    replaceHashPath(getBrandTagsMgmtDefaultPath());
    return;
  }
  if (raw === "/brand-products/recipes" || raw === "/brand-products/recipes/") {
    replaceHashPath(getBrandRecipesMgmtDefaultPath());
    return;
  }
  /* 品牌商品管理侧栏二级调整：旧路由重定向（静默改 hash，避免双次 mount） */
  const legacyBrandProducts: [string, string][] = [
    ["/brand-products/catalog", "/brand-products/product-categories"],
    ["/brand-products/categories", "/brand-products/product-categories"],
    ["/brand-products/specs", "/brand-products/spec-groups"],
    ["/brand-products/distribution", "/brand-products/products"],
    ["/brand-products/meal-groups", "/brand-products/combo-groups"],
  ];
  for (const [from, to] of legacyBrandProducts) {
    if (raw === from || raw === `${from}/`) {
      replaceHashPath(to);
      return;
    }
    if (raw.startsWith(`${from}/`)) {
      replaceHashPath(`${to}${raw.slice(from.length)}`);
      return;
    }
  }
  for (const m of NAV_MODULES) {
    if (raw === m.path || raw === `${m.path}/`) {
      if (m.defaultChildPath !== m.path) {
        location.replace(`#${m.defaultChildPath}`);
        return;
      }
    }
  }
}

function sidebarExpandStorageKey(moduleId: string): string {
  return `sidebar-nav-expanded:${moduleId}`;
}

/** 侧栏可折叠模块：显式 true/false 优先；否则当前路由在该模块下则默认展开 */
function getSidebarModuleExpanded(m: NavModule, currentPath: string): boolean {
  try {
    const v = sessionStorage.getItem(sidebarExpandStorageKey(m.id));
    if (v === "true") return true;
    if (v === "false") return false;
  } catch {
    /* ignore */
  }
  return pathBelongsToModule(currentPath, m);
}

function setSidebarModuleExpanded(moduleId: string, expanded: boolean): void {
  try {
    sessionStorage.setItem(sidebarExpandStorageKey(moduleId), expanded ? "true" : "false");
  } catch {
    /* ignore */
  }
}

/** Tab 内二级渠道按最长 path 前缀匹配 */
function getActiveChildTabPath(path: string, children: NavModule["children"]): string {
  const sorted = [...children].sort((a, b) => b.path.length - a.path.length);
  for (const c of sorted) {
    if (path === c.path || path.startsWith(`${c.path}/`)) return c.path;
  }
  return "";
}

function tertiarySidebarExpandStorageKey(groupId: string): string {
  return `tertiary-sidebar-expanded:${groupId}`;
}

/** 三级侧栏内折叠分组：显式 true/false 优先；否则当前路由在该分组下则默认展开 */
function getTertiarySidebarGroupExpanded(groupId: string, currentPath: string, defaultExpanded: boolean): boolean {
  try {
    const raw = sessionStorage.getItem(tertiarySidebarExpandStorageKey(groupId));
    if (raw === "true") return true;
    if (raw === "false") return false;
  } catch {
    /* ignore */
  }
  return defaultExpanded;
}

function setTertiarySidebarGroupExpanded(groupId: string, expanded: boolean): void {
  try {
    sessionStorage.setItem(tertiarySidebarExpandStorageKey(groupId), expanded ? "true" : "false");
  } catch {
    /* ignore */
  }
}

function getPcmSheetBrandProductsMgmtExpanded(currentPath: string): boolean {
  try {
    const raw = sessionStorage.getItem(PCM_SHEET_BP_MGMT_EXPAND_KEY);
    if (raw === "true") return true;
    if (raw === "false") return false;
  } catch {
    /* ignore */
  }
  return currentPath.startsWith("/brand-products");
}

function setPcmSheetBrandProductsMgmtExpanded(expanded: boolean): void {
  try {
    sessionStorage.setItem(PCM_SHEET_BP_MGMT_EXPAND_KEY, expanded ? "true" : "false");
  } catch {
    /* ignore */
  }
}

function getPcmSheetBrandMenuExpanded(currentPath: string): boolean {
  try {
    const raw = sessionStorage.getItem(PCM_SHEET_BRAND_MENU_EXPAND_KEY);
    if (raw === "true") return true;
    if (raw === "false") return false;
  } catch {
    /* ignore */
  }
  return currentPath.startsWith("/brand-menu");
}

function setPcmSheetBrandMenuExpanded(expanded: boolean): void {
  try {
    sessionStorage.setItem(PCM_SHEET_BRAND_MENU_EXPAND_KEY, expanded ? "true" : "false");
  } catch {
    /* ignore */
  }
}

function getPcmSheetStoreMenuExpanded(currentPath: string): boolean {
  try {
    const raw = sessionStorage.getItem(PCM_SHEET_STORE_MENU_EXPAND_KEY);
    if (raw === "true") return true;
    if (raw === "false") return false;
  } catch {
    /* ignore */
  }
  return currentPath.startsWith("/menu");
}

function setPcmSheetStoreMenuExpanded(expanded: boolean): void {
  try {
    sessionStorage.setItem(PCM_SHEET_STORE_MENU_EXPAND_KEY, expanded ? "true" : "false");
  } catch {
    /* ignore */
  }
}

function getBrandProductsSidebarChildActivePath(path: string, item: ProductCenterSidebarSubItem): string {
  if (item.id === "bp-seasoning-mgmt") return getActiveBrandSeasoningMgmtSubPath(path);
  if (item.id === "bp-tags-mgmt") return getActiveBrandTagsMgmtSubPath(path);
  if (item.id === "bp-recipes-mgmt") return getActiveBrandRecipesMgmtSubPath(path);
  return "";
}

function getStoreMenuSidebarChildActivePath(path: string, item: ProductCenterSidebarSubItem): string {
  if (item.id === "sm-tax-types") return getActiveMenuTaxSubPath(path);
  return "";
}

const TERTIARY_SIDEBAR_CHEVRON = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;

/** 商品中心下三级侧栏：扁平项 + 可选折叠分组（与主导航可折叠模块交互一致） */
function renderProductCenterTertiarySidebar(
  path: string,
  opts: {
    navClass: string;
    navAriaLabel: string;
    heading: string;
    items: ProductCenterSidebarSubItem[];
    getActiveSubPath: (p: string) => string;
    getCollapsibleChildActivePath: (p: string, item: ProductCenterSidebarSubItem) => string;
  },
): string {
  const { navClass, navAriaLabel, heading, items, getActiveSubPath, getCollapsibleChildActivePath } = opts;
  const activeSub = getActiveSubPath(path);

  const renderItem = (item: ProductCenterSidebarSubItem): string => {
    const children = item.sidebarChildren;
    if (children?.length) {
      const prefix = item.activePrefix ?? item.path;
      const inGroup = path === prefix || path.startsWith(`${prefix}/`);
      const expanded = getTertiarySidebarGroupExpanded(item.id, path, inGroup);
      const parentSelected = item.path === activeSub;
      const childrenId = `tertiary-children-${item.id}`;
      const activeChild = getCollapsibleChildActivePath(path, item);
      return `
        <li class="mb-1">
          <button type="button"
            data-tertiary-sidebar-toggle="${item.id}"
            class="flex w-full min-h-11 items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${
              parentSelected
                ? "bg-primary/10 text-primary"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            }"
            aria-expanded="${expanded}"
            aria-controls="${childrenId}"
          >
            <span class="min-w-0 flex-1 truncate">${pick(item.title, item.titleEn)}</span>
            <span class="shrink-0 text-muted-foreground transition-transform duration-200 ${expanded ? "" : "-rotate-90"}">${TERTIARY_SIDEBAR_CHEVRON}</span>
          </button>
          <ul id="${childrenId}" class="mt-1 space-y-0.5 border-l border-border ml-3 pl-2 ${expanded ? "" : "hidden"}" role="list" ${expanded ? "" : 'aria-hidden="true"'}>
            ${children
              .map((c) => {
                const selected = c.path === activeChild;
                return `
            <li>
              <a href="#${c.path}"
                class="flex min-h-9 items-center rounded-md px-2 py-1.5 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                  selected
                    ? "bg-primary/10 font-medium text-primary"
                    : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                }"
                ${selected ? 'aria-current="page"' : ""}
                tabindex="${expanded ? "0" : "-1"}"
              >${pick(c.title, c.titleEn)}</a>
            </li>`;
              })
              .join("")}
          </ul>
        </li>`;
    }

    const selected = item.path === activeSub;
    return `
        <li>
          <a href="#${item.path}"
            class="flex min-h-9 items-center rounded-md px-2.5 py-1.5 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
              selected
                ? "bg-primary/10 font-medium text-primary"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            }"
            ${selected ? 'aria-current="page"' : ""}
          >${pick(item.title, item.titleEn)}</a>
        </li>`;
  };

  return `
    <nav class="${navClass} w-52 shrink-0 border-r border-border pr-4 ${TERTIARY_SUBNAV_SCROLL_CLASSES}" aria-label="${navAriaLabel}">
      <p class="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">${heading}</p>
      <ul class="space-y-0.5">
        ${items.map(renderItem).join("")}
      </ul>
    </nav>
  `;
}

function renderBrandMenuSidebar(path: string): string {
  const pcm = NAV_MODULES.find((x) => x.id === "product-center-main")!;
  const bmChild = pcm.children.find((c) => c.id === "pcm-brand-menu")!;
  const navHeading = pick(bmChild.title, bmChild.titleEn);
  const navLabel = navHeading.replace(/"/g, "&quot;");
  const activeSub = getActiveBrandMenuSubPath(path);
  return `
    <nav class="brand-menu-subnav w-52 shrink-0 border-r border-border pr-4 ${TERTIARY_SUBNAV_SCROLL_CLASSES}" aria-label="${navLabel}">
      <p class="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">${navHeading}</p>
      <ul class="space-y-0.5">
        ${BRAND_MENU_SUBNAV.map((item) => {
          const selected = item.path === activeSub;
          return `
        <li>
          <a href="#${item.path}"
            class="flex min-h-9 items-center rounded-md px-2.5 py-1.5 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
              selected
                ? "bg-primary/10 font-medium text-primary"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            }"
            ${selected ? 'aria-current="page"' : ""}
          >${pick(item.title, item.titleEn)}</a>
        </li>`;
        }).join("")}
      </ul>
    </nav>
  `;
}

function renderStoreMenuSidebar(path: string): string {
  const pcm = NAV_MODULES.find((x) => x.id === "product-center-main")!;
  const smChild = pcm.children.find((c) => c.id === "pcm-store-mgmt")!;
  const navHeading = pick(smChild.title, smChild.titleEn);
  return renderProductCenterTertiarySidebar(path, {
    navClass: "store-menu-subnav",
    navAriaLabel: navHeading.replace(/"/g, "&quot;"),
    heading: navHeading,
    items: STORE_MENU_SUBNAV,
    getActiveSubPath: getActiveStoreMenuSubPath,
    getCollapsibleChildActivePath: getStoreMenuSidebarChildActivePath,
  });
}


const MERCHANT_SIDEBAR_LOGO = `<span class="mb-nav-logo" aria-hidden="true">
  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6a2 2 0 0 0 2 2h3zm0 0v7"/></svg>
</span>`;

function renderBrandViewSidebarIdentity(): string {
  const { brands: scopedBrands, stores: scopedStores } = getScopedFilterOptions();
  const choices = getBrandViewSwitchOptions();
  const storeCounts = getBrandViewStoreCounts(choices);
  const current = resolveDefaultAnchorBrandId() ?? readScopeFilters().brand;
  const active = choices.find((brand) => brand.merchantId === current)
    ?? scopedBrands.find((brand) => brand.value === current) ?? scopedBrands[0];
  const title = active ? ("name" in active ? active.name : active.labelZh) : t("shell.appName");
  const formatStoreCount = (count: number) => getUiLocale() === "en"
    ? `${count} ${count === 1 ? "store" : "stores"}`
    : `${count} 家门店`;
  const activeStoreCount = active
    ? formatStoreCount(storeCounts.get(current) ?? new Set(scopedStores.map(({ value }) => value).filter(Boolean)).size)
    : "";
  const brandLabel = escapeHtml(t("header.scopeBrand"));
  const caret = choices.length > 1
    ? '<svg class="merchant-sidebar-brand-caret" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>'
    : "";
  const identity = `${MERCHANT_SIDEBAR_LOGO}<span class="min-w-0 flex-1">
    <span class="flex items-center justify-between gap-2">
      <span class="merchant-sidebar-brand-title">
        <span class="merchant-sidebar-brand-label" data-sidebar-brand-label>${brandLabel}</span>
        <span class="min-w-0 truncate text-sm font-semibold tracking-tight ${SBR_TITLE}" data-sidebar-active-brand title="${escapeHtml(title)}">${escapeHtml(title)}</span>
      </span>
      ${caret}
    </span>
    ${activeStoreCount ? `<span class="merchant-sidebar-brand-count block">${escapeHtml(activeStoreCount)}</span>` : ""}
  </span>`;
  if (choices.length < 2) {
    return `<div class="merchant-sidebar-identity flex items-center gap-2 ${SBR_DIVIDER_B}">${identity}</div>`;
  }

  const nameCounts = new Map<string, number>();
  for (const brand of choices) nameCounts.set(brand.name, (nameCounts.get(brand.name) ?? 0) + 1);
  const options = choices.map((brand) => {
    const selected = brand.merchantId === current;
    const code = (nameCounts.get(brand.name) ?? 0) > 1 ? brand.bid || brand.code : "";
    return `<button type="button" data-sidebar-brand-option="${escapeHtml(brand.merchantId)}" aria-pressed="${selected}">
      <span class="merchant-sidebar-brand-option-content min-w-0 flex-1">
        <span class="merchant-sidebar-brand-title">
          <span class="merchant-sidebar-brand-label">${brandLabel}</span>
          <span class="min-w-0 truncate" title="${escapeHtml(brand.name)}">${escapeHtml(brand.name)}</span>
        </span>
        <span class="merchant-sidebar-brand-meta">
          <span class="merchant-sidebar-brand-count">${escapeHtml(formatStoreCount(storeCounts.get(brand.merchantId) ?? 0))}</span>
      ${code ? `<span class="merchant-sidebar-brand-code">${escapeHtml(code)}</span>` : ""}
        </span>
      </span>
      ${selected ? '<span class="merchant-sidebar-brand-check" aria-hidden="true">✓</span>' : ""}
    </button>`;
  }).join("");
  const label = escapeHtml(t("shell.switchBrand"));
  return `<div class="merchant-sidebar-identity merchant-sidebar-brand-switch ${SBR_DIVIDER_B}"
      data-sidebar-brand-popup data-sidebar-utility-popup>
    <button type="button" class="merchant-sidebar-brand-trigger" data-sidebar-brand-toggle data-sidebar-popup-toggle
        aria-expanded="false" aria-controls="merchant-sidebar-brand-options" aria-label="${label} · ${escapeHtml(title)} · ${escapeHtml(activeStoreCount)}">
      ${identity}
    </button>
    <div class="merchant-sidebar-brand-menu hidden" id="merchant-sidebar-brand-options"
        data-sidebar-popup-menu role="group" aria-label="${label}">${options}</div>
  </div>`;
}

function renderSidebarBrandHeader(): string {
  const showGroupSwitcher = shouldShowMerchantGroupSwitcher();
  const groups = listMPlatformGroupsForMerchantBackend();
  const activeGroupId = showGroupSwitcher ? resolveChainBrandContext()?.groupId ?? "" : "";
  const groupName = groups.find((group) => group.groupId === activeGroupId)?.name ?? t("shell.appName");
  const brandControl = renderSidebarBrandControl();
  const subtitle = showGroupSwitcher
    ? `<p class="mt-0.5 truncate text-xs text-sidebar-muted">${escapeHtml(t("shell.groupSwitchTagline"))}</p>`
    : "";
  const groupLabel = escapeHtml(t("shell.groupSwitchAria"));

  if (showGroupSwitcher && groups.length > 1) {
    const options = groups.map(({ groupId, name }) =>
      `<option value="${escapeHtml(groupId)}"${groupId === activeGroupId ? " selected" : ""}>${escapeHtml(name)}</option>`,
    ).join("");
    return `<div class="min-w-0 flex-1">
      <select id="sidebar-merchant-group-switch" data-merchant-group-switch
        class="w-full min-w-0 truncate rounded-md border border-sidebar-border bg-sidebar px-1.5 py-1 text-sm font-semibold tracking-tight text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active"
        aria-label="${groupLabel}">${options}</select>
      ${brandControl || subtitle}
    </div>`;
  }

  return `<div class="min-w-0 flex-1">
    <a href="#${APP_NAV_HOME_PATH}" class="block min-w-0 rounded-md transition-colors hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar">
      <p class="truncate text-sm font-semibold tracking-tight ${SBR_TITLE}">${escapeHtml(groupName)}</p>
      ${brandControl ? "" : subtitle}
    </a>
    ${brandControl}
  </div>`;
}

function renderSidebarBrandControl(): string {
  if (!shouldShowBrandScopeFilter() || isViewSwitchRestricted()) return "";
  const brands = getScopedFilterOptions().brands;
  if (brands.length < 2) return "";
  const scope = readScopeFilters();
  const selected = scope.brand;
  const locale = getUiLocale();
  return `<select id="scope-brand-select" data-sidebar-brand-switch class="mt-1 w-full min-w-0 truncate rounded-md border border-sidebar-border bg-sidebar px-1.5 py-1 text-xs text-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active" aria-label="${escapeHtml(t("header.scopeBrandAria"))}">
    ${brands.map(({ value, labelZh, labelEn }) => `<option value="${escapeHtml(value)}"${value === selected ? " selected" : ""}>${escapeHtml(locale === "en" ? labelEn : labelZh)}</option>`).join("")}
  </select>`;
}

function getHeaderStoreOptions(brand?: string) {
  return (brand === undefined ? getScopedFilterOptions() : getScopedFilterOptions({ brand, region: "" })).stores;
}

function bindSidebarScopeSwitchers(): void {
  const group = document.querySelector<HTMLSelectElement>("[data-merchant-group-switch]");
  group?.addEventListener("change", () => {
    const groupId = group.value;
    if (!groupId || groupId === resolveChainBrandContext()?.groupId) return;
    writeActiveMerchantGroupId(groupId);
    resetScopeFiltersForGroupChange();
    mount();
  });

  const brand = document.querySelector<HTMLSelectElement>("[data-sidebar-brand-switch]");
  brand?.addEventListener("change", () => {
    const brandId = brand.value;
    const scope = readScopeFilters();
    const stores = getHeaderStoreOptions(brandId);
    const store = stores.some((option) => option.value === scope.store) ? scope.store : stores[0]?.value ?? "";
    writeScopeFilters({ brand: brandId, region: "", store });
    document.querySelector<HTMLElement>("[data-sidebar-brand-switch]")?.focus();
  });

  const popup = document.querySelector<HTMLElement>("[data-sidebar-brand-popup]");
  if (!popup) return;
  bindSidebarPopup(popup);
  popup.querySelectorAll<HTMLButtonElement>("[data-sidebar-brand-option]").forEach((option) => {
    option.addEventListener("click", async () => {
      const brandId = option.dataset.sidebarBrandOption;
      if (!brandId || option.getAttribute("aria-pressed") === "true") return;
      const pageKey = resolvePageSaveKey(readAppHashPath());
      if (isPageSavePending(pageKey)) {
        const confirmed = await openConfirmDialog({
          title: t("shell.switchBrand"),
          message: t("shell.switchBrandPending"),
          confirmLabel: t("shell.switchBrandDiscard"),
          danger: true,
        });
        if (!confirmed) {
          popup.querySelector<HTMLElement>("[data-sidebar-brand-toggle]")?.focus();
          return;
        }
        if (!getBrandViewSwitchOptions().some((brand) => brand.merchantId === brandId)) return;
        discardPageDraft(pageKey);
        window.dispatchEvent(new CustomEvent("menusifu:page-settings-discard", { detail: { pageKey } }));
      }
      if (switchBrandView(brandId)) document.querySelector<HTMLElement>("[data-sidebar-brand-toggle]")?.focus();
    });
  });
}

function renderSidebar(): string {
  const hash = readAppHashPath();
  const sidebarNavModules = filterNavModulesByPlatformPreset(
    filterVisibleNavModules(getSidebarOrderedNavModules()),
  );
  const layoutPreset = readSidebarNavLayoutPreset();
  const { primary: primaryNavModules, more: moreNavModules } = splitSidebarNavModules(sidebarNavModules, layoutPreset);
  const moreNavExpanded = getSidebarMoreExpanded(hash, moreNavModules);
  const navSortMode = readSidebarNavSortMode();
  const customNavSortMode = navSortMode === "custom";
  const inventorySheetOpen = readInventorySecondarySheetOpen();
  const pcmSheetOpen = readProductCenterMainSecondarySheetOpen();
  const marketingSheetOpen = readMarketingSecondarySheetOpen();
  const promotionsSheetOpen = readPromotionsSecondarySheetOpen();
  const membersSheetOpen = readMembersSecondarySheetOpen();
  const giftCardsSheetOpen = readGiftCardsSecondarySheetOpen();
  const reportsSheetOpen = readReportsSecondarySheetOpen();
  const printSheetOpen = readPrintSecondarySheetOpen();
  const reservationsSheetOpen = readReservationsSecondarySheetOpen();
  const navModuleSheetsOpen = NAV_MODULES.some((m) => m.subNavPlacement === "sheet" && readNavModuleSheetOpen(m.id));
  const navObscured =
    inventorySheetOpen ||
    pcmSheetOpen ||
    marketingSheetOpen ||
    promotionsSheetOpen ||
    membersSheetOpen ||
    giftCardsSheetOpen ||
    reportsSheetOpen ||
    printSheetOpen ||
    reservationsSheetOpen ||
    navModuleSheetsOpen
      ? "opacity-40 pointer-events-none transition-opacity duration-300"
      : "transition-opacity duration-300";
  return `
    <aside id="merchant-sidebar" data-mb-navigation="b" class="flex h-full min-h-0 w-72 shrink-0 flex-col overflow-hidden border-r border-border bg-sidebar text-sidebar-foreground" aria-label="${escapeHtml(t("shell.navAside"))}">
      ${isBrandDataPerspective() ? renderBrandViewSidebarIdentity() : `<div class="flex h-14 shrink-0 items-center gap-2 ${SBR_DIVIDER_B} px-4">
        ${MERCHANT_SIDEBAR_LOGO}
        <div class="min-w-0 flex-1">${renderSidebarBrandHeader()}</div>
      </div>`}
      <div class="relative min-h-0 flex flex-1 flex-col overflow-hidden">
        <nav class="sidebar-primary-nav-scroll min-h-0 flex-1 overflow-y-auto overscroll-y-contain px-2 py-3 ${navObscured}" id="nav-tree" aria-label="${escapeHtml(t("shell.navTree"))}">
          ${renderSidebarNavModuleItems(primaryNavModules, hash, customNavSortMode)}
          ${renderSidebarMoreGroup(moreNavModules, hash, customNavSortMode, moreNavExpanded)}
        </nav>
        ${renderInventorySecondarySheet(hash, inventorySheetOpen)}
        ${renderProductCenterMainSecondarySheet(hash, pcmSheetOpen)}
        ${renderMarketingSecondarySheet(hash, marketingSheetOpen)}
        ${renderPromotionsSecondarySheet(hash, promotionsSheetOpen)}
        ${renderMembersSecondarySheet(hash, membersSheetOpen)}
        ${renderGiftCardsSecondarySheet(hash, giftCardsSheetOpen)}
        ${renderReportsSecondarySheet(hash, reportsSheetOpen)}
        ${renderPrintSecondarySheet(hash, printSheetOpen)}
        ${renderReservationsSecondarySheet(hash, reservationsSheetOpen)}
        ${renderFinanceSecondarySheet(hash, readNavModuleSheetOpen("finance-center"))}
        ${NAV_MODULES.filter((m) => m.subNavPlacement === "sheet" && m.id !== "finance-center")
          .map((m) =>
            renderNavModuleSecondarySheet(
              m,
              hash,
              readNavModuleSheetOpen(m.id),
            ),
          )
          .join("")}
      </div>
      ${renderSidebarUtilities(
        canViewMerchantServiceCenter() ? `#${MERCHANT_SERVICE_CENTER_PATH}` : undefined,
        renderSidebarMoreActions(navSortMode),
      )}
      <p class="merchant-sidebar-system-name">${escapeHtml(t("shell.merchantSystemName"))}</p>
    </aside>
  `;
}

const SIDEBAR_NAV_DRAG_GRIP = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="7" r="1.5"/><circle cx="15" cy="7" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="17" r="1.5"/><circle cx="15" cy="17" r="1.5"/></svg>`;

const SIDEBAR_NAV_MORE_ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/><circle cx="5" cy="12" r="1"/></svg>`;

function getSidebarMoreExpanded(currentPath: string, moreModules: NavModule[]): boolean {
  if (moreModules.length === 0) return false;
  const explicit = readSidebarMoreExpandedExplicit();
  if (explicit != null) return explicit;
  return moreModules.some((m) => pathBelongsToModule(currentPath, m));
}

function renderSidebarNavModuleItems(modules: NavModule[], hash: string, customSortMode: boolean): string {
  return modules
    .map((m) => {
      const html = renderModule(m, hash);
      const marked = isFutureVersionDiffNavModule(m.id)
        ? html.replace(
            `data-nav-module="${m.id}"`,
            `data-nav-module="${m.id}" data-future-version-diff`,
          )
        : html;
      return wrapSidebarNavModuleRow(marked, m.id, customSortMode);
    })
    .join("");
}

function renderSidebarMoreGroup(
  moreModules: NavModule[],
  hash: string,
  customSortMode: boolean,
  expanded: boolean,
): string {
  if (moreModules.length === 0) return "";
  const childrenId = "sidebar-nav-more-list";
  const chevron = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
  const activeInMore = moreModules.some((m) => pathBelongsToModule(hash, m));
  return `
    <div class="mt-1 border-t border-sidebar-foreground/10 pt-2 dark:border-white/10" data-sidebar-more-group>
      <button
        type="button"
        data-sidebar-more-toggle
        class="flex w-full min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${activeInMore ? SBR_ACTIVE : SBR_MUTED_ROW}"
        aria-expanded="${expanded}"
        aria-controls="${childrenId}"
        title="${escapeHtml(t("shell.navMoreToggle"))}"
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${SIDEBAR_NAV_MORE_ICON}</span>
        <span class="min-w-0 flex-1 truncate">${escapeHtml(t("shell.navMore"))}</span>
        <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${expanded ? "" : "-rotate-90"}">${chevron}</span>
      </button>
      <div
        id="${childrenId}"
        class="mt-1 space-y-0 ${expanded ? "" : "hidden"}"
        ${expanded ? "" : 'aria-hidden="true"'}
      >
        ${renderSidebarNavModuleItems(moreModules, hash, customSortMode)}
      </div>
    </div>`;
}

function wrapSidebarNavModuleRow(moduleHtml: string, moduleId: string, customSortMode: boolean): string {
  if (!customSortMode) return moduleHtml;
  const handleLabel = escapeHtml(t("shell.navSortDragHandle"));
  const inner = moduleHtml.replace(/^\s*<div class="mb-1"/, '<div class="mb-0 min-w-0 flex-1"');
  return `
    <div class="mb-1 flex items-start gap-0.5" data-nav-module-row="${moduleId}">
      <button
        type="button"
        class="sidebar-nav-drag-handle mt-0.5 flex size-9 shrink-0 cursor-grab items-center justify-center rounded-md text-sidebar-muted hover:bg-sidebar-active/10 hover:text-sidebar-foreground active:cursor-grabbing"
        draggable="true"
        data-sidebar-nav-drag-handle="${moduleId}"
        aria-label="${handleLabel}"
        title="${handleLabel}"
      >${SIDEBAR_NAV_DRAG_GRIP}</button>
      ${inner}
    </div>`;
}

function renderSidebarMoreActions(sortMode: SidebarNavSortMode): string {
  const restart = shouldShowRestartOnboardingControl()
    ? `<button type="button" data-restart-onboarding title="${escapeHtml(t("header.restartOnboardingTitle"))}">
        ${escapeHtml(t("header.restartOnboarding"))}
      </button>`
    : "";
  const assistant = shouldShowAiAssistantControl()
    ? `<button type="button" data-ai-assistant-open
        aria-expanded="${aiAssistantPanelOpen}" aria-haspopup="dialog" title="${escapeHtml(t("header.aiOpenTitle"))}">
        <span aria-hidden="true">${AI_ASSISTANT_ICON}</span>
        <span>${escapeHtml(t("header.aiShort"))}</span>
      </button>`
    : "";
  const custom = sortMode === "custom";
  return `
    ${restart || assistant ? `<div class="sidebar-more-primary">${restart}${assistant}</div>` : ""}
    <div data-sidebar-nav-footer role="group" aria-label="${escapeHtml(t("shell.navSortModeAria"))}">
      <p class="sidebar-more-label">${escapeHtml(t("shell.navSortLabel"))}</p>
      <button type="button" data-sidebar-nav-sort-mode="system" aria-pressed="${!custom}">
        <span>${escapeHtml(t("shell.navSortSystem"))}</span><span class="sidebar-more-check" aria-hidden="true">✓</span>
      </button>
      <button type="button" data-sidebar-nav-sort-mode="custom" aria-pressed="${custom}">
        <span>${escapeHtml(t("shell.navSortCustom"))}</span><span class="sidebar-more-check" aria-hidden="true">✓</span>
      </button>
      ${custom ? `<p class="sidebar-more-hint">${escapeHtml(t("shell.navSortCustomHint"))}</p>` : ""}
    </div>`;
}

function reorderSidebarNavRows(list: HTMLElement, dragId: string, targetRow: HTMLElement, clientY: number): void {
  if (dragId === targetRow.getAttribute("data-nav-module-row")) return;
  const dragEl = list.querySelector<HTMLElement>(`[data-nav-module-row="${dragId}"]`);
  if (!dragEl) return;
  const rect = targetRow.getBoundingClientRect();
  const after = clientY > rect.top + rect.height / 2;
  if (after) targetRow.after(dragEl);
  else targetRow.before(dragEl);
}

function persistSidebarNavOrderFromDom(): void {
  const nav = document.getElementById("nav-tree");
  if (!nav) return;
  const ids = [...nav.querySelectorAll<HTMLElement>("[data-nav-module-row]")]
    .map((el) => el.getAttribute("data-nav-module-row"))
    .filter((id): id is string => !!id);
  if (ids.length > 0) writeCustomNavModuleOrder(ids);
}

function bindSidebarNavSortControls(): void {
  const root = document.querySelector("[data-sidebar-nav-footer]");
  if (!root || root.getAttribute("data-sidebar-nav-footer-bound") === "1") return;
  root.setAttribute("data-sidebar-nav-footer-bound", "1");

  root.querySelectorAll<HTMLButtonElement>("[data-sidebar-nav-sort-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mode = btn.getAttribute("data-sidebar-nav-sort-mode");
      if (mode !== "system" && mode !== "custom") return;
      if (readSidebarNavSortMode() === mode) return;
      writeSidebarNavSortMode(mode);
      if (mode === "custom" && !hasSavedCustomNavModuleOrder()) {
        writeCustomNavModuleOrder(getDefaultNavModuleIds());
      }
      mount();
      document.querySelector<HTMLElement>("[data-sidebar-tools-more-toggle]")?.focus();
    });
  });
}

function bindSidebarNavDragReorder(): void {
  if (readSidebarNavSortMode() !== "custom") return;
  const nav = document.getElementById("nav-tree");
  if (!nav) return;

  let dragId = "";

  nav.addEventListener("dragstart", (e) => {
    const handle = (e.target as HTMLElement).closest("[data-sidebar-nav-drag-handle]");
    if (!handle) {
      e.preventDefault();
      return;
    }
    const row = handle.closest<HTMLElement>("[data-nav-module-row]");
    dragId = row?.getAttribute("data-nav-module-row") ?? "";
    if (!dragId) {
      e.preventDefault();
      return;
    }
    e.dataTransfer?.setData("text/plain", dragId);
    if (e.dataTransfer) e.dataTransfer.effectAllowed = "move";
    row?.classList.add("opacity-50");
  });

  nav.addEventListener("dragend", (e) => {
    const row = (e.target as HTMLElement).closest<HTMLElement>("[data-nav-module-row]");
    row?.classList.remove("opacity-50");
    dragId = "";
  });

  nav.addEventListener("dragover", (e) => {
    if (!(e.target as HTMLElement).closest("[data-nav-module-row]")) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = "move";
  });

  nav.addEventListener("drop", (e) => {
    const targetRow = (e.target as HTMLElement).closest<HTMLElement>("[data-nav-module-row]");
    const id = dragId || e.dataTransfer?.getData("text/plain") || "";
    if (!id || !targetRow) return;
    e.preventDefault();
    reorderSidebarNavRows(nav, id, targetRow, e.clientY);
    persistSidebarNavOrderFromDom();
  });
}

function renderTipsManagementSidebar(path: string): string {
  const navLabel = t("tertiaryNav.tips").replace(/"/g, "&quot;");
  const activeSub = getActiveTipsManagementSubPath(path);
  return `
    <nav class="tips-management-subnav w-52 shrink-0 border-r border-border pr-4 ${TERTIARY_SUBNAV_SCROLL_CLASSES}" aria-label="${navLabel}">
      <p class="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">${t("tertiaryNav.tips")}</p>
      <ul class="space-y-0.5">
        ${TIPS_MANAGEMENT_SUBNAV.map((item) => {
          const selected = item.path === activeSub;
          return `
        <li>
          <a href="#${item.path}"
            class="flex min-h-9 items-center rounded-md px-2.5 py-1.5 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
              selected
                ? "bg-primary/10 font-medium text-primary"
                : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
            }"
            ${selected ? 'aria-current="page"' : ""}
          >${pick(item.title, item.titleEn)}</a>
        </li>`;
        }).join("")}
      </ul>
    </nav>
  `;
}


/** 侧栏折叠模块：一级行点击仅展开/收起；子项在下方二级链接进入（顺序见 navigation.ts NAV_MODULES） */
function renderExpandableSidebarModule(m: NavModule, hash: string, expanded: boolean): string {
  const inModule = pathBelongsToModule(hash, m);
  const activeChildPath = getActiveChildTabPath(hash, m.children);
  const childrenId = `sidebar-children-${m.id}`;
  const chevron = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
  return `
    <div class="mb-1" data-nav-module="${m.id}">
      <button type="button"
        data-sidebar-toggle="${m.id}"
        class="flex w-full min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${inModule ? SBR_ACTIVE : SBR_MUTED_ROW}"
        aria-expanded="${expanded}"
        aria-controls="${childrenId}"
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${ICONS[m.icon]}</span>
        <span class="min-w-0 flex-1 truncate">${pick(m.title, m.titleEn)}</span>
        <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${expanded ? "" : "-rotate-90"}">${chevron}</span>
      </button>
      <ul id="${childrenId}" class="mt-1 space-y-0.5 border-l border-sidebar-foreground/15 dark:border-white/15 ml-4 pl-2 ${expanded ? "" : "hidden"}" role="list" ${expanded ? "" : 'aria-hidden="true"'}>
        ${m.children
          .map((c) => {
            const selected = c.path === activeChildPath;

            return `
        <li${isFutureVersionDiffSettingsNavChild(c.id) ? " data-future-version-diff" : ""}>
          <a href="#${c.path}"
            class="flex min-h-9 items-center gap-1 rounded-md px-2 py-1.5 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${
              selected ? SBR_ACTIVE_FM : SBR_MUTED_ROW
            }"
            ${selected ? 'aria-current="page"' : ""}
            tabindex="${expanded ? "0" : "-1"}"
          ><span class="min-w-0 flex-1 truncate">${pick(c.title, c.titleEn)}</span></a>
        </li>`;
          })
          .join("")}
      </ul>
    </div>`;
}

/** 侧栏：默认一级入口链向 defaultChildPath；`subNavPlacement: sidebar` 为可折叠二级 */
function renderModule(m: NavModule, hash: string): string {
  const defaultPath = m.defaultChildPath;

  if (m.id === "capital-turnover") {
    return `
    <div class="mb-1" data-nav-module="${m.id}">
      <a
        href="${CAPITAL_EXTERNAL_URL}"
        target="_blank"
        rel="noopener noreferrer"
        class="flex w-full min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${SBR_MUTED_ROW}"
        title="${escapeHtml(t("capital.newTab"))}"
        aria-label="${escapeHtml(t("capital.aria"))}"
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${ICONS[m.icon]}</span>
        <span class="min-w-0 flex-1 truncate">${pick(m.title, m.titleEn)}</span>
        <span class="shrink-0 text-xs text-sidebar-muted/90" aria-hidden="true">↗</span>
      </a>
    </div>`;
  }

  if (m.id === "product-center-main") {
    const inModule = isProductCenterMainHubPath(hash);
    const sheetOpen = readProductCenterMainSecondarySheetOpen();
    const chevron = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
    return `
    <div class="mb-1" data-nav-module="${m.id}">
      <button
        type="button"
        data-product-center-main-sidebar-open
        class="flex w-full min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${inModule ? SBR_ACTIVE : SBR_MUTED_ROW}"
        aria-expanded="${sheetOpen}"
        aria-controls="product-center-main-secondary-sheet"
        title="${escapeHtml(tf("nav.openSecondary", { name: pick(m.title, m.titleEn) }))}"
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${ICONS[m.icon]}</span>
        <span class="min-w-0 flex-1 truncate">${pick(m.title, m.titleEn)}</span>
        <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${sheetOpen ? "rotate-180" : ""}" aria-hidden="true">${chevron}</span>
      </button>
    </div>`;
  }

  if (m.id === "marketing") {
    const inModule = isMarketingHubPath(hash);
    const sheetOpen = readMarketingSecondarySheetOpen();
    const chevron = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
    return `
    <div class="mb-1" data-nav-module="${m.id}">
      <button
        type="button"
        data-marketing-sidebar-open
        class="flex w-full min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${inModule ? SBR_ACTIVE : SBR_MUTED_ROW}"
        aria-expanded="${sheetOpen}"
        aria-controls="marketing-secondary-sheet"
        title="${escapeHtml(tf("nav.openSecondary", { name: pick(m.title, m.titleEn) }))}"
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${ICONS[m.icon]}</span>
        <span class="min-w-0 flex-1 truncate">${pick(m.title, m.titleEn)}</span>
        <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${sheetOpen ? "rotate-180" : ""}" aria-hidden="true">${chevron}</span>
      </button>
    </div>`;
  }

  if (m.id === "promotions") {
    const inModule = isPromotionsHubPath(hash);
    const sheetOpen = readPromotionsSecondarySheetOpen();
    const chevron = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
    return `
    <div class="mb-1" data-nav-module="${m.id}">
      <button
        type="button"
        data-promotions-sidebar-open
        class="flex w-full min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${inModule ? SBR_ACTIVE : SBR_MUTED_ROW}"
        aria-expanded="${sheetOpen}"
        aria-controls="promotions-secondary-sheet"
        title="${escapeHtml(tf("nav.openSecondary", { name: pick(m.title, m.titleEn) }))}"
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${ICONS[m.icon]}</span>
        <span class="min-w-0 flex-1 truncate">${pick(m.title, m.titleEn)}</span>
        <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${sheetOpen ? "rotate-180" : ""}" aria-hidden="true">${chevron}</span>
      </button>
    </div>`;
  }

  if (m.id === "members") {
    const inModule = isMembersHubPath(hash);
    const sheetOpen = readMembersSecondarySheetOpen();
    const chevron = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
    return `
    <div class="mb-1" data-nav-module="${m.id}">
      <button
        type="button"
        data-members-sidebar-open
        class="flex w-full min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${inModule ? SBR_ACTIVE : SBR_MUTED_ROW}"
        aria-expanded="${sheetOpen}"
        aria-controls="members-secondary-sheet"
        title="${escapeHtml(tf("nav.openSecondary", { name: pick(m.title, m.titleEn) }))}"
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${ICONS[m.icon]}</span>
        <span class="min-w-0 flex-1 truncate">${pick(m.title, m.titleEn)}</span>
        <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${sheetOpen ? "rotate-180" : ""}" aria-hidden="true">${chevron}</span>
      </button>
    </div>`;
  }

  if (m.id === "reports-finance") {
    const inModule = isReportsCenterHubPath(hash);
    const sheetOpen = readReportsSecondarySheetOpen();
    const chevron = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
    return `
    <div class="mb-1" data-nav-module="${m.id}">
      <button
        type="button"
        data-reports-sidebar-open
        class="flex w-full min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${inModule ? SBR_ACTIVE : SBR_MUTED_ROW}"
        aria-expanded="${sheetOpen}"
        aria-controls="reports-secondary-sheet"
        title="${escapeHtml(tf("nav.openSecondary", { name: pick(m.title, m.titleEn) }))}"
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${ICONS[m.icon]}</span>
        <span class="min-w-0 flex-1 truncate">${pick(m.title, m.titleEn)}</span>
        <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${sheetOpen ? "rotate-180" : ""}" aria-hidden="true">${chevron}</span>
      </button>
    </div>`;
  }

  if (m.id === "print-templates") {
    const inModule = isPrintTemplatesHubPath(hash);
    const sheetOpen = readPrintSecondarySheetOpen();
    const chevron = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
    return `
    <div class="mb-1" data-nav-module="${m.id}">
      <button
        type="button"
        data-print-sidebar-open
        class="flex w-full min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${inModule ? SBR_ACTIVE : SBR_MUTED_ROW}"
        aria-expanded="${sheetOpen}"
        aria-controls="print-secondary-sheet"
        title="${escapeHtml(tf("nav.openSecondary", { name: pick(m.title, m.titleEn) }))}"
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${ICONS[m.icon]}</span>
        <span class="min-w-0 flex-1 truncate">${pick(m.title, m.titleEn)}</span>
        <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${sheetOpen ? "rotate-180" : ""}" aria-hidden="true">${chevron}</span>
      </button>
    </div>`;
  }

  if (m.id === "reservations") {
    const inModule = isReservationsHubPath(hash);
    const sheetOpen = readReservationsSecondarySheetOpen();
    const chevron = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
    return `
    <div class="mb-1" data-nav-module="${m.id}">
      <button
        type="button"
        data-reservations-sidebar-open
        class="flex w-full min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${inModule ? SBR_ACTIVE : SBR_MUTED_ROW}"
        aria-expanded="${sheetOpen}"
        aria-controls="reservations-secondary-sheet"
        title="${escapeHtml(tf("nav.openSecondary", { name: pick(m.title, m.titleEn) }))}"
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${ICONS[m.icon]}</span>
        <span class="min-w-0 flex-1 truncate">${pick(m.title, m.titleEn)}</span>
        <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${sheetOpen ? "rotate-180" : ""}" aria-hidden="true">${chevron}</span>
      </button>
    </div>`;
  }

  if (m.id === "gift-cards") {
    const inModule = isGiftCardsHubPath(hash);
    const sheetOpen = readGiftCardsSecondarySheetOpen();
    const chevron = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
    return `
    <div class="mb-1" data-nav-module="${m.id}">
      <button
        type="button"
        data-gift-cards-sidebar-open
        class="flex w-full min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${inModule ? SBR_ACTIVE : SBR_MUTED_ROW}"
        aria-expanded="${sheetOpen}"
        aria-controls="gift-cards-secondary-sheet"
        title="${escapeHtml(tf("nav.openSecondary", { name: pick(m.title, m.titleEn) }))}"
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${ICONS[m.icon]}</span>
        <span class="min-w-0 flex-1 truncate">${pick(m.title, m.titleEn)}</span>
        <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${sheetOpen ? "rotate-180" : ""}" aria-hidden="true">${chevron}</span>
      </button>
    </div>`;
  }

  if (m.id === "inventory-ordering") {
    const inModule = pathBelongsToModule(hash, m);
    const sheetOpen = readInventorySecondarySheetOpen();
    const chevron = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
    return `
    <div class="mb-1" data-nav-module="${m.id}">
      <button
        type="button"
        data-inventory-sidebar-open
        class="flex w-full min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${inModule ? SBR_ACTIVE : SBR_MUTED_ROW}"
        aria-expanded="${sheetOpen}"
        aria-controls="inventory-secondary-sheet"
        title="${escapeHtml(tf("nav.openSecondary", { name: pick(m.title, m.titleEn) }))}"
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${ICONS[m.icon]}</span>
        <span class="min-w-0 flex-1 truncate">${pick(m.title, m.titleEn)}</span>
        <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${sheetOpen ? "rotate-180" : ""}" aria-hidden="true">${chevron}</span>
      </button>
    </div>`;
  }

  if (m.subNavPlacement === "sheet") {
    const inModule = pathBelongsToModule(hash, m);
    const sheetOpen = readNavModuleSheetOpen(m.id);
    const sheetDomId = `${m.id}-secondary-sheet`;
    const chevron = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>`;
    return `
    <div class="mb-1" data-nav-module="${m.id}">
      <button
        type="button"
        data-nav-module-sheet-sidebar-open="${m.id}"
        class="flex w-full min-h-11 items-center gap-2 rounded-lg px-3 py-2 text-left text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${inModule ? SBR_ACTIVE : SBR_MUTED_ROW}"
        aria-expanded="${sheetOpen}"
        aria-controls="${sheetDomId}"
        title="${escapeHtml(tf("nav.openSecondary", { name: pick(m.title, m.titleEn) }))}"
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${ICONS[m.icon]}</span>
        <span class="min-w-0 flex-1 truncate">${pick(m.title, m.titleEn)}</span>
        <span class="shrink-0 text-sidebar-muted transition-transform duration-200 ${sheetOpen ? "rotate-180" : ""}" aria-hidden="true">${chevron}</span>
      </button>
    </div>`;
  }

  if (m.subNavPlacement === "sidebar") {
    const expanded = getSidebarModuleExpanded(m, hash);
    return renderExpandableSidebarModule(m, hash, expanded);
  }

  return `
    <div class="mb-1" data-nav-module="${m.id}">
      <a href="#${defaultPath}"
        class="flex w-full min-h-11 items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-active focus-visible:ring-offset-2 focus-visible:ring-offset-sidebar ${pathBelongsToModule(hash, m) ? SBR_ACTIVE : SBR_MUTED_ROW}"
        ${pathBelongsToModule(hash, m) ? 'aria-current="page"' : ""}
      >
        <span class="text-sidebar-active shrink-0 [&>svg]:block" aria-hidden="true">${ICONS[m.icon]}</span>
        <span class="min-w-0 flex-1 truncate">${pick(m.title, m.titleEn)}</span>
      </a>
    </div>`;
}

/** 滑层「设置」页：无归类条目的 hub（评价中心、品牌设置等） */
const MODULE_HUB_SETTINGS_EMPTY_PATHS = new Set([
  "/reviews/settings",
  "/brand/settings",
  "/dashboard/settings",
]);

type ModuleSettingsGroup = ReturnType<typeof groupCatalogItemsByCategory>[number];

function buildModuleSettingsGroupsForPreset(
  catalog: ModuleSettingCatalogHub,
  lineId?: FohLineNavId | null,
): ModuleSettingsGroup[] {
  const rawItems = catalog.settingsPath === "/transactions/settings"
    ? filterCardFeesCatalogItemsForDualPricing(settingsCategoryItems(catalog)) : settingsCategoryItems(catalog);
  const items = filterModuleSettingItemsForProductVersion(rawItems);
  const base = lineId
    ? getFohLineViewGroups(catalog, lineId)
    : groupCatalogItemsByCategory(items, catalog.groupOrder);
  const filtered = filterModuleSettingGroupsForProductVersion(
    filterModuleSettingsGroupsForPreset(catalog.settingsPath, base, lineId ?? null),
  );
  return settingsCategoryViewGroups(catalog, readAppHashPath(), filtered);
}
const moduleSettingsScrollTopByBasePath = new Map<string, number>();
/** 设置页左侧二级导航列滚动位置（按 hub settingsPath 记忆，避免点击后重渲染回顶） */
const moduleSettingsSubnavScrollTopByBasePath = new Map<string, number>();
/** 滚动联动二级导航：避免与程序化 scroll 争抢高亮 */
let moduleSettingsScrollSpyActiveKey: string | null | undefined;
let moduleSettingsScrollSpyPausedUntil = 0;
/** remount 后跳过一次「滚到当前分组」，用于双重定价模拟等操作保持视口 */
let skipNextModuleSettingsCategoryScroll = false;

const MODULE_SETTINGS_SUBNAV_LINK_BASE =
  "flex min-h-9 items-center rounded-md px-2.5 py-1.5 text-sm transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";
const MODULE_SETTINGS_SUBNAV_LINK_NESTED = "pl-4";
const MODULE_SETTINGS_SUBNAV_LINK_SELECTED = "bg-primary/10 font-medium text-primary";
const MODULE_SETTINGS_SUBNAV_LINK_IDLE = "text-muted-foreground hover:bg-muted/60 hover:text-foreground";
const MODULE_SETTINGS_SUBNAV_SECTION_HEADING =
  "px-2.5 pb-1 text-sm font-semibold tracking-tight text-foreground";

/** 设置侧栏分类文案：去掉末尾冗余「设置」（顶栏「设置」与主区卡片标题保持原样） */
function formatModuleSettingsSubnavLabel(label: string): string {
  if (label.endsWith("设置") && label.length > 2) return label.slice(0, -2);
  return label;
}

function isModuleHubSettingsCatalogPath(path: string): boolean {
  if (orderPresetSeq(path)) return true;
  if (isStoreInformationPage(path)) return true;
  if (path === "/settings/overview") return false;
  if (isPlatformPresetPath(path)) return false;
  if (path === "/menu/tax-types/settings") return false;
  if (isFohBrandMenuPath(path)) return false;
  const catalog = getModuleSettingsCatalog(path);
  if (catalog) {
    return path === catalog.settingsPath || path.startsWith(`${catalog.settingsPath}/`);
  }
  return MODULE_HUB_SETTINGS_EMPTY_PATHS.has(path);
}

function moduleSettingsCategoryDomId(groupKey: string): string {
  return `module-settings-cat-${slugifyModuleSettingsGroupKey(groupKey)}`;
}

/** 仅当 URL 含归类 slug 时高亮二级导航（根路径 `/…/settings` 不高亮） */
function getModuleSettingsCategorySlugFromPath(path: string, settingsPath: string): string {
  if (!path.startsWith(`${settingsPath}/`)) return "";
  const raw = path.slice(settingsPath.length + 1).split("/")[0] ?? "";
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

function getModuleSettingsActiveGroup(
  path: string,
  settingsPath: string,
  groups: ModuleSettingsGroup[],
): ModuleSettingsGroup | undefined {
  if (groups.length === 0 || path === settingsPath) return undefined;
  const slug = getModuleSettingsCategorySlugFromPath(path, settingsPath);
  if (!slug) return undefined;
  return groups.find((g) => slugifyModuleSettingsGroupKey(g.groupKey) === slugifyModuleSettingsGroupKey(slug));
}

function pauseModuleSettingsScrollSpy(ms = 480): void {
  moduleSettingsScrollSpyPausedUntil = Date.now() + ms;
}

function isModuleSettingsScrollSpyPaused(): boolean {
  return Date.now() < moduleSettingsScrollSpyPausedUntil;
}

function resolveModuleSettingsActiveGroupFromScroll(
  scrollHost: HTMLElement,
  groups: ModuleSettingsGroup[],
): ModuleSettingsGroup | undefined {
  if (groups.length === 0) return undefined;

  const nearBottom =
    scrollHost.scrollTop + scrollHost.clientHeight >= scrollHost.scrollHeight - 8;
  if (nearBottom) {
    return groups[groups.length - 1];
  }

  const hostRect = scrollHost.getBoundingClientRect();
  const activationY = hostRect.top + 20;
  let active: ModuleSettingsGroup | undefined;
  for (const group of groups) {
    const el = document.getElementById(moduleSettingsCategoryDomId(group.groupKey));
    if (!el) continue;
    if (el.getBoundingClientRect().top <= activationY) {
      active = group;
    } else if (active) {
      break;
    }
  }
  return active;
}

function setModuleSettingsSubnavActiveGroup(groupKey: string | null): void {
  document
    .querySelectorAll<HTMLAnchorElement>(".module-settings-subnav a[data-module-settings-group-key]")
    .forEach((link) => {
      const key = link.dataset.moduleSettingsGroupKey ?? "";
      const selected = groupKey !== null && key === groupKey;
      const nested = link.dataset.moduleSettingsSubnavNested === "1";
      link.className = `${MODULE_SETTINGS_SUBNAV_LINK_BASE} ${nested ? MODULE_SETTINGS_SUBNAV_LINK_NESTED : ""} ${
        selected ? MODULE_SETTINGS_SUBNAV_LINK_SELECTED : MODULE_SETTINGS_SUBNAV_LINK_IDLE
      }`;
      if (selected) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
}

function syncModuleSettingsScrollSpy(
  scrollHost: HTMLElement,
  catalog: ModuleSettingCatalogHub,
  groups: ModuleSettingsGroup[],
  byLineId?: FohLineNavId | null,
): void {
  if (isModuleSettingsScrollSpyPaused()) return;

  const active = resolveModuleSettingsActiveGroupFromScroll(scrollHost, groups);
  const groupKey = active?.groupKey ?? null;
  if (moduleSettingsScrollSpyActiveKey === groupKey) return;

  moduleSettingsScrollSpyActiveKey = groupKey;
  setModuleSettingsSubnavActiveGroup(groupKey);

  const nextPath =
    byLineId && groupKey
      ? getFohSettingsByLineCategoryPath(byLineId, groupKey)
      : byLineId
        ? getFohSettingsByLinePath(byLineId)
        : groupKey
          ? getModuleSettingsCategoryPath(catalog.settingsPath, groupKey)
          : catalog.settingsPath;
  replaceHashPath(nextPath);
}

function bindModuleSettingsScrollSpy(): void {
  if (orderPresetSeq(readAppHashPath())) return;
  if (isStoreInformationPage(readAppHashPath()) && !readAppHashPath().startsWith("/stores/settings")) return;
  moduleSettingsScrollSpyActiveKey = undefined;

  const scrollHost = document.querySelector<HTMLElement>(".module-settings-scroll-host");
  if (!scrollHost) return;

  const path = readAppHashPath();
  const catalog = getModuleSettingsCatalog(path);
  if (!catalog) return;

  const byLineId = isFohSettingsByLinePath(path) ? getFohSettingsByLineId(path) : null;
  const groups: ModuleSettingsGroup[] = byLineId
    ? buildModuleSettingsGroupsForPreset(catalog, byLineId)
    : buildModuleSettingsGroupsForPreset(catalog);
  if (groups.length === 0) return;

  const fromPath = byLineId
    ? getFohSettingsByLineActiveGroup(path, byLineId, groups)
    : getModuleSettingsActiveGroup(path, catalog.settingsPath, groups);
  moduleSettingsScrollSpyActiveKey = fromPath?.groupKey ?? null;

  const onScroll = (): void => {
    syncModuleSettingsScrollSpy(scrollHost, catalog, groups, byLineId);
  };

  let scrollRaf = 0;
  scrollHost.addEventListener(
    "scroll",
    () => {
      if (scrollRaf) return;
      scrollRaf = requestAnimationFrame(() => {
        scrollRaf = 0;
        onScroll();
      });
    },
    { passive: true },
  );
  scrollHost.addEventListener("scrollend", onScroll);
  onScroll();
}

function scrollToModuleSettingsCategory(groupKey: string): void {
  pauseModuleSettingsScrollSpy(600);
  const targetId = moduleSettingsCategoryDomId(groupKey);
  const run = (): void => {
    const el = document.getElementById(targetId);
    if (!el) return;
    const scrollHost = el.closest(".module-settings-scroll-host") as HTMLElement | null;
    if (scrollHost) {
      const hostRect = scrollHost.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      const nextTop = scrollHost.scrollTop + (elRect.top - hostRect.top) - 12;
      scrollHost.scrollTo({ top: Math.max(0, nextTop), behavior: "smooth" });
      return;
    }
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  requestAnimationFrame(() => requestAnimationFrame(run));
}

function scrollToModuleSettingsCategoryFromPath(path: string): void {
  const catalog = getModuleSettingsCatalog(path);
  if (!catalog) return;
  const byLineId = isFohSettingsByLinePath(path) ? getFohSettingsByLineId(path) : null;
  const groups = byLineId
    ? buildModuleSettingsGroupsForPreset(catalog, byLineId)
    : buildModuleSettingsGroupsForPreset(catalog);
  const active = byLineId
    ? getFohSettingsByLineActiveGroup(path, byLineId, groups)
    : getModuleSettingsActiveGroup(path, catalog.settingsPath, groups);
  if (!active) return;
  scrollToModuleSettingsCategory(active.groupKey);
}

function rememberModuleSettingsScroll(settingsPath: string, scrollTop: number): void {
  moduleSettingsScrollTopByBasePath.set(settingsPath, Math.max(0, Math.floor(scrollTop)));
}

/** 记住当前设置主区滚动后再 remount，且不触发分组定位动画 */
function remountModuleSettingsPreservingScroll(): void {
  const path = readAppHashPath();
  const catalog = getModuleSettingsCatalog(path);
  const scrollHost = document.querySelector<HTMLElement>(".module-settings-scroll-host");
  if (catalog && scrollHost) {
    rememberModuleSettingsScroll(catalog.settingsPath, scrollHost.scrollTop);
  }
  const subnav = document.querySelector<HTMLElement>(".module-settings-subnav");
  if (catalog && subnav) {
    rememberModuleSettingsSubnavScroll(catalog.settingsPath, subnav.scrollTop);
  }
  skipNextModuleSettingsCategoryScroll = true;
  pauseModuleSettingsScrollSpy(800);
  mount();
}

function restoreModuleSettingsScroll(path: string): void {
  const catalog = getModuleSettingsCatalog(path);
  if (!catalog) return;
  const remembered = moduleSettingsScrollTopByBasePath.get(catalog.settingsPath);
  if (typeof remembered !== "number") return;
  const host = document.querySelector<HTMLElement>(".module-settings-scroll-host");
  if (!host) return;
  const maxScroll = Math.max(0, host.scrollHeight - host.clientHeight);
  host.scrollTop = Math.min(remembered, maxScroll);
}

function rememberModuleSettingsSubnavScroll(settingsPath: string, scrollTop: number): void {
  moduleSettingsSubnavScrollTopByBasePath.set(settingsPath, Math.max(0, Math.floor(scrollTop)));
}

function restoreModuleSettingsSubnavScroll(path: string): void {
  const catalog = getModuleSettingsCatalog(path);
  if (!catalog) return;
  const remembered = moduleSettingsSubnavScrollTopByBasePath.get(catalog.settingsPath);
  if (typeof remembered !== "number") return;
  const run = (): void => {
    const nav = document.querySelector<HTMLElement>(".module-settings-subnav");
    if (!nav) return;
    const maxScroll = Math.max(0, nav.scrollHeight - nav.clientHeight);
    nav.scrollTop = Math.min(remembered, maxScroll);
  };
  requestAnimationFrame(() => requestAnimationFrame(run));
}

function bindModuleSettingsSubnavScrollMemory(): void {
  const nav = document.querySelector<HTMLElement>(".module-settings-subnav");
  if (!nav || nav.dataset.subnavScrollBound === "1") return;
  nav.dataset.subnavScrollBound = "1";
  const path = readAppHashPath();
  const catalog = getModuleSettingsCatalog(path);
  if (!catalog) return;
  nav.addEventListener(
    "scroll",
    () => {
      rememberModuleSettingsSubnavScroll(catalog.settingsPath, nav.scrollTop);
    },
    { passive: true },
  );
}

function bindModuleSettingsCategoryNav(): void {
  document.querySelectorAll<HTMLAnchorElement>(".module-settings-subnav a[href^='#']").forEach((link) => {
    link.addEventListener("click", () => {
      pauseModuleSettingsScrollSpy(600);
      const href = link.getAttribute("href")?.slice(1);
      if (!href) return;
      const catalog = getModuleSettingsCatalog(href);
      if (!catalog) return;
      const subnav = document.querySelector<HTMLElement>(".module-settings-subnav");
      if (subnav) {
        rememberModuleSettingsSubnavScroll(catalog.settingsPath, subnav.scrollTop);
      }
      const scrollHost = document.querySelector<HTMLElement>(".module-settings-scroll-host");
      if (scrollHost) {
        rememberModuleSettingsScroll(catalog.settingsPath, scrollHost.scrollTop);
      }
      const byLineId = isFohSettingsByLinePath(href) ? getFohSettingsByLineId(href) : null;
      const groups = byLineId
        ? buildModuleSettingsGroupsForPreset(catalog, byLineId)
        : buildModuleSettingsGroupsForPreset(catalog);
      const active = byLineId
        ? getFohSettingsByLineActiveGroup(href, byLineId, groups)
        : getModuleSettingsActiveGroup(href, catalog.settingsPath, groups);
      if (!active) return;
      window.setTimeout(() => scrollToModuleSettingsCategory(active.groupKey), 0);
    });
  });
}

function renderModuleSettingsSubnavGroupLink(
  settingsPath: string,
  group: ModuleSettingsGroup,
  selected: boolean,
  nested = false,
): string {
  const href = getModuleSettingsCategoryPath(settingsPath, group.groupKey);
  const navLabel = formatModuleSettingsSubnavLabel(group.groupTitle);
  const futureDiff = isFutureVersionDiffModuleSettingGroupKey(group.groupKey);
  return `
              <li${futureDiff ? " data-future-version-diff" : ""}>
                <a href="#${href}"
                  data-module-settings-group-key="${escapeHtml(group.groupKey)}"
                  ${nested ? 'data-module-settings-subnav-nested="1"' : ""}
                  class="${MODULE_SETTINGS_SUBNAV_LINK_BASE} ${nested ? MODULE_SETTINGS_SUBNAV_LINK_NESTED : ""} ${
                    selected ? MODULE_SETTINGS_SUBNAV_LINK_SELECTED : MODULE_SETTINGS_SUBNAV_LINK_IDLE
                  }"
                  ${selected ? 'aria-current="page"' : ""}
                >
                  <span class="min-w-0 flex-1 truncate">${escapeHtml(navLabel)}</span>
                  <span class="ml-2 shrink-0 text-xs tabular-nums text-muted-foreground">${group.items.length}</span>
                </a>
              </li>`;
}

function renderModuleSettingsSubnavList(
  catalog: ModuleSettingCatalogHub,
  groups: ModuleSettingsGroup[],
  activeGroup: ModuleSettingsGroup | undefined,
): string {
  const groupByKey = new Map(groups.map((g) => [g.groupKey, g]));
  const renderLink = (group: ModuleSettingsGroup, nested = false) =>
    renderModuleSettingsSubnavGroupLink(
      catalog.settingsPath,
      group,
      activeGroup?.groupKey === group.groupKey,
      nested,
    );

  if (catalog.settingsPath === "/orders/settings" || !catalog.groupNavSections?.length) {
    return groups.map((group) => renderLink(group)).join("");
  }

  const rendered = new Set<string>();
  const parts: string[] = [];

  for (let i = 0; i < catalog.groupNavSections.length; i++) {
    const section = catalog.groupNavSections[i];
    if (i > 0) {
      parts.push(
        `<li aria-hidden="true" class="my-2 list-none border-t border-border" role="presentation"></li>`,
      );
    }
    const sectionLabel = formatModuleSettingsSubnavLabel(t(section.labelKey as MessageKey));
    parts.push(`
              <li class="list-none ${i > 0 ? "pt-2" : "pt-0.5"} pb-0.5" role="presentation">
                <p class="${MODULE_SETTINGS_SUBNAV_SECTION_HEADING}">${escapeHtml(sectionLabel)}</p>
              </li>`);
    for (const key of section.groupKeys) {
      const group = groupByKey.get(key);
      if (!group || rendered.has(key)) continue;
      rendered.add(key);
      parts.push(renderLink(group, true));
    }
  }

  for (const group of groups) {
    if (!rendered.has(group.groupKey)) {
      parts.push(renderLink(group));
    }
  }

  return parts.join("");
}

function renderModuleHubSettingsCategorySidebar(path: string, pageTitle: string): string {
  if (isStoreInformationPage(path) || !hasModuleSettingsCategorySidebar(path)) return "";
  const catalog = getModuleSettingsCatalog(path);
  if (!catalog || catalog.items.length === 0) return "";
  const groups = buildModuleSettingsGroupsForPreset(catalog);
  const activeGroup = getModuleSettingsActiveGroup(path, catalog.settingsPath, groups);
  return `
    <nav class="module-settings-subnav w-56 shrink-0 border-r border-border pr-4 ${TERTIARY_SUBNAV_SCROLL_CLASSES}" aria-label="${escapeHtml(pageTitle)}">
      <ul class="space-y-0.5" role="list">
        ${renderModuleSettingsSubnavList(catalog, groups, activeGroup)}
      </ul>
    </nav>
  `;
}

function renderFohByLineSettingsSubnavGroupLink(
  lineId: FohLineNavId,
  group: FohLineViewGroup,
  selected: boolean,
  nested = false,
): string {
  const href = getFohSettingsByLineCategoryPath(lineId, group.groupKey);
  const navLabel = formatModuleSettingsSubnavLabel(group.groupTitle);
  const futureDiff = isFutureVersionDiffModuleSettingGroupKey(group.groupKey);
  return `
              <li${futureDiff ? " data-future-version-diff" : ""}>
                <a href="#${href}"
                  data-module-settings-group-key="${escapeHtml(group.groupKey)}"
                  ${nested ? 'data-module-settings-subnav-nested="1"' : ""}
                  class="${MODULE_SETTINGS_SUBNAV_LINK_BASE} ${nested ? MODULE_SETTINGS_SUBNAV_LINK_NESTED : ""} ${
                    selected ? MODULE_SETTINGS_SUBNAV_LINK_SELECTED : MODULE_SETTINGS_SUBNAV_LINK_IDLE
                  }"
                  ${selected ? 'aria-current="page"' : ""}
                >
                  <span class="min-w-0 flex-1 truncate">${escapeHtml(navLabel)}</span>
                  <span class="ml-2 shrink-0 text-xs tabular-nums text-muted-foreground">${group.items.length}</span>
                </a>
              </li>`;
}

function renderFohByLineSettingsSubnavList(
  catalog: ModuleSettingCatalogHub,
  lineId: FohLineNavId,
  groups: FohLineViewGroup[],
  activeGroup: FohLineViewGroup | undefined,
): string {
  const groupByKey = new Map(groups.map((g) => [g.groupKey, g]));
  const renderLink = (group: FohLineViewGroup, nested = false) =>
    renderFohByLineSettingsSubnavGroupLink(
      lineId,
      group,
      activeGroup?.groupKey === group.groupKey,
      nested,
    );

  if (!catalog.groupNavSections?.length) {
    return groups.map((group) => renderLink(group)).join("");
  }

  const rendered = new Set<string>();
  const parts: string[] = [];

  for (let i = 0; i < catalog.groupNavSections.length; i++) {
    const section = catalog.groupNavSections[i];
    if (i > 0) {
      parts.push(
        `<li aria-hidden="true" class="my-2 list-none border-t border-border" role="presentation"></li>`,
      );
    }
    const sectionLabel = formatModuleSettingsSubnavLabel(t(section.labelKey as MessageKey));
    parts.push(`
              <li class="list-none ${i > 0 ? "pt-2" : "pt-0.5"} pb-0.5" role="presentation">
                <p class="${MODULE_SETTINGS_SUBNAV_SECTION_HEADING}">${escapeHtml(sectionLabel)}</p>
              </li>`);
    for (const key of section.groupKeys) {
      const group = groupByKey.get(key);
      if (!group || rendered.has(key)) continue;
      rendered.add(key);
      parts.push(renderLink(group, true));
    }
  }

  for (const group of groups) {
    if (!rendered.has(group.groupKey)) {
      parts.push(renderLink(group));
    }
  }

  return parts.join("");
}

function renderFohSettingsByLineGroupSubnav(
  path: string,
  catalog: ModuleSettingCatalogHub,
  lineId: FohLineNavId,
): string {
  const groups = buildModuleSettingsGroupsForPreset(catalog, lineId);
  if (groups.length === 0) return "";
  const activeGroup = getFohSettingsByLineActiveGroup(path, lineId, groups);
  const ariaLabel = tf("moduleSettings.fohView.byLineGroupNavAria", {
    line: fohLineNavLabel(lineId),
  });
  return `
    <nav class="foh-by-line-group-subnav module-settings-subnav w-52 shrink-0 border-r border-border pr-4 ${TERTIARY_SUBNAV_SCROLL_CLASSES}" aria-label="${escapeHtml(ariaLabel)}">
      <ul class="space-y-0.5" role="list">
        ${renderFohByLineSettingsSubnavList(catalog, lineId, groups, activeGroup)}
      </ul>
    </nav>`;
}

function renderFohSettingsByLineGroupedPage(lineId: FohLineNavId, groups: FohLineViewGroup[]): string {
  const count = groups.reduce((n, g) => n + g.items.length, 0);
  const sections = groups
    .map((group) => {
      const sectionId = moduleSettingsCategoryDomId(group.groupKey);
      const rows = renderFohByLineGroupRowsHtml(group.items, lineId);
      return `
      <section
        id="${sectionId}"
        class="module-settings-category-card scroll-mt-4 rounded-xl border border-border bg-card shadow-sm"
        aria-label="${escapeHtml(tf("moduleSettings.categoryAria", { category: group.groupTitle }))}"
      >
        <div class="flex items-baseline justify-between gap-3 border-b border-border px-4 py-3">
          <h3 class="text-sm font-semibold text-card-foreground">${escapeHtml(group.groupTitle)}</h3>
          <span class="shrink-0 text-xs tabular-nums text-muted-foreground">${group.items.length}</span>
        </div>
        <ul class="m-0 list-none divide-y divide-border p-0" role="list">${rows}</ul>
      </section>`;
    })
    .join("");
  return `
    <div class="module-settings-main space-y-4">
      ${renderFohSettingsByLineIntroCard(lineId, count)}
      <div class="flex flex-col gap-4">${sections}</div>
    </div>`;
}

function renderFohHubSettingsLayout(
  path: string,
  pageTitle: string,
  tertiaryRowClass: string,
  tertiaryMainClass: string,
): string {
  const catalog = getModuleSettingsCatalog(path);
  if (!catalog || catalog.items.length === 0) {
    return renderFohSettingsViewModeBar(path);
  }
  const viewBar = renderFohSettingsViewModeBar(path);
  if (isFohSettingsByLinePath(path)) {
    const lineId = getFohSettingsByLineId(path) ?? readFohSettingsLastLineId();
    const groups = buildModuleSettingsGroupsForPreset(catalog, lineId);
    const main = renderFohSettingsByLineGroupedPage(lineId, groups);
    const lineSidebar = renderFohSettingsByLineSidebar(path, catalog, pageTitle);
    const groupSubnav = renderFohSettingsByLineGroupSubnav(path, catalog, lineId);
    const saveBar = renderPageSaveBar(path);
    return `${viewBar}<div class="${tertiaryRowClass}">
      ${lineSidebar}
      <div class="flex min-h-0 min-w-0 flex-1 flex-col gap-4 overflow-hidden sm:flex-row sm:items-stretch">
        ${groupSubnav}
        <div class="${tertiaryMainClass} flex min-h-0 min-w-0 flex-1 flex-col">
          <div class="module-settings-scroll-host min-h-0 flex-1 overflow-y-auto" data-foh-by-line-view="${escapeHtml(lineId)}">${main}</div>
          ${saveBar}
        </div>
      </div>
    </div>`;
  }
  return `${viewBar}<div class="${tertiaryRowClass}">
    ${renderModuleHubSettingsCategorySidebar(path, pageTitle)}
    <div class="${tertiaryMainClass} flex min-h-0 flex-col">
      <div class="module-settings-scroll-host min-h-0 flex-1 overflow-y-auto">
        ${renderModuleHubSettingsPage(path, pageTitle)}
      </div>
      ${renderPageSaveBar(path)}
    </div>
  </div>`;
}

function renderModuleSettingRowsHtml(items: ModuleSettingCatalogItem[]): string {
  return items
    .map((item) => {
      let html = renderModuleSettingRow(item);
      if ([417, 418, 433, 582].includes(item.seq)) {
        html = html.replace('<li ', `<li id="${escapeHtml(item.id)}" `);
      }
      if (!isFutureVersionDiffModuleSettingSeq(item.seq)) return html;
      if (html.includes("data-future-version-diff")) return html;
      return html.replace(
        `data-module-setting-row-seq="${item.seq}"`,
        `data-module-setting-row-seq="${item.seq}" data-future-version-diff`,
      );
    })
    .filter((html) => html.trim() !== "")
    .join("");
}

function renderFohByLineGroupRowsHtml(
  items: ModuleSettingCatalogItem[],
  lineId: FohLineNavId,
): string {
  setFohByLineRenderContext(lineId);
  try {
    return renderModuleSettingRowsHtml(items);
  } finally {
    setFohByLineRenderContext(null);
  }
}

function runFohByLineToggleSideEffects(seq: number, next: boolean): void {
  if (isGuestDishDetailDisplaySeq(seq)) setGuestDishDetailPanelVisible(next);
  if (isGuestDiningDurationSeq(seq)) {
    setGuestDiningDurationPanelVisible(seq, next);
    refreshGuestDiningDurationLimitDependencies();
  }
  if (isWaitTimeDisplayToggleSeq(seq)) {
    setModuleSettingNestedPanelVisible(seq, next);
  } else if (isModuleSettingNestedParentSeq(seq)) {
    setModuleSettingNestedPanelVisible(seq, next);
  }
  if (isPosMenuUiLayoutLinesSeq(seq)) {
    if (next) ensurePosMenuUiLayoutLinesDefault(seq);
    setPosMenuUiLayoutLinesPanelVisible(seq, next);
  }
  if (isDefaultMainScreenSeq(seq)) {
    if (next) ensureDefaultMainScreenLinesDefault();
    setDefaultMainScreenPanelVisible(next);
  }
  if (isGuestEmenuProModeSeq(seq)) {
    if (next) ensureGuestEmenuProModeLinesDefault();
    setGuestEmenuProModePanelVisible(next);
  }
  if (isHotpotHalfSurchargeSeq(seq)) setHotpotHalfSurchargePanelVisible(next);
  if (isHotpotBaseOrderModeSeq(seq)) setHotpotBaseOrderModePanelVisible(next);
  if (isOrderDisplaySeatSeq(seq)) setOrderDisplaySeatPanelVisible(next);
  if (isTablesideServiceCallToggleSeq(seq)) {
    if (next) ensureTablesideServiceCallLinesDefault(seq);
    setTablesideServiceCallPanelVisible(seq, next);
  }
  if (isPosSessionSecurityToggleSeq(seq)) setPosSessionSecurityPanelVisible(seq, next);
  if (isClearTableButtonSeq(seq)) {
    if (next) ensureClearTableButtonLinesDefault();
    syncClearTableButtonLinesWithMaster(next);
    setClearTableButtonPanelVisible(seq, next);
  }
  if (isStaffOrderAlertSeq(seq)) {
    setStaffOrderAlertPanelVisible(seq, next);
  }
}

function renderTeamEmbeddedSettingsSuffix(
  seqs: readonly number[],
  embedKey: string,
  description?: string,
): string {
  const items = getTeamSettingItemsBySeqs(seqs);
  if (items.length === 0) return "";
  return renderTeamSettingsEmbedSection({
    embedKey,
    description,
    rowsHtml: renderModuleSettingRowsHtml(items),
  });
}

function renderTeamShiftSchedulingPageWithSettings(): string {
  const items = getTeamSettingItemsBySeqs(TEAM_SHIFT_SCHEDULING_SETTING_SEQS);
  const rulesPanel = renderTeamSettingsTabPanel({
    description: "控制打卡是否必须匹配当日排班；与员工打卡页联动。",
    rowsHtml: renderModuleSettingRowsHtml(items),
  });
  return wrapPageWithSaveBar("/team/shift-scheduling", renderTeamShiftSchedulingPage(rulesPanel));
}

function renderTeamBreaksOvertimePageWithSettings(path: string): string {
  const breakRulesItems = getTeamSettingItemsBySeqs(TEAM_BREAKS_OVERTIME_BREAK_RULES_SETTING_SEQS);
  const paidBreakRowsHtml = renderModuleSettingRowsHtml(breakRulesItems);
  const page = renderTeamBreaksOvertimePage(path, paidBreakRowsHtml);
  const bar = renderPageSaveBar(path);
  // 保持内容独立滚动、保存栏固定；三个子页面共享原保存桶。
  if (!bar) return page;
  return `<div class="flex min-h-0 flex-1 flex-col overflow-hidden">
    ${page}
    ${bar}
  </div>`;
}

function renderTeamClockInRulesSectionsHtml(items: ModuleSettingCatalogItem[]): string {
  const bySeq = new Map(items.map((item) => [item.seq, item]));
  return TEAM_CLOCK_IN_SETTING_GROUPS.map((group) => {
    const groupItems = group.seqs
      .map((seq) => bySeq.get(seq))
      .filter((item): item is ModuleSettingCatalogItem => item !== undefined);
    const lateGraceRow = group.key === "clock-hours" ? renderClockLateGraceSettingRowHtml() : "";
    if (groupItems.length === 0 && !lateGraceRow) return "";
    const sectionId = moduleSettingsCategoryDomId(group.key);
    const rows = renderModuleSettingRowsHtml(groupItems);
    const itemCount = groupItems.length + (lateGraceRow ? 1 : 0);
    return `
      <section
        id="${sectionId}"
        class="module-settings-category-card scroll-mt-4 rounded-xl border border-border bg-background shadow-sm"
        aria-label="${escapeHtml(tf("moduleSettings.categoryAria", { category: group.title }))}"
      >
        <div class="flex items-baseline justify-between gap-3 border-b border-border px-4 py-3">
          <h3 class="text-sm font-semibold text-card-foreground">${escapeHtml(group.title)}</h3>
          <span class="shrink-0 text-xs tabular-nums text-muted-foreground">${itemCount}</span>
        </div>
        <ul class="m-0 list-none divide-y divide-border p-0" role="list">${lateGraceRow}${rows}</ul>
      </section>`;
  }).join("");
}

function renderTeamClockInPageWithSettings(): string {
  const items = getTeamSettingItemsBySeqs(TEAM_CLOCK_IN_SETTING_SEQS);
  const sectionsHtml = renderTeamClockInRulesSectionsHtml(items);
  const categories = TEAM_CLOCK_IN_SETTING_GROUPS.filter(g=>sectionsHtml.includes(`id="${moduleSettingsCategoryDomId(g.key)}"`));
  const rulesPanel = renderSettingsCategoryLayout("/team/clock-in/rules", categories.map(g=>({...g,targetId:moduleSettingsCategoryDomId(g.key)})), sectionsHtml);
  const page = renderTeamClockInPage(rulesPanel);
  // 考勤记录 / 实时打卡不需要底部保存栏；规则设置仍走页脚保存并下发
  if (!shouldShowTeamClockInSaveBar()) return page;
  return wrapPageWithSaveBar("/team/clock-in", page);
}

function renderFohBrandMenuGroupCard(
  groupTitle: string,
  groupKey: string,
  items: ModuleSettingCatalogItem[],
  opts?: { hideHeader?: boolean },
): string {
  if (items.length === 0) return "";
  const sectionId = moduleSettingsCategoryDomId(groupKey);
  const rows = renderModuleSettingRowsHtml(items);
  const headerHtml = opts?.hideHeader
    ? ""
    : `<div class="flex items-baseline justify-between gap-3 border-b border-border px-4 py-3">
        <h3 class="text-sm font-semibold text-card-foreground">${escapeHtml(groupTitle)}</h3>
        <span class="shrink-0 text-xs tabular-nums text-muted-foreground">${items.length}</span>
      </div>`;
  return `
    <section
      id="${sectionId}"
      class="module-settings-category-card scroll-mt-4 rounded-xl border border-border bg-card shadow-sm"
      aria-label="${escapeHtml(tf("moduleSettings.categoryAria", { category: groupTitle }))}"
    >
      ${headerHtml}
      <ul class="m-0 list-none divide-y divide-border p-0" role="list">${rows}</ul>
    </section>`;
}

function renderFohBrandMenuPageWithSettings(path: string): string {
  const catalog = getModuleSettingsCatalog(FOH_BRAND_MENU_PATH);
  const items = catalog ? buildModuleSettingsGroupsForPreset(catalog).flatMap((group) => group.items) : [];
  const brandsItems = items.filter((item) => item.seq === 547);
  const settingsItems = items
    .filter((item) => item.seq === 530 || item.seq === 531)
    .slice()
    .sort((a, b) => {
      // 品牌模式(531) → 品牌页作为首页(530)
      if (a.seq === 531 && b.seq === 530) return -1;
      if (a.seq === 530 && b.seq === 531) return 1;
      return a.seq - b.seq;
    });

  const brandsPanelHtml = renderFohBrandMenuGroupCard(
    "品牌管理",
    "brand-menu-presentation",
    brandsItems,
    { hideHeader: true },
  );
  const settingsPanelHtml = renderStoreBrandChannelSettings(settingsItems);

  return wrapPageWithSaveBar(
    FOH_BRAND_MENU_PATH,
    renderFohBrandMenuPage({ path, brandsPanelHtml, settingsPanelHtml }),
  );
}

/** 保留 530/531 原字段和默认值；只按渠道重排，不新增两个选项的依赖。 */
function renderStoreBrandChannelSettings(items: ModuleSettingCatalogItem[]): string {
  if (!items.length) return "";
  const ordered = [531, 530].map((seq) => items.find((item) => item.seq === seq))
    .filter((item): item is ModuleSettingCatalogItem => Boolean(item));
  const lines = [{ id: "kiosk", label: "Kiosk" }, { id: "emenu", label: "eMenu" }, { id: "sdi", label: "SDI" }];
  return `<section class="shop-settings-card" aria-label="渠道展示设置">
    <header><h3>渠道展示</h3><p>设置各渠道的品牌点餐方式和首页入口。</p></header>
    <div class="shop-table-scroll"><table class="shop-channel-table" data-brand-channel-settings>
      <thead><tr><th scope="col">渠道</th>${ordered.map((item) => `<th scope="col" id="${escapeHtml(item.id)}">${escapeHtml(item.title)}</th>`).join("")}</tr></thead>
      <tbody>${lines.map((line) => `<tr><th scope="row">${line.label}</th>${ordered.map((item) => {
        const fieldId = `${item.seq}-c-line-${line.id}`;
        const checked = readModuleSettingCheckbox(fieldId, true);
        return `<td><label class="shop-switch"><input type="checkbox" role="switch" aria-label="${line.label} ${escapeHtml(item.title)}" data-module-setting-checkbox="${fieldId}" ${checked ? "checked" : ""} /><span aria-hidden="true"></span></label></td>`;
      }).join("")}</tr>`).join("")}</tbody>
    </table></div>
    <dl class="shop-settings-help">${ordered.map((item) => `<div><dt>${escapeHtml(item.title)}</dt><dd>${escapeHtml(item.sceneDesc)}</dd></div>`).join("")}</dl>
  </section>`;
}

/** 品类/分类管理：页内已有滚动容器，勿用 wrapPageWithSaveBar 的外层 overflow-y-auto */
function renderFohFeaturePageWithSaveBar(path: string, pageHtml: string): string {
  const bar = renderPageSaveBar(path);
  if (!bar) return pageHtml;
  return `<div class="flex min-h-0 flex-1 flex-col overflow-hidden">
    ${pageHtml}
    ${bar}
  </div>`;
}

function renderFohCategorySettingsPageWithSaveBar(path: string): string {
  return renderFohFeaturePageWithSaveBar(path, renderFohCategorySettingsPage(path));
}

function renderFohClassificationSettingsPageWithSaveBar(path: string): string {
  return renderFohFeaturePageWithSaveBar(path, renderFohClassificationSettingsPage(path));
}

/** 设置滑层开关：关闭态轨道需与背景区分（避免 bg-input 过浅） */
const MODULE_SETTING_TOGGLE_TRACK_ON =
  "bg-primary border-primary shadow-sm";
const MODULE_SETTING_TOGGLE_TRACK_OFF =
  "bg-neutral-300 border-neutral-400/80 shadow-inner dark:bg-neutral-600 dark:border-neutral-500";
const MODULE_SETTING_TOGGLE_KNOB =
  "bg-white shadow-md ring-1 ring-black/10 dark:bg-neutral-100 dark:ring-white/15";

function moduleSettingToggleOffLabelClass(on: boolean): string {
  return on ? "text-xs text-muted-foreground" : "text-xs font-medium text-foreground";
}

function moduleSettingToggleOnLabelClass(on: boolean): string {
  return on ? "text-xs font-medium text-foreground" : "text-xs text-muted-foreground";
}

function renderModuleSettingToggleSwitch(item: ModuleSettingCatalogItem, controlsId?: string): string {
  const on = readModuleSettingToggleOn(item.seq);
  /**
   * 前厅按场景视图：开启态不展示主开关，由适用产线勾选表达状态。
   * 前厅按产线视图：始终展示开关，状态取当前产线是否在功能的 lines 中。
   */
  const fohLineId = getFohByLineRenderContext();
  const isFohByLineView = fohLineId !== null;
  if (isFohHubSettingToggleSeq(item.seq) && on && !isFohByLineView) return "";
  const ariaLabel = tf("moduleSettings.toggleAria", { name: item.title });
  const durationRestricted =
    fohLineId !== null &&
    isGuestDiningDurationSeq(item.seq) &&
    !isGuestDiningDurationLineLimitEnabled(fohLineId);
  const stateHint = durationRestricted
    ? "需先启用该产线的用餐时长限制"
    : on
      ? t("moduleSettings.toggleOn")
      : t("moduleSettings.toggleOff");
  const trackClass = on ? MODULE_SETTING_TOGGLE_TRACK_ON : MODULE_SETTING_TOGGLE_TRACK_OFF;
  const knobClass = on ? "translate-x-5" : "translate-x-0.5";
  return `
    <div class="flex shrink-0 items-center gap-2" data-module-setting-toggle-group>
      <span data-toggle-off-label class="${moduleSettingToggleOffLabelClass(on)}">${escapeHtml(t("moduleSettings.toggleOffLabel"))}</span>
      <button
        type="button"
        role="switch"
        aria-checked="${on ? "true" : "false"}"
        aria-disabled="${durationRestricted ? "true" : "false"}"
        aria-label="${escapeHtml(ariaLabel)}"
        ${controlsId ? `aria-controls="${controlsId}"` : ""}
        title="${escapeHtml(stateHint)}"
        data-module-setting-toggle="${item.seq}"
        class="module-setting-toggle relative inline-flex h-6 w-11 shrink-0 items-center rounded-full border-2 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background ${durationRestricted ? "cursor-not-allowed opacity-50" : "cursor-pointer"} ${trackClass}"
        ${durationRestricted ? "disabled" : ""}
      >
        <span
          class="pointer-events-none block size-5 ${knobClass} ${MODULE_SETTING_TOGGLE_KNOB} rounded-full transition-transform duration-200"
          aria-hidden="true"
        ></span>
      </button>
      <span data-toggle-on-label class="${moduleSettingToggleOnLabelClass(on)}">${escapeHtml(t("moduleSettings.toggleOnLabel"))}</span>
    </div>`;
}

function renderModuleSettingTitleBlock(item: ModuleSettingCatalogItem): string {
  return renderSettingTitleWithHelpHtml({
    id: item.seq,
    title: item.title,
    sceneDesc: item.sceneDesc,
  });
}

const MODULE_SETTING_CONTROL_CLASS =
  "size-4 shrink-0 rounded border-input text-primary accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

function renderModuleSettingNestedFieldPart(part: ModuleSettingNestedFieldPart): string {
  if (part.type === "text") {
    return `<span class="text-sm text-foreground">${escapeHtml(part.value)}</span>`;
  }
  const value = readModuleSettingFieldNumber(part.fieldId, part.defaultValue);
  const minAttr = part.min !== undefined ? ` min="${part.min}"` : "";
  const maxAttr = part.max !== undefined ? ` max="${part.max}"` : "";
  const stepAttr = part.step ? ` step="${part.step}"` : "";
  const sizeClass = part.label ? "h-12 w-28 px-3" : `${part.widthClass ?? "w-16"} h-8 px-2 text-center`;
  const input = `<input
    type="number"
    inputmode="${part.step === "any" ? "decimal" : "numeric"}"
    class="${sizeClass} shrink-0 rounded-lg border border-input bg-background text-sm tabular-nums text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-invalid:border-destructive"
    value="${escapeHtml(String(value))}"
    data-module-setting-field="${escapeHtml(part.fieldId)}"
    data-default-value="${part.defaultValue}"${minAttr}${maxAttr}${stepAttr}
    ${part.label ? "required data-page-save-validate" : ""}
  />`;
  if (!part.label) return input;
  return `<div data-module-setting-number>
    <label class="block text-sm font-medium text-foreground">
      <span>${escapeHtml(part.label)}</span>
      <span class="mt-2 flex items-center gap-2">
        ${input}
        <span aria-hidden="true" class="font-normal text-muted-foreground">${escapeHtml(part.unit ?? "")}</span>
      </span>
    </label>
    <p class="m-0 mt-1 text-xs text-destructive empty:m-0" role="status" data-module-setting-number-error></p>
  </div>`;
}

function moduleSettingTextCounter(len: number, max: number): string {
  return `${len} / ${max}`;
}

function renderModuleSettingNestedCopyFormField(field: ModuleSettingNestedCopyFormField): string {
  const titleLabel = field.titleLabel ?? "标题";
  const contentLabel = field.contentLabel ?? "内容";
  const titleVal = readModuleSettingText(field.titleFieldId, "");
  const contentVal = readModuleSettingText(field.contentFieldId, "");
  const titleLen = titleVal.length;
  const contentLen = contentVal.length;
  const inputClass =
    "w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return `
    <div class="space-y-4" data-copy-form-field="${escapeHtml(field.fieldKey)}">
      <div class="space-y-1.5">
        <label class="text-sm font-medium text-foreground">${escapeHtml(titleLabel)}</label>
        <div class="relative">
          <input
            type="text"
            class="${inputClass} pr-14"
            maxlength="${field.titleMaxLength}"
            value="${escapeHtml(titleVal)}"
            placeholder=""
            data-module-setting-text="${escapeHtml(field.titleFieldId)}"
            data-max-length="${field.titleMaxLength}"
          />
          <span class="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs tabular-nums text-muted-foreground" data-text-counter="title">${escapeHtml(moduleSettingTextCounter(titleLen, field.titleMaxLength))}</span>
        </div>
      </div>
      <div class="space-y-1.5">
        <label class="text-sm font-medium text-foreground">${escapeHtml(contentLabel)}</label>
        <textarea
          rows="4"
          class="${inputClass} min-h-[5rem] resize-y"
          maxlength="${field.contentMaxLength}"
          placeholder=""
          data-module-setting-text="${escapeHtml(field.contentFieldId)}"
          data-max-length="${field.contentMaxLength}"
        >${escapeHtml(contentVal)}</textarea>
        <div class="flex justify-end">
          <span class="text-xs tabular-nums text-muted-foreground" data-text-counter="content">${escapeHtml(moduleSettingTextCounter(contentLen, field.contentMaxLength))}</span>
        </div>
      </div>
    </div>`;
}

function renderModuleSettingNestedRadioField(
  parentSeq: number,
  field: Extract<ModuleSettingNestedField, { kind: "radio" }>,
): string {
  const groupName = `module-setting-nested-radio-${parentSeq}-${field.fieldKey}`;
  const current = readModuleSettingNestedRadio(field.radioFieldId, field.radioDefault);
  const options = field.options
    .map((opt) => {
      const checked = current === opt.value;
      return `
      <label class="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
        <input type="radio" name="${escapeHtml(groupName)}" value="${escapeHtml(opt.value)}" class="${MODULE_SETTING_CONTROL_CLASS}" ${checked ? "checked" : ""} data-module-setting-radio="${escapeHtml(field.radioFieldId)}" />
        <span>${escapeHtml(opt.label)}</span>
      </label>`;
    })
    .join("");
  return `<div class="flex flex-wrap items-center gap-4">${options}</div>`;
}

function renderModuleSettingNestedDishMutexField(
  parentSeq: number,
  field: ModuleSettingNestedDishMutexField,
): string {
  return renderDishMutexRulesHtml(parentSeq, field.storageFieldId);
}

function renderModuleSettingNestedDishComboField(
  parentSeq: number,
  field: ModuleSettingNestedDishComboField,
): string {
  return renderDishComboRulesHtml(parentSeq, field.storageFieldId);
}

function renderModuleSettingNestedHintField(field: ModuleSettingNestedHintField): string {
  return `<p class="m-0 text-xs leading-relaxed text-muted-foreground">${escapeHtml(field.text)}</p>`;
}

function renderModuleSettingNestedDishTagsField(
  parentSeq: number,
  field: ModuleSettingNestedDishTagsField,
): string {
  return `
    <div class="space-y-1.5">
      <p class="m-0 text-xs text-muted-foreground">${escapeHtml(field.label)}</p>
      ${renderStandaloneDishPickerHtml(parentSeq, field.fieldKey, field.storageFieldId, field.pickerUi ?? "checkbox")}
    </div>`;
}

function renderModuleSettingNestedMenuStructureByLineField(
  field: ModuleSettingNestedMenuStructureByLineField,
  standardDialog: boolean,
): string {
  return `
    <div class="space-y-1.5">
      <p class="m-0 text-sm font-medium text-foreground">${escapeHtml(field.label)}</p>
      ${renderStandaloneMenuStructureByLinePickerHtml(field.storageFieldId, {
        dialogTitle: field.label,
        standardDialog,
      })}
    </div>`;
}

function renderModuleSettingNestedConditionalDishTagsField(
  parentSeq: number,
  field: ModuleSettingNestedConditionalDishTagsField,
): string {
  const current = readModuleSettingNestedRadio(field.whenRadioFieldId, field.whenRadioDefault);
  const hidden = current !== field.whenRadioValue ? "hidden" : "";
  return `
    <div
      class="space-y-1.5 ${hidden}"
      data-conditional-panel
      data-when-radio-field="${escapeHtml(field.whenRadioFieldId)}"
      data-when-radio-value="${escapeHtml(field.whenRadioValue)}"
    >
      <p class="m-0 text-xs text-muted-foreground">${escapeHtml(field.label)}</p>
      ${renderStandaloneDishPickerHtml(parentSeq, field.fieldKey, field.storageFieldId)}
    </div>`;
}

function renderModuleSettingNestedTextInputField(field: ModuleSettingNestedTextInputField): string {
  const label = field.label ?? "";
  const value = readModuleSettingText(field.textFieldId, "");
  const max = field.maxLength ?? 0;
  const maxAttr = max > 0 ? ` maxlength="${max}"` : "";
  const placeholder = field.placeholder ?? "";
  return `
    <div class="space-y-1.5" data-nested-text-input="${escapeHtml(field.fieldKey)}">
      ${label ? `<label class="text-sm font-medium text-foreground">${escapeHtml(label)}</label>` : ""}
      <input
        type="text"
        class="w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        value="${escapeHtml(value)}"
        placeholder="${escapeHtml(placeholder)}"${maxAttr}
        data-module-setting-text="${escapeHtml(field.textFieldId)}"
      />
    </div>`;
}

function syncModuleSettingConditionalPanels(radioFieldId?: string): void {
  document.querySelectorAll<HTMLElement>("[data-conditional-panel]").forEach((panel) => {
    const whenField = panel.getAttribute("data-when-radio-field");
    if (radioFieldId && whenField !== radioFieldId) return;
    const want = panel.getAttribute("data-when-radio-value") ?? "";
    const checked = whenField
      ? document.querySelector<HTMLInputElement>(
          `[data-module-setting-radio="${whenField}"]:checked`,
        )
      : null;
    const current = checked?.value ?? "";
    panel.classList.toggle("hidden", current !== want);
    if (current !== want) panel.setAttribute("aria-hidden", "true");
    else panel.removeAttribute("aria-hidden");
  });
}

function renderModuleSettingNestedField(parentSeq: number, field: ModuleSettingNestedField): string {
  if (field.kind === "copy-form") {
    return renderModuleSettingNestedCopyFormField(field);
  }
  if (field.kind === "hint") {
    return renderModuleSettingNestedHintField(field);
  }
  if (field.kind === "dish-tags") {
    return renderModuleSettingNestedDishTagsField(parentSeq, field);
  }
  if (field.kind === "menu-structure-by-line") {
    return renderModuleSettingNestedMenuStructureByLineField(field, parentSeq === 647);
  }
  if (field.kind === "conditional-dish-tags") {
    return renderModuleSettingNestedConditionalDishTagsField(parentSeq, field);
  }
  if (field.kind === "text-input") {
    return renderModuleSettingNestedTextInputField(field);
  }
  if (field.kind === "dish-mutex-rules") {
    return renderModuleSettingNestedDishMutexField(parentSeq, field);
  }
  if (field.kind === "dish-combo-rules") {
    return renderModuleSettingNestedDishComboField(parentSeq, field);
  }
  if (field.kind === "radio") {
    return renderModuleSettingNestedRadioField(parentSeq, field);
  }
  return `
      <div class="flex flex-wrap leading-relaxed ${parentSeq === 647 ? "items-start gap-x-8 gap-y-4" : "items-center gap-x-2 gap-y-1"}">
        ${field.parts.map((part) => renderModuleSettingNestedFieldPart(part)).join("")}
      </div>`;
}

function renderModuleSettingNestedParentRow(item: ModuleSettingCatalogItem): string {
  const nested = getModuleSettingNestedGroup(item.seq);
  if (!nested) return renderModuleSettingRow(item);

  const on = readModuleSettingToggleOn(item.seq);
  const panelHidden = on ? "" : "hidden";
  const fieldsHtml = nested.fields.map((field) => renderModuleSettingNestedField(item.seq, field)).join("");
  const lottery = item.seq === 647;
  const panelId = "lottery-activity-fields";

  return `
        <li class="list-none">
          <div class="${lottery ? "p-4 sm:p-6" : "border-b border-border px-4 py-3 last:border-b-0"}">
            <div class="flex flex-wrap items-center justify-between gap-3">
              ${renderModuleSettingTitleBlock(item)}
              <div class="shrink-0">${renderModuleSettingToggleSwitch(item, lottery ? panelId : undefined)}</div>
            </div>
            <div
              ${lottery ? `id="${panelId}"` : ""}
              data-nested-panel="${item.seq}"
              class="module-setting-nested-panel rounded-lg bg-muted/50 ${lottery ? "mt-4 space-y-6 p-4 sm:p-6" : "mt-3 space-y-3 p-3"} ${panelHidden}"
              ${on ? "" : 'aria-hidden="true"'}
            >
              ${fieldsHtml}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingWaitTimeCalculationRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">${renderWaitTimeCalculationEditorHtml()}</div>
          </div>
        </li>`;
}

function renderModuleSettingWaitTimeDisplayCurrentOrderRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderWaitTimeDisplayCurrentOrderPanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingWaitTimeDisplayRangeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderWaitTimeDisplayRangePanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingWaitTimeDisplayStyleRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderWaitTimeDisplayStylePanelHtml(item.seq)}
          </div>
        </li>`;
}

function setModuleSettingNestedPanelVisible(parentSeq: number, visible: boolean): void {
  document.querySelectorAll<HTMLElement>(`[data-nested-panel="${parentSeq}"]`).forEach((panel) => {
    panel.classList.toggle("hidden", !visible);
    if (visible) panel.removeAttribute("aria-hidden");
    else panel.setAttribute("aria-hidden", "true");
  });
}

function renderModuleSettingRadioOption(
  config: ModuleSettingFormRowConfig,
  opt: ModuleSettingRadioOption,
  groupName: string,
): string {
  const fieldId = config.radioFieldId!;
  const current = readModuleSettingRadio(fieldId, config.radioDefault ?? "system");
  const checked = current === opt.value;
  if ("label" in opt) {
    return `
      <label class="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
        <input type="radio" name="${escapeHtml(groupName)}" value="${escapeHtml(opt.value)}" class="${MODULE_SETTING_CONTROL_CLASS}" ${checked ? "checked" : ""} data-module-setting-radio="${escapeHtml(fieldId)}" />
        <span>${escapeHtml(opt.label)}</span>
      </label>`;
  }
  const mult = readModuleSettingNumber(opt.numberFieldId, opt.numberDefault);
  const numDisabled = current !== opt.value ? "disabled" : "";
  return `
      <label class="inline-flex cursor-pointer flex-wrap items-center gap-2 text-sm text-foreground">
        <input type="radio" name="${escapeHtml(groupName)}" value="${escapeHtml(opt.value)}" class="${MODULE_SETTING_CONTROL_CLASS}" ${checked ? "checked" : ""} data-module-setting-radio="${escapeHtml(fieldId)}" />
        <span>${escapeHtml(opt.labelBefore)}</span>
        <input type="number" step="0.1" class="w-14 h-8 rounded-md border border-input bg-background px-2 text-center text-sm tabular-nums shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-50" value="${escapeHtml(String(mult))}" data-module-setting-field="${escapeHtml(opt.numberFieldId)}" data-default-value="${opt.numberDefault}" min="${opt.numberMin ?? 0}" max="${opt.numberMax ?? 99}" ${numDisabled} />
        <span>${escapeHtml(opt.labelAfter)}</span>
      </label>`;
}

function renderModuleSettingFormRow(item: ModuleSettingCatalogItem): string {
  const config = getModuleSettingFormRow(item.seq);
  if (!config) return renderModuleSettingRow(item);

  const groupName = `module-setting-radio-${item.seq}`;

  if (config.kind === "checkbox-group" && config.checkboxes) {
    const boxes = config.checkboxes
      .map((cb) => {
        const checked = readModuleSettingCheckbox(cb.fieldId, cb.defaultChecked);
        return `
        <label class="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <input type="checkbox" class="${MODULE_SETTING_CONTROL_CLASS} rounded-sm" ${checked ? "checked" : ""} data-module-setting-checkbox="${escapeHtml(cb.fieldId)}" />
          <span>${escapeHtml(cb.label)}</span>
        </label>`;
      })
      .join("");
    return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            ${renderModuleSettingTitleBlock(item)}
            <div class="flex flex-wrap items-center gap-4 sm:pt-0.5">${boxes}</div>
          </div>
        </li>`;
  }

  if (config.kind === "radio-group" && config.radios) {
    const radios = config.radios.map((opt) => renderModuleSettingRadioOption(config, opt, groupName)).join("");
    return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            ${renderModuleSettingTitleBlock(item)}
            <div class="flex flex-wrap items-center gap-4 sm:pt-0.5">${radios}</div>
          </div>
        </li>`;
  }

  if (config.kind === "radio-color" && config.radios) {
    const fieldId = config.radioFieldId!;
    const current = readModuleSettingRadio(fieldId, config.radioDefault ?? "system");
    const colorVal = readModuleSettingColor(config.colorFieldId!, config.colorDefault ?? "#ffffff");
    const customVal = config.customColorValue ?? "custom";
    const radios = config.radios
      .map((opt) => {
        const checked = current === opt.value;
        const isCustom = opt.value === customVal;
        const colorInput = isCustom
          ? `<input type="color" class="size-9 shrink-0 cursor-pointer rounded border border-input bg-background p-0.5 disabled:opacity-50" value="${escapeHtml(colorVal)}" data-module-setting-color="${escapeHtml(config.colorFieldId!)}" ${checked ? "" : "disabled"} />`
          : "";
        return `
        <label class="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
          <input type="radio" name="${escapeHtml(groupName)}" value="${escapeHtml(opt.value)}" class="${MODULE_SETTING_CONTROL_CLASS}" ${checked ? "checked" : ""} data-module-setting-radio="${escapeHtml(fieldId)}" />
          <span>${escapeHtml("label" in opt ? opt.label : opt.value)}</span>
          ${colorInput}
        </label>`;
      })
      .join("");
    return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            ${renderModuleSettingTitleBlock(item)}
            <div class="flex flex-wrap items-center gap-4 sm:pt-0.5">${radios}</div>
          </div>
        </li>`;
  }

  return `
        <li class="px-3 py-2.5">
          ${renderModuleSettingTitleBlock(item)}
        </li>`;
}

function syncModuleSettingRadioGroupDisabled(groupName: string, selectedValue: string): void {
  document.querySelectorAll<HTMLInputElement>(`input[name="${groupName}"]`).forEach((radio) => {
    const row = radio.closest("label");
    if (!row) return;
    const num = row.querySelector<HTMLInputElement>("[data-module-setting-field]");
    if (num) num.disabled = radio.value !== selectedValue;
    const color = row.querySelector<HTMLInputElement>("[data-module-setting-color]");
    if (color) color.disabled = radio.value !== selectedValue;
  });
}

function renderModuleSettingLocaleSelectRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-4xl">
              ${renderGuestFacingLocaleSelectEditorHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingLocaleDefaultRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-3xl">
              ${renderGuestFacingLocaleDefaultEditorHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingSystemDefaultLocaleRow(item: ModuleSettingCatalogItem): string {
  const radios = renderSystemDefaultLocaleRadiosHtml();
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderLanguageLocalizationGroupIntroHtml()}
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2" data-system-default-locale-radios role="radiogroup" aria-label="系统默认语言">${radios}</div>
          </div>
        </li>`;
}

function renderModuleSettingDefaultMainScreenRow(item: ModuleSettingCatalogItem): string {
  ensureDefaultMainScreenToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderPosShellLandingGroupIntroHtml()}
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderDefaultMainScreenPanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestMenuGroupByLineRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderGuestMenuGroupByLinePanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingMenuGroupSelectRow(item: ModuleSettingCatalogItem): string {
  const storageId = menuGroupStorageFieldId(item.seq);
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">
              ${renderMenuGroupPickerHtml(item.seq, storageId)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingKitchenOrderTypeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">
              ${renderKitchenOrderTypeMultiselectHtml(item.seq)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingOrderVoidInvalidationReasonRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-3xl">
              ${renderOrderVoidInvalidationReasonMultiselectHtml(item.seq)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingDiscountSurchargePresetRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-3xl">
              ${renderDiscountSurchargePresetEditorHtml(item.seq)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingPaymentMethodsRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-4xl">
              ${renderPaymentMethodsEditorHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingPaymentBaseTaxRateRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">
              ${renderPaymentBaseTaxRateInputHtml()}
            </div>
          </div>
        </li>`;
}

function renderTipPolicyTitleBlock(item: ModuleSettingCatalogItem): string {
  return renderModuleSettingTitleBlock(item);
}

function renderModuleSettingTipCollectionModeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderTipPolicyGroupIntroHtml()}
            ${renderTipPolicyTitleBlock(item)}
            <div class="mt-3 max-w-xl">
              ${renderTipCollectionModeChoiceHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingTipPolicyToggleRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              ${renderTipPolicyTitleBlock(item)}
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
          </div>
        </li>`;
}

function renderModuleSettingCheckoutTipCollectionModeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderTipPolicyTitleBlock(item)}
            ${renderCheckoutTipCollectionModePanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingTipPercentPresetRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderTipPolicyTitleBlock(item)}
            <div class="mt-3 max-w-md">
              ${renderTipPercentPresetEditorHtml(item.seq)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingTipAlertRatioRow(item: ModuleSettingCatalogItem): string {
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              ${renderTipPolicyTitleBlock(item)}
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderTipAlertRatioPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingReceiptTipSuggestionRow(item: ModuleSettingCatalogItem): string {
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              ${renderTipPolicyTitleBlock(item)}
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderReceiptTipSuggestionPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingBatchAutoCloseTimeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderBatchSettlementGroupIntroHtml()}
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-xl">
              ${renderBatchAutoCloseTimeInputHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingBatchSettlementDaysRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-xl">
              ${renderBatchSettlementDaysInputHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingBatchUnbatchedLimitRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-xs">
              ${renderBatchUnbatchedLimitInputHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingBatchPostPrintRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-md">
              ${renderBatchPostPrintChoiceHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingPaymentBatchToggleRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              ${renderModuleSettingTitleBlock(item)}
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
          </div>
        </li>`;
}

function renderModuleSettingMemberCardMinSpendRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-lg">
              ${renderMemberCardMinSpendByLineTableHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingCardMinSpendRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-lg">
              ${renderCardMinSpendByLineTableHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingDualPricingRateRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-xl">
              ${renderDualPricingRateReadonlyHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingCardPricingStrategyRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-xl">
              ${renderCardPricingStrategyHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingCardSignatureThresholdRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-lg">
              ${renderCardSignatureThresholdInputHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingMerchantcopySignatureRetentionDaysRow(
  item: ModuleSettingCatalogItem,
): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-xl">
              ${renderMerchantcopySignatureRetentionDaysInputHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingReceiptUnpaidPriceDisplayRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-md">
              ${renderReceiptUnpaidPriceDisplayHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingTipCardOrderRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-2xl">
              ${renderTipCardOrderByLineTableHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingCdsCheckoutMatrixRow(
  item: ModuleSettingCatalogItem,
  tableHtml: string,
  panelHtml: string,
  showGroupIntro: boolean,
): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${showGroupIntro ? renderCdsCheckoutGroupIntroHtml() : ""}
            ${renderModuleSettingTitleBlock(item)}
            ${panelHtml}
            <div class="mt-3 max-w-2xl">
              ${tableHtml}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingCdsCheckoutReceiptRow(item: ModuleSettingCatalogItem): string {
  return renderModuleSettingCdsCheckoutMatrixRow(
    item,
    renderReceiptPrintByLineTableHtml(),
    renderCdsCheckoutReceiptPanelHtml(),
    false,
  );
}

function renderModuleSettingCdsCheckoutCardSlipRow(item: ModuleSettingCatalogItem): string {
  return renderModuleSettingCdsCheckoutMatrixRow(
    item,
    renderCardSlipByLineTableHtml(),
    renderCdsCheckoutCardSlipPanelHtml(),
    false,
  );
}

function renderModuleSettingFinanceCashPayDiscountRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-xl">
              ${renderFinanceCashPayDiscountInputHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingFinanceProcessorFeeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderFinanceProcessorCostBasisIntroHtml()}
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-xl">
              ${renderFinanceProcessorFeeInputHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingPaymentTaxDiscountBaseRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-xl">
              ${renderPaymentTaxDiscountBaseChoiceHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingPaymentTaxPolicyToggleRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
          </div>
        </li>`;
}

function renderModuleSettingOrderTotalRoundingRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="w-full shrink-0 sm:max-w-xl sm:pt-0.5">
              ${renderOrderTotalRoundingSelectHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingMemberPreOrderLoginPolicyRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-4xl">
              ${renderMemberPreOrderLoginPolicyByLineEditorHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingMemberSmsVerificationRow(item: ModuleSettingCatalogItem): string {
  ensureMemberSmsVerificationLinesDefault();
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderMemberSmsVerificationLinesPanelHtml(item.seq)}
          </div>
        </li>`;
}

function renderModuleSettingGuestNamePageRow(item: ModuleSettingCatalogItem): string {
  ensureGuestNamePageToggleMigrated(item.seq);
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestNamePagePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestPhoneDisplayPageRow(item: ModuleSettingCatalogItem): string {
  ensureGuestPhoneDisplayPageToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestPhoneDisplayPagePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestPhoneRequiredRow(item: ModuleSettingCatalogItem): string {
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestPhoneRequiredPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingTableDeliveryMealCardRow(item: ModuleSettingCatalogItem): string {
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderTableDeliveryMealCardPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPointsDishAuthOrderRow(item: ModuleSettingCatalogItem): string {
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderPointsDishAuthOrderPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingRuleHitPasswordAuthRow(item: ModuleSettingCatalogItem): string {
  ensureRuleHitPasswordAuthToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderRuleHitPasswordAuthPanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingMemberRegistrationFieldRow(item: ModuleSettingCatalogItem): string {
  const seq = item.seq as MemberRegistrationFieldSeq;
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderMemberRegistrationFieldLinesPanelHtml(seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingMemberShowPointsDishesRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderMemberShowPointsDishesPanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingMemberPointsToggleFieldRow(item: ModuleSettingCatalogItem): string {
  const seq = item.seq as MemberPointsToggleFieldSeq;
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderMemberPointsToggleFieldLinesPanelHtml(seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingMemberPointsDishPositionRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-4xl">
              ${renderMemberPointsDishPositionByLineEditorHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingDefaultNewOrderTypeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="w-full shrink-0 sm:max-w-xs sm:pt-0.5">
              ${renderDefaultNewOrderTypeSelectHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingOrderTypeByLineRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-2xl">
              ${renderOrderTypeByLineEditorHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingWaitlistModeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="w-full shrink-0 sm:max-w-xs">${renderWaitlistModeLinesPanelHtml()}</div>
            </div>
          </div>
        </li>`;
}

function renderModuleSettingWaitlistPartySizeOptionsRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">${renderWaitlistPartySizeOptionsInputHtml()}</div>
          </div>
        </li>`;
}

function renderModuleSettingWaitlistPartyIdentifierRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="w-full shrink-0 sm:max-w-md sm:pt-0.5">${renderWaitlistPartyIdentifierChoiceHtml()}</div>
          </div>
        </li>`;
}

function renderModuleSettingReservationReminderHoursRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            ${renderModuleSettingTitleBlock(item)}
            <div class="shrink-0 sm:pt-0.5">${renderReservationReminderHoursControl()}</div>
          </div>
        </li>`;
}

function renderModuleSettingDailySettlementRow(item: ModuleSettingCatalogItem): string {
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderDailyCloseSettlementIntroHtml()}
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderDailyCloseOptionsPanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingCashDrawerFloatRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderCashDrawerReconciliationIntroHtml()}
            <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 sm:pt-0.5">${renderCashDrawerFloatAmountInputHtml()}</div>
            </div>
            ${renderCashDrawerFloatRowControlsHtml()}
          </div>
        </li>`;
}

function renderModuleSettingCashDrawerToleranceRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="shrink-0 sm:pt-0.5">${renderCashReconciliationToleranceInputHtml()}</div>
          </div>
        </li>`;
}

function renderModuleSettingCashDrawerVarianceAlertRow(item: ModuleSettingCatalogItem): string {
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderCashDrawerVarianceAlertHintPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingCallerScreenNumberRow(item: ModuleSettingCatalogItem): string {
  const control = renderCallerScreenNumberControl(item.seq);
  if (!control) return renderModuleSettingRow(item);
  return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            ${renderModuleSettingTitleBlock(item)}
            <div class="shrink-0 sm:pt-0.5">${control}</div>
          </div>
        </li>`;
}

function renderModuleSettingCallerScreenDisplayModeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="w-full shrink-0 sm:max-w-md sm:pt-0.5">${renderCallerScreenDisplayModeChoiceHtml()}</div>
          </div>
        </li>`;
}

function renderModuleSettingOrderNumberingInputRow(item: ModuleSettingCatalogItem): string {
  const control = renderOrderNumberingNumberControl(item.seq);
  if (!control) return renderModuleSettingRow(item);
  return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            ${renderModuleSettingTitleBlock(item)}
            <div class="shrink-0 sm:pt-0.5">${control}</div>
          </div>
        </li>`;
}

function renderModuleSettingOrderNumberingSelectRow(
  item: ModuleSettingCatalogItem,
  selectHtml: string,
): string {
  return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="w-full shrink-0 sm:max-w-md sm:pt-0.5">${selectHtml}</div>
          </div>
        </li>`;
}

function renderModuleSettingOrderDiscountReasonRequireRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="w-full shrink-0 sm:max-w-md sm:pt-0.5">
              ${renderOrderDiscountReasonRequireSelectHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingOrderDiscountReasonRow(item: ModuleSettingCatalogItem): string {
  return renderOrderDiscountReasonEditorHtml(renderModuleSettingTitleBlock(item));
}

function renderModuleSettingPrintPageHeightRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            ${renderModuleSettingTitleBlock(item)}
            <div class="shrink-0 sm:pt-0.5">${renderPrintPageHeightControl()}</div>
          </div>
        </li>`;
}

function renderModuleSettingPrintLogoByTicketRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">
              ${renderPrintLogoByTicketCheckboxHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingPrintPrinterPickRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="w-full shrink-0 sm:max-w-xl sm:pt-0.5">${renderPrintPrinterPickBeforePrintHtml()}</div>
          </div>
        </li>`;
}

function renderModuleSettingOrderReceiptTriggerByLineRow(
  item: ModuleSettingCatalogItem,
  controlHtml: string,
): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="w-full shrink-0 sm:max-w-md sm:pt-0.5">${controlHtml}</div>
          </div>
        </li>`;
}

function renderModuleSettingFirstReceiptCopiesRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="shrink-0 sm:pt-0.5">${renderFirstReceiptCopiesControl()}</div>
          </div>
        </li>`;
}

function renderModuleSettingReceiptOnlyNewItemsRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
          </div>
        </li>`;
}

function renderModuleSettingReceiptDishSpacingRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="shrink-0 sm:pt-0.5">${renderReceiptDishSpacingControl()}</div>
          </div>
        </li>`;
}

function renderModuleSettingReceiptAutoSurchargeHintTextRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="w-full shrink-0 sm:max-w-md sm:pt-0.5">${renderReceiptAutoSurchargeHintTextControl()}</div>
          </div>
        </li>`;
}

function renderModuleSettingReceiptLayoutFormatToggleRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
          </div>
        </li>`;
}

function renderModuleSettingReceiptLineContentToggleRow(item: ModuleSettingCatalogItem): string {
  return renderModuleSettingReceiptLayoutFormatToggleRow(item);
}

function renderModuleSettingReceiptPrintByMethodRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="w-full shrink-0 sm:max-w-md sm:pt-0.5">${renderReceiptPrintByMethodHtml()}</div>
          </div>
        </li>`;
}

function renderModuleSettingDeleteCardReceiptPrintRow(item: ModuleSettingCatalogItem): string {
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderDeleteCardReceiptCopiesPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPackingSlipCopiesRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="shrink-0 sm:pt-0.5">${renderPackingSlipCopiesControl()}</div>
          </div>
        </li>`;
}

function renderModuleSettingDeliveryPlatformSlipsToggleRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
          </div>
        </li>`;
}

function renderModuleSettingDeliveryReceiptCopiesRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="shrink-0 sm:pt-0.5">${renderDeliveryReceiptCopiesControl()}</div>
          </div>
        </li>`;
}

function renderModuleSettingMaxGuestsPerOrderRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderMaxGuestsPerOrderPanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingOrderTimeoutReminderRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderOrderTimeoutReminderPanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingOrderSameDishDisplayRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderOrderSameDishDisplayPanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingCourseSequenceModeRow(item: ModuleSettingCatalogItem): string {
  ensureCourseSequenceModeToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderCourseSequenceModePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingDishSequenceIdDisplayRow(item: ModuleSettingCatalogItem): string {
  ensureDishSequenceIdDisplayToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderDishSequenceIdDisplayPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPosOrderCartPosLinesRow(item: ModuleSettingCatalogItem): string {
  if (!isPosOrderCartPosLinesSeq(item.seq)) {
    return renderModuleSettingRow(item);
  }
  const seq = item.seq;
  const on = readModuleSettingToggleOn(seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderPosOrderCartPosLinesPanelHtml(seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPosFindOrderListRow(item: ModuleSettingCatalogItem): string {
  if (!isPosFindOrderListSeq(item.seq)) {
    return renderModuleSettingRow(item);
  }
  const seq = item.seq;
  const on = readModuleSettingToggleOn(seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderPosFindOrderListPanelHtml(seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPosMenuScopeLinesRow(item: ModuleSettingCatalogItem): string {
  if (!isPosMenuScopeLinesSeq(item.seq)) {
    return renderModuleSettingRow(item);
  }
  const seq = item.seq;
  const on = readModuleSettingToggleOn(seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderPosMenuScopeLinesPanelHtml(seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPosMenuUiLayoutLinesRow(item: ModuleSettingCatalogItem): string {
  if (!isPosMenuUiLayoutLinesSeq(item.seq)) {
    return renderModuleSettingRow(item);
  }
  ensurePosMenuUiLayoutToggleMigrated(item.seq);
  const seq = item.seq;
  const on = readModuleSettingToggleOn(seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderPosMenuUiLayoutLinesPanelHtml(seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPosComboOrderingRow(item: ModuleSettingCatalogItem): string {
  if (!isPosComboOrderingSeq(item.seq)) {
    return renderModuleSettingRow(item);
  }
  const seq = item.seq;
  const on = readModuleSettingToggleOn(seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderPosComboOrderingPanelHtml(seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPackingSlipPrintToggleRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
          </div>
        </li>`;
}

function renderModuleSettingPackingSlipVoidItemStyleRow(item: ModuleSettingCatalogItem): string {
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderPackingSlipVoidItemStylePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPrintDishCodeByTicketRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">
              ${renderPrintDishCodeTicketsMultiselectHtml(item.seq)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingTakeoutEnhancedDisplayRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">
              ${renderTakeoutEnhancedDisplayMultiselectHtml(item.seq)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingTableSelectionPageRow(item: ModuleSettingCatalogItem): string {
  ensureTableSelectionPageToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderTableSelectionPagePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPartySizeSelectionPageRow(item: ModuleSettingCatalogItem): string {
  ensurePartySizeSelectionPageToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderPartySizeSelectionPagePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingSingleTableNoMultiOrderRow(item: ModuleSettingCatalogItem): string {
  ensureSingleTableNoMultiOrderToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderSingleTableNoMultiOrderPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingAutoClearTableRow(item: ModuleSettingCatalogItem): string {
  ensureAutoClearTableToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderAutoClearTablePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingClearTableButtonRow(item: ModuleSettingCatalogItem): string {
  ensureClearTableButtonToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderClearTableButtonPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingClearTableClientNotificationRow(item: ModuleSettingCatalogItem): string {
  ensureClearTableClientNotificationToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderClearTableClientNotificationPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingAllowChangeServerRow(item: ModuleSettingCatalogItem): string {
  ensureAllowChangeServerToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderAllowChangeServerPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingHomePasswordAuthRow(item: ModuleSettingCatalogItem): string {
  ensureHomePasswordAuthToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderHomePasswordAuthPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestChangePartySizeRow(item: ModuleSettingCatalogItem): string {
  ensureGuestChangePartySizeToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestChangePartySizePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingChildExcludedFromOrderLimitRow(item: ModuleSettingCatalogItem): string {
  ensureChildExcludedFromOrderLimitToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderChildExcludedFromOrderLimitPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingSendKitchenWholeOrderRow(item: ModuleSettingCatalogItem): string {
  ensureSendKitchenWholeOrderToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderSendKitchenWholeOrderPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingSendKitchenAfterCheckoutRow(item: ModuleSettingCatalogItem): string {
  ensureSendKitchenAfterCheckoutToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderSendKitchenAfterCheckoutPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingAutoKitchenSendPaymentRow(item: ModuleSettingCatalogItem): string {
  ensureAutoKitchenSendPaymentToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderAutoKitchenSendPaymentPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestEmenuAuthPageRow(item: ModuleSettingCatalogItem): string {
  ensureGuestEmenuAuthPageToggleMigrated(item.seq);
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestEmenuAuthPagePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestCategoryModeRow(item: ModuleSettingCatalogItem): string {
  ensureGuestCategoryModeToggleMigrated(item.seq);
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestCategoryModePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingHotpotBaseRequiredRow(item: ModuleSettingCatalogItem): string {
  ensureHotpotBaseRequiredToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderHotpotBaseRequiredPanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingHotpotBaseStillShowRow(item: ModuleSettingCatalogItem): string {
  ensureHotpotBaseStillShowToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderHotpotBaseStillShowPanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestDishDetailDisplayRow(item: ModuleSettingCatalogItem): string {
  ensureGuestDishDetailDisplayToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestDishDetailPanelHtml(on)}
          </div>
        </li>`;
}

let hubSearchLeaveGuardRunning = false;
let bypassHubSearchLeaveGuard = false;

async function guardHubSearchEditAction(hubId: string, action: () => void): Promise<boolean> {
  const scopeKey = hubSearchEditScopeKey(hubId);
  if (!isPageSavePending(scopeKey)) {
    action();
    return true;
  }
  if (hubSearchLeaveGuardRunning) return false;

  hubSearchLeaveGuardRunning = true;
  try {
    const choice = await openHubSearchLeaveConfirmDialog(getPageSavePendingCount(scopeKey));
    if (choice === "cancel") {
      mount();
      return false;
    }
    if (choice === "discard") {
      discardPageDraft(scopeKey);
      action();
      return true;
    }
    const batch = await confirmAndTriggerPageSaveAndDeploy(scopeKey);
    if (!batch) {
      mount();
      return false;
    }
    action();
    return true;
  } finally {
    hubSearchLeaveGuardRunning = false;
  }
}

function replayHubSearchGuardedClick(target: HTMLElement): void {
  bypassHubSearchLeaveGuard = true;
  try {
    target.click();
  } finally {
    bypassHubSearchLeaveGuard = false;
  }
}

function renderHubSearchSettingResult(hit: HubSearchHit): string {
  if (hit.kind !== "setting" || hit.seq == null || !hit.settingsPath) return "";
  const catalog = getModuleSettingsCatalog(hit.settingsPath);
  const item = catalog?.items.find((candidate) => candidate.seq === hit.seq);
  if (!item) return "";
  const row = renderModuleSettingRow(item);
  if (!row) return "";
  return `
    <div class="bg-card" data-hub-search-setting-surface="${hit.seq}">
      <ul class="m-0 list-none p-0">${row}</ul>
    </div>`;
}

function renderModuleSettingGuestDiningDurationLimitRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="min-w-0">${renderModuleSettingTitleBlock(item)}</div>
            ${renderGuestDiningDurationLimitPanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingGuestDiningDurationRow(item: ModuleSettingCatalogItem): string {
  const seq = item.seq as GuestDiningDurationSeq;
  ensureGuestDiningDurationToggleMigrated(seq);
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestDiningDurationPanelHtml(seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestOrderPlaceIntervalRow(item: ModuleSettingCatalogItem): string {
  ensureGuestOrderPlaceIntervalToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestOrderPlaceIntervalPanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestOrderIntervalAllowCartRow(item: ModuleSettingCatalogItem): string {
  const parentOn = readGuestOrderPlaceIntervalEnabled();
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderGuestOrderIntervalAllowCartPanelHtml(parentOn)}
          </div>
        </li>`;
}

function renderModuleSettingGuestMenuOrderIntervalRow(item: ModuleSettingCatalogItem): string {
  ensureGuestMenuOrderIntervalToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestMenuOrderIntervalPanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestMenuIntervalAllowCartRow(item: ModuleSettingCatalogItem): string {
  const parentOn = readGuestMenuOrderIntervalEnabled();
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderGuestMenuIntervalAllowCartPanelHtml(parentOn)}
          </div>
        </li>`;
}

function renderModuleSettingHotpotBaseOrderModeRow(item: ModuleSettingCatalogItem): string {
  ensureHotpotBaseOrderModeToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderHotpotBaseOrderModePanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingHotpotHalfSurchargeRow(item: ModuleSettingCatalogItem): string {
  ensureHotpotHalfSurchargeToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderHotpotHalfSurchargePanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestKioskFlowPageRow(item: ModuleSettingCatalogItem): string {
  ensureGuestKioskFlowPageToggleMigrated(item.seq);
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestKioskFlowPagePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingEmenuServerReadonlyDishRow(item: ModuleSettingCatalogItem): string {
  ensureEmenuServerReadonlyDishToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderEmenuServerReadonlyDishPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingViewonlyDishRuleRow(item: ModuleSettingCatalogItem): string {
  ensureViewonlyDishRuleToggleMigrated(item.seq);
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderViewonlyDishRulePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestMenuCartRow(item: ModuleSettingCatalogItem): string {
  ensureGuestMenuCartToggleMigrated(item.seq);
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestMenuCartPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingMenusifuBrandLogoRow(item: ModuleSettingCatalogItem): string {
  ensureMenusifuBrandLogoToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderMenusifuBrandLogoPanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestMenuClassificationModeRow(item: ModuleSettingCatalogItem): string {
  ensureGuestMenuClassificationModeToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestMenuClassificationModePanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestEmenuProModeRow(item: ModuleSettingCatalogItem): string {
  ensureGuestEmenuProModeToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestEmenuProModePanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestMenuClassNameDisplayRow(item: ModuleSettingCatalogItem): string {
  ensureGuestMenuClassNameDisplayToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestMenuClassNameDisplayPanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestMenuImageModeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="min-w-0">${renderModuleSettingTitleBlock(item)}</div>
            ${renderGuestMenuImageModePanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingGuestMenuLineToggleRow(item: ModuleSettingCatalogItem): string {
  ensureGuestMenuLineToggleMigrated(item.seq);
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestMenuLineTogglePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestMenuNavPositionRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3 max-w-4xl">
              ${renderGuestMenuNavPositionByLineEditorHtml()}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingGuestMenuStructureRow(item: ModuleSettingCatalogItem): string {
  ensureGuestMenuStructureToggleMigrated(item.seq);
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderGuestMenuStructurePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingGuestMenuDishNameFontRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderGuestMenuDishNameFontPanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingOrderRemarkRow(item: ModuleSettingCatalogItem): string {
  ensureOrderRemarkToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderOrderRemarkPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingReceiptSignatureLineRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="w-full shrink-0 sm:max-w-2xl">${renderReceiptSignatureLineByLineHtml()}</div>
            </div>
          </div>
        </li>`;
}

function renderModuleSettingProductRemarkRow(item: ModuleSettingCatalogItem): string {
  ensureProductRemarkToggleMigrated();
  ensureProductRemarkDishesMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderProductRemarkPanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingComboSubitemRemarkRow(item: ModuleSettingCatalogItem): string {
  ensureComboSubitemRemarkToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderComboSubitemRemarkPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPosKitchenSendTriggerRow(item: ModuleSettingCatalogItem): string {
  ensurePosKitchenSendTriggerToggleMigrated(item.seq);
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderPosKitchenSendTriggerPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingKitchenLineEditRow(item: ModuleSettingCatalogItem): string {
  ensureKitchenLineEditToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderKitchenLineEditPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPosCheckoutEntryLinesRow(item: ModuleSettingCatalogItem): string {
  if (!isPosCheckoutEntryLinesSeq(item.seq)) {
    return renderModuleSettingRow(item);
  }
  ensurePosCheckoutEntryToggleMigrated(item.seq);
  const seq = item.seq;
  const on = readModuleSettingToggleOn(seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderPosCheckoutEntryLinesPanelHtml(seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingDelayedKitchenSendRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">${renderDelayedKitchenSendEditorHtml(item.seq)}</div>
          </div>
        </li>`;
}

function renderModuleSettingPostOrderKitchenSendModeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderPostOrderKitchenSendModeRowHtml(item.seq)}
          </div>
        </li>`;
}

function renderModuleSettingKitchenSendPasswordAuthRow(item: ModuleSettingCatalogItem): string {
  ensureKitchenSendPasswordAuthToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderKitchenSendPasswordAuthPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPosSessionSecurityRow(item: ModuleSettingCatalogItem): string {
  if (isAutoLogoutMinutesSeq(item.seq)) {
    return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderAutoLogoutMinutesPanelHtml()}
          </div>
        </li>`;
  }
  ensurePosSessionSecurityToggleMigrated(item.seq);
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderPosSessionSecurityTogglePanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingOrderDisplaySeatRow(item: ModuleSettingCatalogItem): string {
  ensureOrderDisplaySeatToggleMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderOrderDisplaySeatPanelHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingTimedMenuDisplayRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderTimedMenuDisplayPanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingPosButtonVisibilityRow(item: ModuleSettingCatalogItem): string {
  ensurePosButtonVisibilityToggleMigrated(item.seq);
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderPosButtonVisibilityPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingPreOrderTableChangeRow(item: ModuleSettingCatalogItem): string {
  if (!isPreOrderTableChangeSeq(item.seq)) {
    return renderModuleSettingRow(item);
  }
  const seq = item.seq;
  return `
        <li class="list-none" data-module-setting-row-seq="${seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="min-w-0">${renderModuleSettingTitleBlock(item)}</div>
            ${renderPreOrderTableChangePanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingKdsLayoutRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderKdsLayoutRowHtml(item)}
          </div>
        </li>`;
}

function renderModuleSettingKdsThemeColorRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderKdsThemeColorRowHtml()}
          </div>
        </li>`;
}

function renderModuleSettingKdsCountSuffixRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderKdsCountSuffixRowHtml()}
          </div>
        </li>`;
}

function renderModuleSettingKdsOrderTypeStylesRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderKdsOrderTypeStylesHtml()}
          </div>
        </li>`;
}

function renderModuleSettingKdsReminderRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderKdsReminderLadderHtml()}
          </div>
        </li>`;
}

function renderModuleSettingKdsStatusPipelineRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderKdsStatusPipelineHtml()}
          </div>
        </li>`;
}

function renderModuleSettingKdsFlowMapRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderKdsFlowMapControlsHtml()}
          </div>
        </li>`;
}

function renderModuleSettingKdsPartialCompleteRow(item: ModuleSettingCatalogItem): string {
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              ${renderModuleSettingToggleSwitch(item)}
            </div>
            ${renderKdsPartialCompleteFlowHtml(on)}
          </div>
        </li>`;
}

function renderModuleSettingKdsSubitemFlowRow(item: ModuleSettingCatalogItem): string {
  const subitemOn = readModuleSettingToggleOn(KDS_SUBITEM_FLOW_HOST_SEQ);
  const disableMainItem: ModuleSettingCatalogItem = {
    ...item,
    seq: 718,
    title: "禁用主菜点击",
    sceneDesc: "启用子菜流程后，禁止点击主菜行批量推进状态。",
    groupTitle: item.groupTitle,
    groupKey: item.groupKey,
    id: "s718-kds-subitem-disable-main",
    moduleName: item.moduleName,
    feature: item.feature,
  };
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              ${renderModuleSettingToggleSwitch(item)}
            </div>
            <div class="mt-3 flex items-center justify-between gap-3 rounded-lg border border-border bg-muted/20 px-3 py-2.5 ${subitemOn ? "" : "hidden"}" data-kds-subitem-disable-main-row>
              <span class="text-sm text-foreground">禁用主菜点击</span>
              ${renderModuleSettingToggleSwitch(disableMainItem)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingKdsRingDefaultRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderKdsRingDefaultHtml()}
          </div>
        </li>`;
}

function renderModuleSettingKdsRingInstanceRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderKdsRingInstanceRulesHtml()}
          </div>
        </li>`;
}

function renderModuleSettingKitchenTicketMarginRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderKitchenTicketMarginRowHtml(item)}
          </div>
        </li>`;
}

function renderModuleSettingOrderPickupSmsChannelRow(item: ModuleSettingCatalogItem): string {
  const intro = isNotificationCustomerSmsGroupIntroSeq(item.seq)
    ? renderNotificationCustomerSmsGroupIntroHtml()
    : "";
  const row = `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="w-full shrink-0 sm:max-w-2xl sm:pt-0.5">${renderOrderPickupSmsChannelMultiselectHtml(item.seq)}</div>
            </div>
          </div>
        </li>`;
  return intro ? wrapModuleSettingGroupIntro(row, intro) : row;
}

function renderModuleSettingOrderPickupSmsContentRow(item: ModuleSettingCatalogItem): string {
  const sectionHeader = renderOrderPickupSmsSectionHeaderHtml(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${sectionHeader}
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">${renderOrderPickupSmsContentInput(item.seq)}</div>
          </div>
        </li>`;
}

function renderModuleSettingNotificationCenterTopicsRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">
              ${renderNotificationCenterTopicsMultiselectHtml(item.seq)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingStaffOrderAlertRow(item: ModuleSettingCatalogItem): string {
  ensureStaffOrderAlertToggleMigrated(item.seq);
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderStaffOrderAlertPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingTablesideServiceCallMasterRow(item: ModuleSettingCatalogItem): string {
  ensureTablesideServiceCallTogglesMigrated();
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderTablesideServiceCallPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingTablesideServiceCallCooldownRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderServiceCallCooldownPanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingTablesideServiceRequestTypesRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderServiceRequestTypesEditorHtml()}
          </div>
        </li>`;
}

function renderModuleSettingNotificationVoiceAlertRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">${renderNotificationVoiceAlertByLineHtml()}</div>
          </div>
        </li>`;
}

function renderModuleSettingWaitlistTicketPrintRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="w-full shrink-0 sm:max-w-2xl">${renderWaitlistTicketPrintByLineHtml()}</div>
            </div>
          </div>
        </li>`;
}

function renderModuleSettingTicketNumberSlipTriggerRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">
              ${renderTicketNumberSlipTriggerMultiselectHtml(item.seq)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingTicketNumberSlipCopiesRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            <div class="shrink-0 sm:pt-0.5">${renderTicketNumberSlipCopiesControl()}</div>
          </div>
        </li>`;
}

function renderModuleSettingPackingSlipOrderTypeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">
              ${renderPackingSlipOrderTypeMultiselectHtml(item.seq)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingDeliveryRegionRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderDeliveryRegionEditorHtml()}
          </div>
        </li>`;
}

const TEAM_TIME_INPUT_ROWS: Record<
  number,
  { fieldId: string; defaultValue: number; min: number; max: number; unit: "分钟" | "小时" | "%" }
> = {
  66: { fieldId: "66-mandatory-break-minutes", defaultValue: 30, min: 1, max: 240, unit: "分钟" },
  67: { fieldId: "67-continuous-work-hour-limit", defaultValue: 8, min: 1, max: 24, unit: "小时" },
  71: { fieldId: "71-max-work-hours", defaultValue: 12, min: 1, max: 24, unit: "小时" },
  329: { fieldId: "329-paid-break-minutes", defaultValue: 10, min: 0, max: 240, unit: "分钟" },
  306: { fieldId: "306-tip-share-ratio", defaultValue: 0, min: 0, max: 100, unit: "%" },
};
const TEAM_TIME_HHMM_ROWS: Record<number, { fieldId: string; defaultValue: string }> = {
  72: { fieldId: "72-reset-start-work-hhmm", defaultValue: "09:00" },
};

function isTeamTimeInputSeq(seq: number): boolean {
  return TEAM_TIME_INPUT_ROWS[seq] !== undefined;
}

function isTeamTimeHhmmSeq(seq: number): boolean {
  return TEAM_TIME_HHMM_ROWS[seq] !== undefined;
}

function normalizeHhmm(value: string, fallback: string): string {
  return /^\d{2}:\d{2}$/.test(value) ? value : fallback;
}

function renderModuleSettingTeamTimeInputRow(item: ModuleSettingCatalogItem): string {
  const config = TEAM_TIME_INPUT_ROWS[item.seq];
  if (!config) return renderModuleSettingRow(item);
  const stored = readModuleSettingNumber(config.fieldId, config.defaultValue);
  const value = Math.min(config.max, Math.max(config.min, Math.round(stored)));
  return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            ${renderModuleSettingTitleBlock(item)}
            <div class="inline-flex items-center gap-2 sm:pt-0.5">
              <input
                type="number"
                inputmode="numeric"
                class="h-8 w-20 rounded-md border border-input bg-background px-2 text-center text-sm tabular-nums text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value="${escapeHtml(String(value))}"
                min="${config.min}"
                max="${config.max}"
                data-module-setting-number="${escapeHtml(config.fieldId)}"
              />
              <span class="text-sm text-muted-foreground">${config.unit}</span>
            </div>
          </div>
        </li>`;
}

function renderModuleSettingTeamTimeHhmmRow(item: ModuleSettingCatalogItem): string {
  const config = TEAM_TIME_HHMM_ROWS[item.seq];
  if (!config) return renderModuleSettingRow(item);
  const stored = readModuleSettingText(config.fieldId, config.defaultValue);
  const value = normalizeHhmm(stored, config.defaultValue);
  return `
        <li class="list-none">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            ${renderModuleSettingTitleBlock(item)}
            <div class="inline-flex items-center gap-2 sm:pt-0.5">
              <input
                type="time"
                step="60"
                class="h-8 w-28 rounded-md border border-input bg-background px-2 text-center text-sm tabular-nums text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                value="${escapeHtml(value)}"
                data-module-setting-text="${escapeHtml(config.fieldId)}"
              />
              <span class="text-sm text-muted-foreground">时:分</span>
            </div>
          </div>
        </li>`;
}

const STORE_BRAND_SETTING_PRODUCT_LINES = [
  { fieldId: "530-c-line-kiosk", label: "Kiosk", defaultChecked: true },
  { fieldId: "530-c-line-emenu", label: "eMenu", defaultChecked: true },
  { fieldId: "530-c-line-sdi", label: "SDI", defaultChecked: true },
] as const;
const STORE_BRAND_MODE_PRODUCT_LINES = [
  { fieldId: "531-c-line-kiosk", label: "Kiosk", defaultChecked: true },
  { fieldId: "531-c-line-emenu", label: "eMenu", defaultChecked: true },
  { fieldId: "531-c-line-sdi", label: "SDI", defaultChecked: true },
] as const;
function renderStoreBrandSettingProductLinesSelector(
  seq: number,
  lines: readonly { fieldId: string; label: string; defaultChecked: boolean }[],
): string {
  const boxes = lines.map((opt) => {
    const checked = readModuleSettingCheckbox(opt.fieldId, opt.defaultChecked);
    return `
      <label class="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
        <input type="checkbox" class="${MODULE_SETTING_CONTROL_CLASS} rounded-sm" ${checked ? "checked" : ""} data-module-setting-checkbox="${escapeHtml(opt.fieldId)}" />
        <span>${escapeHtml(opt.label)}</span>
      </label>`;
  }).join("");
  return `
    <div class="mt-3 rounded-lg bg-muted/50 p-3" data-store-brand-setting-panel="${seq}">
      <div class="flex flex-wrap items-center gap-4">${boxes}</div>
    </div>`;
}

function renderModuleSettingStoreBrandSettingRow(item: ModuleSettingCatalogItem): string {
  const lines = item.seq === 531 ? STORE_BRAND_MODE_PRODUCT_LINES : STORE_BRAND_SETTING_PRODUCT_LINES;
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderStoreBrandSettingProductLinesSelector(item.seq, lines)}
          </div>
        </li>`;
}

function renderModuleSettingStoreClosingAlertRow(item: ModuleSettingCatalogItem): string {
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              ${renderModuleSettingTitleBlock(item)}
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderStoreClosingAlertPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingStoreRestaurantLogoRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <span class="text-sm font-medium text-card-foreground">${escapeHtml(item.title)}</span>
            ${renderStoreRestaurantLogoHtml(item)}
          </div>
        </li>`;
}

function renderModuleSettingStoreRestaurantModeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">
              ${renderStoreRestaurantModeRadioHtml(item.seq)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingMenuSourceModeRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">
              ${renderMenuSourceModeRadioHtml(item.seq)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingStoreCountryRegionRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">
              ${renderStoreCountryRegionRadioHtml(item.seq)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingStoreBasicInfoRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <span class="text-sm font-medium text-card-foreground">${escapeHtml(item.title)}</span>
            ${renderStoreBasicInfoFormHtml()}
          </div>
        </li>`;
}

function renderModuleSettingPaymentGatewayRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderPaymentGatewaySettingsFormHtml()}
          </div>
        </li>`;
}

function renderModuleSettingLevelUpIntegrationRow(item: ModuleSettingCatalogItem): string {
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderLevelUpIntegrationPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingSevenShiftsIntegrationRow(item: ModuleSettingCatalogItem): string {
  const on = readModuleSettingToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderSevenShiftsIntegrationPanelHtml(item.seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingIngenicoBluIntegrationRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderIngenicoBluIntegrationHtml()}
          </div>
        </li>`;
}

function renderModuleSettingWorldPayIntegrationRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
          </div>
        </li>`;
}

function renderModuleSettingDatahubOrderReportRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderDatahubOrderReportPanelHtml()}
          </div>
        </li>`;
}

function renderModuleSettingOnlineOrderServiceRow(item: ModuleSettingCatalogItem): string {
  const seq = item.seq;
  if (!isOnlineOrderServiceInputSeq(seq)) return "";
  return `
        <li class="list-none" data-module-setting-row-seq="${seq}">
          <div class="flex flex-col gap-3 border-b border-border px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            ${renderOnlineOrderServiceInputHtml(seq)}
          </div>
        </li>`;
}

function renderModuleSettingAdvancedServiceSwitchRow(item: ModuleSettingCatalogItem): string {
  if (!isAdvancedServiceSwitchSeq(item.seq)) {
    return renderModuleSettingRow(item);
  }
  const seq = item.seq;
  const on = readModuleSettingToggleOn(seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderAdvancedServiceSwitchPanelHtml(seq, on)}
          </div>
        </li>`;
}

function renderModuleSettingCloudEmployeeSyncRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderExternalIntegrationsGroupIntroHtml()}
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
          </div>
        </li>`;
}

function renderModuleSettingExternalIntegrationsInputRow(item: ModuleSettingCatalogItem): string {
  const seq = item.seq;
  if (!isExternalIntegrationsInputSeq(seq)) return "";
  const cloudSyncOn = readModuleSettingToggleOn(CLOUD_EMPLOYEE_SYNC_SEQ);
  return `
        <li class="list-none" data-module-setting-row-seq="${seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            <div class="mt-3">
              ${renderExternalIntegrationsInputHtml(seq, cloudSyncOn)}
            </div>
          </div>
        </li>`;
}

function renderModuleSettingStoreBrandManagementRow(_item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="px-4 py-3">
            ${renderStoreBrandManagementHtml()}
          </div>
        </li>`;
}

function renderModuleSettingStoreBusinessHoursRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderStoreBusinessHoursHtml()}
          </div>
        </li>`;
}

function renderModuleSettingStoreBusinessHourExceptionsRow(item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}" data-future-version-diff>
          <div class="border-b border-border px-4 py-3">
            ${renderStoreBusinessHourExceptionsHtml()}
          </div>
        </li>`;
}

function renderModuleSettingLineMergeMatrixRow(_item: ModuleSettingCatalogItem): string {
  return `
        <li class="list-none">
          <div class="border-b border-border px-4 py-3">
            ${renderLineMergeMatrixHtml(readModuleSettingToggleOn)}
          </div>
        </li>`;
}

function renderModuleSettingRow(item: ModuleSettingCatalogItem): string {
  if (isMvpHiddenModuleSettingSeq(item.seq)) {
    return "";
  }
  if (shouldSkipTableSelectionPageMergedSeq(item.seq)) {
    return "";
  }
  if (shouldSkipPartySizeSelectionPageMergedSeq(item.seq)) {
    return "";
  }
  if (shouldSkipPosOrderToolbarCatalogRow(item.seq)) {
    return "";
  }
  if (shouldSkipKitchenTicketMarginRangeRow(item.seq)) {
    return "";
  }
  if (shouldSkipKdsMergedCatalogRow(item.seq)) {
    return "";
  }
  if (shouldSkipDailyCloseCashOptionCatalogRow(item.seq)) {
    return "";
  }
  if (shouldSkipLineMergeMatrixMemberRow(item.seq)) {
    return "";
  }
  if (shouldSkipOrderSameDishDisplayMemberRow(item.seq)) {
    return "";
  }
  if (shouldSkipPaymentMethodsMemberRow(item.seq)) {
    return "";
  }
  if (isOrderSameDishDisplayHostSeq(item.seq)) {
    return renderModuleSettingOrderSameDishDisplayRow(item);
  }
  if (isCourseSequenceModeSeq(item.seq)) {
    return renderModuleSettingCourseSequenceModeRow(item);
  }
  if (isDishSequenceIdDisplaySeq(item.seq)) {
    return renderModuleSettingDishSequenceIdDisplayRow(item);
  }
  if (isPosOrderCartPosLinesSeq(item.seq)) {
    return renderModuleSettingPosOrderCartPosLinesRow(item);
  }
  if (isPosFindOrderListSeq(item.seq)) {
    return renderModuleSettingPosFindOrderListRow(item);
  }
  if (isPosMenuScopeLinesSeq(item.seq)) {
    return renderModuleSettingPosMenuScopeLinesRow(item);
  }
  if (isPosMenuUiLayoutLinesSeq(item.seq)) {
    return renderModuleSettingPosMenuUiLayoutLinesRow(item);
  }
  if (isPosComboOrderingSeq(item.seq)) {
    return renderModuleSettingPosComboOrderingRow(item);
  }
  if (isOrderTimeoutReminderSeq(item.seq)) {
    return renderModuleSettingOrderTimeoutReminderRow(item);
  }
  if (isPosOrderToolbarGridHostSeq(item.seq)) {
    return renderPosOrderToolbarGroupsGridHtml();
  }
  if (isGuestMenuGroupByLineSeq(item.seq)) {
    return renderModuleSettingGuestMenuGroupByLineRow(item);
  }
  if (isModuleSettingMenuGroupSelectSeq(item.seq)) {
    return renderModuleSettingMenuGroupSelectRow(item);
  }
  if (isKitchenOrderTypeMultiselectSeq(item.seq)) {
    return renderModuleSettingKitchenOrderTypeRow(item);
  }
  if (isOrderVoidInvalidationReasonSeq(item.seq)) {
    return renderModuleSettingOrderVoidInvalidationReasonRow(item);
  }
  if (isDiscountSurchargePresetSeq(item.seq)) {
    return renderModuleSettingDiscountSurchargePresetRow(item);
  }
  if (isPaymentGatewayHostSeq(item.seq)) {
    return renderModuleSettingPaymentGatewayRow(item);
  }
  if (isLevelUpIntegrationSeq(item.seq)) {
    return renderModuleSettingLevelUpIntegrationRow(item);
  }
  if (isSevenShiftsIntegrationSeq(item.seq)) {
    return renderModuleSettingSevenShiftsIntegrationRow(item);
  }
  if (isIngenicoBluIntegrationSeq(item.seq)) {
    return renderModuleSettingIngenicoBluIntegrationRow(item);
  }
  if (isWorldPayIntegrationSeq(item.seq)) {
    return renderModuleSettingWorldPayIntegrationRow(item);
  }
  if (isDatahubOrderReportSeq(item.seq)) {
    return renderModuleSettingDatahubOrderReportRow(item);
  }
  if (isOnlineOrderServiceInputSeq(item.seq)) {
    return renderModuleSettingOnlineOrderServiceRow(item);
  }
  if (isAdvancedServiceSwitchSeq(item.seq)) {
    return renderModuleSettingAdvancedServiceSwitchRow(item);
  }
  if (isCloudEmployeeSyncSeq(item.seq)) {
    return renderModuleSettingCloudEmployeeSyncRow(item);
  }
  if (isExternalIntegrationsInputSeq(item.seq)) {
    return renderModuleSettingExternalIntegrationsInputRow(item);
  }
  if (isPaymentMethodsHostSeq(item.seq)) {
    return renderModuleSettingPaymentMethodsRow(item);
  }
  if (isPaymentTaxPolicyToggleSeq(item.seq)) {
    return renderModuleSettingPaymentTaxPolicyToggleRow(item);
  }
  if (isPaymentBaseTaxRateSeq(item.seq)) {
    return renderModuleSettingPaymentBaseTaxRateRow(item);
  }
  if (isPaymentTaxDiscountBaseSeq(item.seq)) {
    return renderModuleSettingPaymentTaxDiscountBaseRow(item);
  }
  if (isTipCollectionModeSeq(item.seq)) {
    return renderModuleSettingTipCollectionModeRow(item);
  }
  if (isPaymentTipPolicyToggleSeq(item.seq)) {
    return renderModuleSettingTipPolicyToggleRow(item);
  }
  if (shouldSkipTipReceiptPresetMemberRow(item.seq)) {
    return "";
  }
  if (isTipReceiptSuggestionSeq(item.seq)) {
    return renderModuleSettingReceiptTipSuggestionRow(item);
  }
  if (isTipPercentPresetSeq(item.seq)) {
    return renderModuleSettingTipPercentPresetRow(item);
  }
  if (isCheckoutTipCollectionModeSeq(item.seq)) {
    return renderModuleSettingCheckoutTipCollectionModeRow(item);
  }
  if (isTipAlertRatioSeq(item.seq)) {
    return renderModuleSettingTipAlertRatioRow(item);
  }
  if (isPromoLotteryCustomAnimSeq(item.seq)) {
    return renderPromoLotteryCustomAnimRowHtml(
      item,
      renderModuleSettingToggleSwitch,
      readModuleSettingToggleOn,
      renderModuleSettingTitleBlock,
    );
  }
  if (isBatchAutoCloseTimeSeq(item.seq)) {
    return renderModuleSettingBatchAutoCloseTimeRow(item);
  }
  if (isBatchSettlementDaysSeq(item.seq)) {
    return renderModuleSettingBatchSettlementDaysRow(item);
  }
  if (isBatchUnbatchedLimitSeq(item.seq)) {
    return renderModuleSettingBatchUnbatchedLimitRow(item);
  }
  if (isBatchPostPrintSeq(item.seq)) {
    return renderModuleSettingBatchPostPrintRow(item);
  }
  if (isPaymentBatchToggleSeq(item.seq)) {
    return renderModuleSettingPaymentBatchToggleRow(item);
  }
  if (isMemberCardMinSpendSeq(item.seq)) {
    return renderModuleSettingMemberCardMinSpendRow(item);
  }
  if (isCardMinSpendSeq(item.seq)) {
    return renderModuleSettingCardMinSpendRow(item);
  }
  if (isDualPricingRateSeq(item.seq)) {
    return renderModuleSettingDualPricingRateRow(item);
  }
  if (isCardPricingStrategySeq(item.seq)) {
    return renderModuleSettingCardPricingStrategyRow(item);
  }
  if (isCardSignatureThresholdSeq(item.seq)) {
    return renderModuleSettingCardSignatureThresholdRow(item);
  }
  if (isMerchantcopySignatureRetentionDaysSeq(item.seq)) {
    return renderModuleSettingMerchantcopySignatureRetentionDaysRow(item);
  }
  if (isReceiptUnpaidPriceDisplaySeq(item.seq)) {
    return renderModuleSettingReceiptUnpaidPriceDisplayRow(item);
  }
  if (isTipCardOrderSeq(item.seq)) {
    return renderModuleSettingTipCardOrderRow(item);
  }
  if (isCdsCheckoutTipPageSeq(item.seq)) {
    return renderModuleSettingCdsCheckoutMatrixRow(
      item,
      renderTipPageByLineTableHtml(),
      renderCdsCheckoutTipPagePanelHtml(),
      true,
    );
  }
  if (isCdsCheckoutSignaturePageSeq(item.seq)) {
    return renderModuleSettingCdsCheckoutMatrixRow(
      item,
      renderSignaturePageByLineTableHtml(),
      renderCdsCheckoutSignaturePagePanelHtml(),
      false,
    );
  }
  if (isCdsCheckoutReceiptSeq(item.seq)) {
    return renderModuleSettingCdsCheckoutReceiptRow(item);
  }
  if (isCdsCheckoutCardSlipSeq(item.seq)) {
    return renderModuleSettingCdsCheckoutCardSlipRow(item);
  }
  if (isFinanceCashPayDiscountSeq(item.seq)) {
    return renderModuleSettingFinanceCashPayDiscountRow(item);
  }
  if (isFinanceProcessorFeeRateSeq(item.seq)) {
    return renderModuleSettingFinanceProcessorFeeRow(item);
  }
  if (isMemberPreOrderLoginPolicySeq(item.seq)) {
    return renderModuleSettingMemberPreOrderLoginPolicyRow(item);
  }
  if (isGuestNamePageSeq(item.seq)) {
    return renderModuleSettingGuestNamePageRow(item);
  }
  if (isGuestPhoneDisplayPageSeq(item.seq)) {
    return renderModuleSettingGuestPhoneDisplayPageRow(item);
  }
  if (isGuestPhoneRequiredSeq(item.seq)) {
    return renderModuleSettingGuestPhoneRequiredRow(item);
  }
  if (isTableDeliveryMealCardSeq(item.seq)) {
    return renderModuleSettingTableDeliveryMealCardRow(item);
  }
  if (isMemberSmsVerificationSeq(item.seq)) {
    return renderModuleSettingMemberSmsVerificationRow(item);
  }
  if (isMemberRegistrationFieldSeq(item.seq)) {
    return renderModuleSettingMemberRegistrationFieldRow(item);
  }
  if (isPointsDishAuthOrderSeq(item.seq)) {
    return renderModuleSettingPointsDishAuthOrderRow(item);
  }
  if (isRuleHitPasswordAuthSeq(item.seq)) {
    return renderModuleSettingRuleHitPasswordAuthRow(item);
  }
  if (isMemberShowPointsDishesSeq(item.seq)) {
    return renderModuleSettingMemberShowPointsDishesRow(item);
  }
  if (isMemberPointsToggleFieldSeq(item.seq)) {
    return renderModuleSettingMemberPointsToggleFieldRow(item);
  }
  if (isMemberPointsDishPositionSeq(item.seq)) {
    return renderModuleSettingMemberPointsDishPositionRow(item);
  }
  if (isDefaultNewOrderTypeSeq(item.seq)) {
    return renderModuleSettingDefaultNewOrderTypeRow(item);
  }
  if (isOrderTypeByLineSeq(item.seq)) {
    return renderModuleSettingOrderTypeByLineRow(item);
  }
  if (isOrderNumberingNumberInputSeq(item.seq)) {
    return renderModuleSettingOrderNumberingInputRow(item);
  }
  if (isCallerScreenNumberInputSeq(item.seq)) {
    return renderModuleSettingCallerScreenNumberRow(item);
  }
  if (isCallerScreenDisplayModeSeq(item.seq)) {
    return renderModuleSettingCallerScreenDisplayModeRow(item);
  }
  if (isWaitlistModeSeq(item.seq)) {
    return renderModuleSettingWaitlistModeRow(item);
  }
  if (isWaitlistPartySizeOptionsSeq(item.seq)) {
    return renderModuleSettingWaitlistPartySizeOptionsRow(item);
  }
  if (isWaitlistPartyIdentifierSeq(item.seq)) {
    return renderModuleSettingWaitlistPartyIdentifierRow(item);
  }
  if (isReservationReminderHoursSeq(item.seq)) {
    return renderModuleSettingReservationReminderHoursRow(item);
  }
  if (isDailySettlementEnableSeq(item.seq)) {
    return renderModuleSettingDailySettlementRow(item);
  }
  if (isCashDrawerFloatSeq(item.seq)) {
    return renderModuleSettingCashDrawerFloatRow(item);
  }
  if (isCashDrawerToleranceSeq(item.seq)) {
    return renderModuleSettingCashDrawerToleranceRow(item);
  }
  if (isCashDrawerVarianceAlertSeq(item.seq)) {
    return renderModuleSettingCashDrawerVarianceAlertRow(item);
  }
  if (isOrderNumberingModeSeq(item.seq)) {
    return renderOrderNumberingModeWithClassificationHtml(
      item,
      {
        title: "分类单号设置",
        sceneDesc: "设置单号模式下，不同分类单号的展示规则",
      },
      renderModuleSettingTitleBlock(item),
    );
  }
  if (isOrderNumberingClassificationSeq(item.seq)) {
    // 已并入「单号模式」行，仅 CLASSIFICATION 时展示
    return "";
  }
  if (isOrderNumberingResetSeq(item.seq)) {
    return renderModuleSettingOrderNumberingSelectRow(
      item,
      renderOrderNumberingResetSelectHtml(),
    );
  }
  if (isHardwareGlobalDefaultDeviceSeq(item.seq)) {
    return renderModuleSettingOrderNumberingSelectRow(
      item,
      renderHardwareGlobalDefaultDeviceSelect(item.seq),
    );
  }
  if (isOrderTotalRoundingSeq(item.seq)) {
    return renderModuleSettingOrderTotalRoundingRow(item);
  }
  if (isOrderDiscountReasonRequireSeq(item.seq)) {
    return renderModuleSettingOrderDiscountReasonRequireRow(item);
  }
  if (isOrderDiscountReasonSeq(item.seq)) {
    return renderModuleSettingOrderDiscountReasonRow(item);
  }
  if (isKitchenTicketMarginHostSeq(item.seq)) {
    return renderModuleSettingKitchenTicketMarginRow(item);
  }
  if (isKdsLayoutSeq(item.seq)) {
    return renderModuleSettingKdsLayoutRow(item);
  }
  if (isKdsThemeColorSeq(item.seq)) {
    return renderModuleSettingKdsThemeColorRow(item);
  }
  if (isKdsCountSuffixSeq(item.seq)) {
    return renderModuleSettingKdsCountSuffixRow(item);
  }
  if (isKdsOrderTypeStyleHostSeq(item.seq)) {
    return renderModuleSettingKdsOrderTypeStylesRow(item);
  }
  if (isKdsReminderHostSeq(item.seq)) {
    return renderModuleSettingKdsReminderRow(item);
  }
  if (isKdsStatusPipelineHostSeq(item.seq)) {
    return renderModuleSettingKdsStatusPipelineRow(item);
  }
  if (isKdsFlowMapHostSeq(item.seq)) {
    return renderModuleSettingKdsFlowMapRow(item);
  }
  if (isKdsPartialCompleteHostSeq(item.seq)) {
    return renderModuleSettingKdsPartialCompleteRow(item);
  }
  if (isKdsSubitemFlowHostSeq(item.seq)) {
    return renderModuleSettingKdsSubitemFlowRow(item);
  }
  if (isKdsRingDefaultHostSeq(item.seq)) {
    return renderModuleSettingKdsRingDefaultRow(item);
  }
  if (isKdsRingInstanceSeq(item.seq)) {
    return renderModuleSettingKdsRingInstanceRow(item);
  }
  if (isPrintPageHeightSeq(item.seq)) {
    return renderModuleSettingPrintPageHeightRow(item);
  }
  if (isPrintLogoByTicketSeq(item.seq)) {
    return renderModuleSettingPrintLogoByTicketRow(item);
  }
  if (isPrintPrinterPickBeforePrintSeq(item.seq)) {
    return renderModuleSettingPrintPrinterPickRow(item);
  }
  if (isReceiptPrintByMethodSeq(item.seq)) {
    return renderModuleSettingReceiptPrintByMethodRow(item);
  }
  if (isDeleteCardReceiptPrintSeq(item.seq)) {
    return renderModuleSettingDeleteCardReceiptPrintRow(item);
  }
  if (isPackingSlipCopiesSeq(item.seq)) {
    return renderModuleSettingPackingSlipCopiesRow(item);
  }
  if (isPackingSlipPrintToggleSeq(item.seq)) {
    return renderModuleSettingPackingSlipPrintToggleRow(item);
  }
  if (isPackingSlipVoidItemStyleSeq(item.seq)) {
    return renderModuleSettingPackingSlipVoidItemStyleRow(item);
  }
  if (isPaymentReceiptFlowToggleSeq(item.seq)) {
    const toggleHtml = renderModuleSettingToggleSwitch(item);
    return `
        <li class="px-3 py-2.5">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            ${toggleHtml}
          </div>
        </li>`;
  }
  if (isFirstReceiptCopiesSeq(item.seq)) {
    return renderModuleSettingFirstReceiptCopiesRow(item);
  }
  if (isReceiptOnlyNewItemsSeq(item.seq)) {
    return renderModuleSettingReceiptOnlyNewItemsRow(item);
  }
  if (isReceiptDishSpacingSeq(item.seq)) {
    return renderModuleSettingReceiptDishSpacingRow(item);
  }
  if (isReceiptAutoSurchargeHintTextSeq(item.seq)) {
    return renderModuleSettingReceiptAutoSurchargeHintTextRow(item);
  }
  if (isReceiptLayoutFormatToggleSeq(item.seq)) {
    return renderModuleSettingReceiptLayoutFormatToggleRow(item);
  }
  if (isReceiptLineContentToggleSeq(item.seq)) {
    return renderModuleSettingReceiptLineContentToggleRow(item);
  }
  if (isOrderReceiptAfterSubmitSeq(item.seq)) {
    return renderModuleSettingOrderReceiptTriggerByLineRow(
      item,
      renderOrderReceiptAfterSubmitByLineHtml(),
    );
  }
  if (isOrderReceiptPartialPaymentSeq(item.seq)) {
    return renderModuleSettingOrderReceiptTriggerByLineRow(
      item,
      renderOrderReceiptPartialPaymentByLineHtml(),
    );
  }
  if (isOrderPickupSmsChannelSeq(item.seq)) {
    return renderModuleSettingOrderPickupSmsChannelRow(item);
  }
  if (isOrderPickupSmsContentSeq(item.seq)) {
    return renderModuleSettingOrderPickupSmsContentRow(item);
  }
  if (isNotificationCenterTopicsMultiselectSeq(item.seq)) {
    return renderModuleSettingNotificationCenterTopicsRow(item);
  }
  if (isStaffOrderAlertSeq(item.seq)) {
    return renderModuleSettingStaffOrderAlertRow(item);
  }
  if (isNotificationVoiceAlertSeq(item.seq)) {
    return renderModuleSettingNotificationVoiceAlertRow(item);
  }
  if (isWaitlistTicketPrintSeq(item.seq)) {
    return renderModuleSettingWaitlistTicketPrintRow(item);
  }
  if (isTablesideServiceCallCooldownSeq(item.seq)) {
    return renderModuleSettingTablesideServiceCallCooldownRow(item);
  }
  if (isTablesideServiceRequestTypesSeq(item.seq)) {
    return renderModuleSettingTablesideServiceRequestTypesRow(item);
  }
  if (isTablesideServiceCallToggleSeq(item.seq)) {
    return renderModuleSettingTablesideServiceCallMasterRow(item);
  }
  if (isTicketNumberSlipTriggerMultiselectSeq(item.seq)) {
    return renderModuleSettingTicketNumberSlipTriggerRow(item);
  }
  if (isTicketNumberSlipCopiesSeq(item.seq)) {
    return renderModuleSettingTicketNumberSlipCopiesRow(item);
  }
  if (isPackingSlipOrderTypeMultiselectSeq(item.seq)) {
    return renderModuleSettingPackingSlipOrderTypeRow(item);
  }
  if (isDeliveryReceiptCopiesSeq(item.seq)) {
    return renderModuleSettingDeliveryReceiptCopiesRow(item);
  }
  if (isDeliveryPlatformSlipsToggleSeq(item.seq)) {
    return renderModuleSettingDeliveryPlatformSlipsToggleRow(item);
  }
  if (isDeliveryRegionSeq(item.seq)) {
    return renderModuleSettingDeliveryRegionRow(item);
  }
  if (isTeamTimeHhmmSeq(item.seq)) {
    return renderModuleSettingTeamTimeHhmmRow(item);
  }
  if (isTeamTimeInputSeq(item.seq)) {
    return renderModuleSettingTeamTimeInputRow(item);
  }
  if (item.seq === 530 || item.seq === 531) {
    return renderModuleSettingStoreBrandSettingRow(item);
  }
  if (isStoreClosingAlertSeq(item.seq)) {
    return renderModuleSettingStoreClosingAlertRow(item);
  }
  if (isStoreRestaurantModeRadioSeq(item.seq)) {
    return renderModuleSettingStoreRestaurantModeRow(item);
  }
  if (isStoreCountryRegionRadioSeq(item.seq)) {
    return renderModuleSettingStoreCountryRegionRow(item);
  }
  if (isStoreBasicInfoHostSeq(item.seq)) {
    return renderModuleSettingStoreBasicInfoRow(item);
  }
  if (isStoreBusinessHoursSeq(item.seq)) {
    return renderModuleSettingStoreBusinessHoursRow(item);
  }
  if (isStoreBusinessHourExceptionsSeq(item.seq)) {
    return renderModuleSettingStoreBusinessHourExceptionsRow(item);
  }
  if (isStoreBrandManagementSeq(item.seq)) {
    return renderModuleSettingStoreBrandManagementRow(item);
  }
  if (isStoreRestaurantLogoSeq(item.seq)) {
    return renderModuleSettingStoreRestaurantLogoRow(item);
  }
  if (isPrintDishCodeByTicketSeq(item.seq)) {
    return renderModuleSettingPrintDishCodeByTicketRow(item);
  }
  if (isTakeoutEnhancedDisplaySeq(item.seq)) {
    return renderModuleSettingTakeoutEnhancedDisplayRow(item);
  }
  if (isTableSelectionPageSeq(item.seq)) {
    return renderModuleSettingTableSelectionPageRow(item);
  }
  if (isSingleTableNoMultiOrderSeq(item.seq)) {
    return renderModuleSettingSingleTableNoMultiOrderRow(item);
  }
  if (isAutoClearTableSeq(item.seq)) {
    return renderModuleSettingAutoClearTableRow(item);
  }
  if (isClearTableButtonSeq(item.seq)) {
    return renderModuleSettingClearTableButtonRow(item);
  }
  if (isClearTableClientNotificationSeq(item.seq)) {
    return renderModuleSettingClearTableClientNotificationRow(item);
  }
  if (isAllowChangeServerSeq(item.seq)) {
    return renderModuleSettingAllowChangeServerRow(item);
  }
  if (isPartySizeSelectionPageSeq(item.seq)) {
    return renderModuleSettingPartySizeSelectionPageRow(item);
  }
  if (isPreOrderTableChangeSeq(item.seq)) {
    return renderModuleSettingPreOrderTableChangeRow(item);
  }
  if (isLineMergeMatrixHostSeq(item.seq)) {
    return renderModuleSettingLineMergeMatrixRow(item);
  }
  if (isModuleSettingLocaleSelectSeq(item.seq)) {
    return renderModuleSettingLocaleSelectRow(item);
  }
  if (isSystemDefaultLocaleSeq(item.seq)) {
    return renderModuleSettingSystemDefaultLocaleRow(item);
  }
  if (isDefaultMainScreenSeq(item.seq)) {
    return renderModuleSettingDefaultMainScreenRow(item);
  }
  if (isHomePasswordAuthSeq(item.seq)) {
    return renderModuleSettingHomePasswordAuthRow(item);
  }
  if (isMaxGuestsPerOrderSeq(item.seq)) {
    return renderModuleSettingMaxGuestsPerOrderRow(item);
  }
  if (isGuestChangePartySizeSeq(item.seq)) {
    return renderModuleSettingGuestChangePartySizeRow(item);
  }
  if (isChildExcludedFromOrderLimitSeq(item.seq)) {
    return renderModuleSettingChildExcludedFromOrderLimitRow(item);
  }
  if (isSendKitchenWholeOrderSeq(item.seq)) {
    return renderModuleSettingSendKitchenWholeOrderRow(item);
  }
  if (isSendKitchenAfterCheckoutSeq(item.seq)) {
    return renderModuleSettingSendKitchenAfterCheckoutRow(item);
  }
  if (isAutoKitchenSendPaymentSeq(item.seq)) {
    return renderModuleSettingAutoKitchenSendPaymentRow(item);
  }
  if (isGuestEmenuAuthPageSeq(item.seq)) {
    return renderModuleSettingGuestEmenuAuthPageRow(item);
  }
  if (isGuestCategoryModeSeq(item.seq)) {
    return renderModuleSettingGuestCategoryModeRow(item);
  }
  if (isHotpotBaseRequiredSeq(item.seq)) {
    return renderModuleSettingHotpotBaseRequiredRow(item);
  }
  if (isHotpotBaseStillShowSeq(item.seq)) {
    return renderModuleSettingHotpotBaseStillShowRow(item);
  }
  if (isHotpotBaseOrderModeSeq(item.seq)) {
    return renderModuleSettingHotpotBaseOrderModeRow(item);
  }
  if (isHotpotHalfSurchargeSeq(item.seq)) {
    return renderModuleSettingHotpotHalfSurchargeRow(item);
  }
  if (isGuestKioskFlowPageSeq(item.seq)) {
    return renderModuleSettingGuestKioskFlowPageRow(item);
  }
  if (isEmenuServerReadonlyDishSeq(item.seq)) {
    return renderModuleSettingEmenuServerReadonlyDishRow(item);
  }
  if (isViewonlyDishRuleSeq(item.seq)) {
    return renderModuleSettingViewonlyDishRuleRow(item);
  }
  if (isGuestMenuCartSeq(item.seq)) {
    return renderModuleSettingGuestMenuCartRow(item);
  }
  if (isMenusifuBrandLogoSeq(item.seq)) {
    return renderModuleSettingMenusifuBrandLogoRow(item);
  }
  if (isGuestMenuClassificationModeSeq(item.seq)) {
    return renderModuleSettingGuestMenuClassificationModeRow(item);
  }
  if (isGuestEmenuProModeSeq(item.seq)) {
    return renderModuleSettingGuestEmenuProModeRow(item);
  }
  if (isGuestMenuClassNameDisplaySeq(item.seq)) {
    return renderModuleSettingGuestMenuClassNameDisplayRow(item);
  }
  if (isGuestMenuImageModeSeq(item.seq)) {
    return renderModuleSettingGuestMenuImageModeRow(item);
  }
  if (isGuestMenuLineToggleSeq(item.seq)) {
    return renderModuleSettingGuestMenuLineToggleRow(item);
  }
  if (isGuestMenuNavPositionSeq(item.seq)) {
    return renderModuleSettingGuestMenuNavPositionRow(item);
  }
  if (isGuestMenuStructureSeq(item.seq)) {
    return renderModuleSettingGuestMenuStructureRow(item);
  }
  if (isGuestMenuDishNameFontSeq(item.seq)) {
    return renderModuleSettingGuestMenuDishNameFontRow(item);
  }
  if (isOrderRemarkSeq(item.seq)) {
    return renderModuleSettingOrderRemarkRow(item);
  }
  if (isReceiptSignatureLineSeq(item.seq)) {
    return renderModuleSettingReceiptSignatureLineRow(item);
  }
  if (isProductRemarkSeq(item.seq)) {
    return renderModuleSettingProductRemarkRow(item);
  }
  if (isComboSubitemRemarkSeq(item.seq)) {
    return renderModuleSettingComboSubitemRemarkRow(item);
  }
  if (isPosKitchenSendTriggerSeq(item.seq)) {
    return renderModuleSettingPosKitchenSendTriggerRow(item);
  }
  if (isKitchenLineEditSeq(item.seq)) {
    return renderModuleSettingKitchenLineEditRow(item);
  }
  if (isPosCheckoutEntryLinesSeq(item.seq)) {
    return renderModuleSettingPosCheckoutEntryLinesRow(item);
  }
  if (isPostOrderKitchenSendModeSeq(item.seq)) {
    return renderModuleSettingPostOrderKitchenSendModeRow(item);
  }
  if (isDelayedKitchenSendSeq(item.seq)) {
    return renderModuleSettingDelayedKitchenSendRow(item);
  }
  if (isKitchenSendPasswordAuthSeq(item.seq)) {
    return renderModuleSettingKitchenSendPasswordAuthRow(item);
  }
  if (isPosSessionSecuritySeq(item.seq)) {
    return renderModuleSettingPosSessionSecurityRow(item);
  }
  if (isOrderDisplaySeatSeq(item.seq)) {
    return renderModuleSettingOrderDisplaySeatRow(item);
  }
  if (isTimedMenuDisplaySeq(item.seq)) {
    return renderModuleSettingTimedMenuDisplayRow(item);
  }
  if (isMenuSourceModeRadioSeq(item.seq)) {
    return renderModuleSettingMenuSourceModeRow(item);
  }
  if (isModuleSettingLocaleDefaultSeq(item.seq)) {
    return renderModuleSettingLocaleDefaultRow(item);
  }
  if (isModuleSettingGenericFormRowSeq(item.seq)) {
    return renderModuleSettingFormRow(item);
  }
  if (isGuestDishDetailDisplaySeq(item.seq)) {
    return renderModuleSettingGuestDishDetailDisplayRow(item);
  }
  if (isGuestDiningDurationLimitSeq(item.seq)) {
    return renderModuleSettingGuestDiningDurationLimitRow(item);
  }
  if (isGuestDiningDurationSeq(item.seq)) {
    return renderModuleSettingGuestDiningDurationRow(item);
  }
  if (isGuestOrderPlaceIntervalSeq(item.seq)) {
    return renderModuleSettingGuestOrderPlaceIntervalRow(item);
  }
  if (isGuestOrderIntervalAllowCartSeq(item.seq)) {
    return renderModuleSettingGuestOrderIntervalAllowCartRow(item);
  }
  if (isGuestMenuOrderIntervalSeq(item.seq)) {
    return renderModuleSettingGuestMenuOrderIntervalRow(item);
  }
  if (isGuestMenuIntervalAllowCartSeq(item.seq)) {
    return renderModuleSettingGuestMenuIntervalAllowCartRow(item);
  }
  if (isWaitTimeCalculationSeq(item.seq)) {
    return renderModuleSettingWaitTimeCalculationRow(item);
  }
  if (isWaitTimeDisplayCurrentOrderSeq(item.seq)) {
    return renderModuleSettingWaitTimeDisplayCurrentOrderRow(item);
  }
  if (isWaitTimeDisplayRangeSeq(item.seq)) {
    return renderModuleSettingWaitTimeDisplayRangeRow(item);
  }
  if (isWaitTimeDisplayStyleSeq(item.seq)) {
    return renderModuleSettingWaitTimeDisplayStyleRow(item);
  }
  if (isWaitTimeDisplayToggleSeq(item.seq)) {
    return renderModuleSettingRow(item);
  }
  if (isCustomDividerNameSeq(item.seq)) {
    ensureCustomDividerNameToggleMigrated();
    const on = readModuleSettingToggleOn(item.seq);
    return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderModuleSettingToggleSwitch(item)}</div>
            </div>
            ${renderCustomDividerNamePanelHtml(on)}
          </div>
        </li>`;
  }
  if (isEmenuCustomMessageSeq(item.seq)) {
    return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="border-b border-border px-4 py-3">
            ${renderModuleSettingTitleBlock(item)}
            ${renderEmenuCustomMessagePanelHtml()}
          </div>
        </li>`;
  }
  if (isModuleSettingNestedParentSeq(item.seq)) {
    return renderModuleSettingNestedParentRow(item);
  }
  if (isPosButtonVisibilitySeq(item.seq)) {
    return renderModuleSettingPosButtonVisibilityRow(item);
  }
  const toggleHtml = isModuleSettingToggleSeq(item.seq)
    ? renderModuleSettingToggleSwitch(item)
    : "";
  return `
        <li class="px-3 py-2.5">
          <div class="flex items-start justify-between gap-3">
            <div class="min-w-0 flex-1">${renderModuleSettingTitleBlock(item)}</div>
            ${toggleHtml}
          </div>
        </li>`;
}

function syncModuleSettingToggleButton(btn: HTMLButtonElement): void {
  const on = btn.getAttribute("aria-checked") === "true";
  const knob = btn.querySelector("span");
  if (knob) {
    knob.classList.toggle("translate-x-5", on);
    knob.classList.toggle("translate-x-0.5", !on);
  }
  for (const cls of MODULE_SETTING_TOGGLE_TRACK_ON.split(/\s+/)) {
    btn.classList.toggle(cls, on);
  }
  for (const cls of MODULE_SETTING_TOGGLE_TRACK_OFF.split(/\s+/)) {
    btn.classList.toggle(cls, !on);
  }
  const group = btn.closest("[data-module-setting-toggle-group]");
  const offLabel = group?.querySelector("[data-toggle-off-label]");
  const onLabel = group?.querySelector("[data-toggle-on-label]");
  if (offLabel) offLabel.className = moduleSettingToggleOffLabelClass(on);
  if (onLabel) onLabel.className = moduleSettingToggleOnLabelClass(on);
}

/** 将指定 seq 的开关 UI 同步为给定状态（设置页、嵌入设置区等） */
function syncModuleSettingToggleToDom(seq: number, on: boolean): void {
  document
    .querySelectorAll<HTMLButtonElement>(`[data-module-setting-toggle="${seq}"]`)
    .forEach((btn) => {
      btn.setAttribute("aria-checked", on ? "true" : "false");
      btn.title = on ? t("moduleSettings.toggleOn") : t("moduleSettings.toggleOff");
      syncModuleSettingToggleButton(btn);
    });
  document
    .querySelectorAll<HTMLInputElement>(`[data-line-merge-ticket-seq="${seq}"]`)
    .forEach((input) => {
      input.checked = on;
    });
  document
    .querySelectorAll<HTMLInputElement>(`[data-daily-close-cash-option-seq="${seq}"]`)
    .forEach((input) => {
      input.checked = on;
    });
}

function runModuleSettingToggleSideEffects(seq: number, next: boolean): void {
      if (isGuestDishDetailDisplaySeq(seq)) {
        setGuestDishDetailPanelVisible(next);
      }
      if (isGuestDiningDurationSeq(seq)) {
        setGuestDiningDurationPanelVisible(seq, next);
        refreshGuestDiningDurationLimitDependencies();
      }
      if (isGuestOrderPlaceIntervalSeq(seq)) {
        setGuestOrderPlaceIntervalPanelVisible(next);
        setGuestOrderIntervalAllowCartPanelVisible(next);
      }
      if (isGuestMenuOrderIntervalSeq(seq)) {
        setGuestMenuOrderIntervalPanelVisible(next);
        setGuestMenuIntervalAllowCartPanelVisible(next);
      }
      if (isWaitTimeDisplayToggleSeq(seq)) {
        setWaitTimeDisplayLinesPanelVisible(seq, next);
        setModuleSettingNestedPanelVisible(seq, next);
      } else if (isMenuOrderLimitDishRuleSeq(seq)) {
        setModuleSettingNestedPanelVisible(seq, next);
        refreshMenuOrderLimitTabBadges();
      } else if (isMenuOrderLimitPageSettingSeq(seq)) {
        refreshMenuOrderLimitTabBadges();
      } else if (isModuleSettingNestedParentSeq(seq)) {
        setModuleSettingNestedPanelVisible(seq, next);
      }
      if (isStoreClosingAlertSeq(seq)) {
        setStoreClosingAlertPanelVisible(seq, next);
      }
      if (isDeleteCardReceiptPrintSeq(seq)) {
        setDeleteCardReceiptCopiesPanelVisible(seq, next);
      }
      if (isPackingSlipVoidItemStyleSeq(seq)) {
        setPackingSlipVoidStylePanelVisible(seq, next);
      }
      if (isTableSelectionPageSeq(seq)) {
        setTableSelectionPagePanelVisible(seq, next);
      }
      if (isSingleTableNoMultiOrderSeq(seq)) {
        setSingleTableNoMultiOrderPanelVisible(seq, next);
      }
      if (isStaffOrderAlertSeq(seq)) {
        setStaffOrderAlertPanelVisible(seq, next);
      }
      if (isAutoClearTableSeq(seq)) {
        setAutoClearTablePanelVisible(seq, next);
      }
      if (isClearTableButtonSeq(seq)) {
        if (next) ensureClearTableButtonLinesDefault();
        syncClearTableButtonLinesWithMaster(next);
        setClearTableButtonPanelVisible(seq, next);
      }
      if (isClearTableClientNotificationSeq(seq)) {
        setClearTableClientNotificationPanelVisible(seq, next);
      }
      if (isAllowChangeServerSeq(seq)) {
        setAllowChangeServerPanelVisible(seq, next);
      }
      if (isHomePasswordAuthSeq(seq)) {
        setHomePasswordAuthPanelVisible(seq, next);
      }
      if (isGuestChangePartySizeSeq(seq)) {
        setGuestChangePartySizePanelVisible(seq, next);
      }
      if (isChildExcludedFromOrderLimitSeq(seq)) {
        setChildExcludedFromOrderLimitPanelVisible(seq, next);
      }
      if (isTablesideServiceCallToggleSeq(seq)) {
        if (next) ensureTablesideServiceCallLinesDefault(seq);
        setTablesideServiceCallPanelVisible(seq, next);
      }
      if (isSendKitchenWholeOrderSeq(seq)) {
        setSendKitchenWholeOrderPanelVisible(seq, next);
      }
      if (isSendKitchenAfterCheckoutSeq(seq)) {
        setSendKitchenAfterCheckoutPanelVisible(seq, next);
      }
      if (isAutoKitchenSendPaymentSeq(seq)) {
        setAutoKitchenSendPaymentPanelVisible(seq, next);
      }
      if (isGuestEmenuAuthPageSeq(seq)) {
        setGuestEmenuAuthPagePanelVisible(seq, next);
      }
      if (isGuestCategoryModeSeq(seq)) {
        setGuestCategoryModePanelVisible(seq, next);
      }
      if (isHotpotBaseRequiredSeq(seq)) {
        setHotpotBaseRequiredPanelVisible(next);
      }
      if (isHotpotBaseStillShowSeq(seq)) {
        setHotpotBaseStillShowPanelVisible(next);
      }
      if (isHotpotBaseOrderModeSeq(seq)) {
        setHotpotBaseOrderModePanelVisible(next);
      }
      if (isHotpotHalfSurchargeSeq(seq)) {
        setHotpotHalfSurchargePanelVisible(next);
      }
      if (isGuestKioskFlowPageSeq(seq)) {
        setGuestKioskFlowPagePanelVisible(seq, next);
      }
      if (isEmenuServerReadonlyDishSeq(seq)) {
        setEmenuServerReadonlyDishPanelVisible(seq, next);
      }
      if (isViewonlyDishRuleSeq(seq)) {
        setViewonlyDishRulePanelVisible(seq, next);
      }
      if (isGuestMenuCartSeq(seq)) {
        setGuestMenuCartPanelVisible(seq, next);
      }
      if (isMenusifuBrandLogoSeq(seq)) {
        setMenusifuBrandLogoPanelVisible(next);
      }
      if (isGuestMenuClassificationModeSeq(seq)) {
        setGuestMenuClassificationModePanelVisible(next);
      }
      if (isGuestEmenuProModeSeq(seq)) {
        if (next) ensureGuestEmenuProModeLinesDefault();
        setGuestEmenuProModePanelVisible(next);
      }
      if (isGuestMenuClassNameDisplaySeq(seq)) {
        setGuestMenuClassNameDisplayPanelVisible(next);
      }
      if (isGuestMenuLineToggleSeq(seq)) {
        if (next) ensureGuestMenuLineToggleLinesDefault(seq);
        setGuestMenuLineTogglePanelVisible(seq, next);
      }
      if (isGuestMenuStructureSeq(seq)) {
        if (next) ensureGuestMenuStructureLinesDefault(seq);
        setGuestMenuStructurePanelVisible(seq, next);
      }
      if (isOrderRemarkSeq(seq)) {
        setOrderRemarkPanelVisible(seq, next);
      }
      if (isProductRemarkSeq(seq)) {
        setProductRemarkPanelVisible(next);
      }
      if (isComboSubitemRemarkSeq(seq)) {
        setComboSubitemRemarkPanelVisible(seq, next);
      }
      if (isKdsPartialCompleteHostSeq(seq)) {
        setKdsPartialFlowSelectEnabled(next);
      }
      if (isKdsSubitemFlowHostSeq(seq)) {
        setKdsSubitemDisableMainClickVisible(next);
      }
      if (isPosKitchenSendTriggerSeq(seq)) {
        setPosKitchenSendTriggerPanelVisible(seq, next);
      }
      if (isKitchenLineEditSeq(seq)) {
        if (next) ensureKitchenLineEditLinesDefault();
        setKitchenLineEditPanelVisible(seq, next);
      }
      if (isPosCheckoutEntryLinesSeq(seq)) {
        if (next) ensurePosCheckoutEntryLinesDefault(seq);
        setPosCheckoutEntryLinesPanelVisible(seq, next);
      }
      if (isKitchenSendPasswordAuthSeq(seq)) {
        setKitchenSendPasswordAuthPanelVisible(seq, next);
      }
      if (isPosSessionSecurityToggleSeq(seq)) {
        setPosSessionSecurityPanelVisible(seq, next);
      }
      if (isOrderDisplaySeatSeq(seq)) {
        setOrderDisplaySeatPanelVisible(next);
      }
      if (isCourseSequenceModeSeq(seq)) {
        setCourseSequenceModePanelVisible(seq, next);
      }
      if (isDishSequenceIdDisplaySeq(seq)) {
        setDishSequenceIdDisplayPanelVisible(seq, next);
      }
      if (isPosOrderCartPosLinesSeq(seq)) {
        if (next) ensurePosOrderCartPosLinesDefault(seq);
        setPosOrderCartPosLinesPanelVisible(seq, next);
      }
      if (isPosFindOrderListSeq(seq)) {
        if (next) ensurePosFindOrderListLinesDefault(seq);
        setPosFindOrderListPanelVisible(seq, next);
      }
      if (isPosMenuScopeLinesSeq(seq)) {
        if (next) ensurePosMenuScopeLinesDefault(seq);
        setPosMenuScopeLinesPanelVisible(seq, next);
      }
      if (isPosMenuUiLayoutLinesSeq(seq)) {
        if (next) ensurePosMenuUiLayoutLinesDefault(seq);
        setPosMenuUiLayoutLinesPanelVisible(seq, next);
      }
      if (isDefaultMainScreenSeq(seq)) {
        if (next) ensureDefaultMainScreenLinesDefault();
        setDefaultMainScreenPanelVisible(next);
      }
      if (isPosComboOrderingSeq(seq)) {
        if (next) ensurePosComboOrderingLinesDefault(seq);
        setPosComboOrderingPanelVisible(seq, next);
      }
      if (isPosButtonVisibilitySeq(seq)) {
        setPosButtonVisibilityPanelVisible(seq, next);
      }
      if (isCustomDividerNameSeq(seq)) {
        setCustomDividerNamePanelVisible(seq, next);
      }
      if (isPartySizeSelectionPageSeq(seq)) {
        setPartySizeSelectionPagePanelVisible(seq, next);
      }
      if (isTipAlertRatioSeq(seq)) {
        setTipAlertRatioPanelVisible(seq, next);
      }
      if (isTipReceiptSuggestionSeq(seq)) {
        setReceiptTipSuggestionPanelVisible(seq, next);
      }
      if (isDailySettlementEnableSeq(seq)) {
        setDailyCloseEnabledPanelVisible(seq, next);
        setDailyCloseCashOptionRowsEnabled(next);
      }
      if (isCashDrawerVarianceAlertSeq(seq)) {
        setCashDrawerVarianceAlertPanelVisible(seq, next);
      }
      if (isGuestNamePageSeq(seq)) {
        setGuestNamePagePanelVisible(seq, next);
      }
      if (isGuestPhoneDisplayPageSeq(seq)) {
        setGuestPhoneDisplayPagePanelVisible(seq, next);
      }
      if (isGuestPhoneRequiredSeq(seq)) {
        setGuestPhoneRequiredPanelVisible(seq, next);
      }
      if (isTableDeliveryMealCardSeq(seq)) {
        setTableDeliveryMealCardPanelVisible(seq, next);
      }
      if (isLevelUpIntegrationSeq(seq)) {
        setLevelUpIntegrationPanelVisible(seq, next);
      }
      if (isCloudEmployeeSyncSeq(seq)) {
        syncExternalIntegrationsUrlFields(next);
      }
      if (isSevenShiftsIntegrationSeq(seq)) {
        setSevenShiftsIntegrationPanelVisible(seq, next);
      }
      if (isAdvancedServiceSwitchSeq(seq)) {
        setAdvancedServiceSwitchPanelVisible(seq, next);
      }
      if (isMemberRegistrationFieldSeq(seq)) {
        if (next) ensureMemberRegistrationFieldLinesDefault(seq);
        setMemberRegistrationFieldLinesPanelVisible(seq, next);
      }
      if (isPointsDishAuthOrderSeq(seq)) {
        setPointsDishAuthOrderPanelVisible(seq, next);
      }
      if (isRuleHitPasswordAuthSeq(seq)) {
        setRuleHitPasswordAuthPanelVisible(next);
      }
      if (isMemberPointsToggleFieldSeq(seq)) {
        if (next) ensureMemberPointsToggleFieldLinesDefault(seq);
        setMemberPointsToggleFieldLinesPanelVisible(seq, next);
      }
      if (isPromoLotteryCustomAnimSeq(seq)) {
        setPromoLotteryCustomAnimPanelVisible(seq, next);
      }
}

/** 持久化开关并联动设置页 UI（设置页点击与 AI 助手共用） */
function applyModuleSettingToggleChange(seq: number, next: boolean): void {
  const byLineId = getActiveFohByLineIdFromDom();
  const currentPath = readAppHashPath();
  const isActiveFohByLine = Boolean(
    byLineId && isFohSettingsByLinePath(currentPath),
  );
  if (isGuestDiningDurationLimitSeq(seq) && !isActiveFohByLine) {
    refreshGuestDiningDurationLimitDependencies();
    return;
  }
  if (
    byLineId &&
    isActiveFohByLine &&
    isGuestDiningDurationSeq(seq) &&
    !isGuestDiningDurationLineLimitEnabled(byLineId)
  ) {
    refreshGuestDiningDurationLimitDependencies();
    return;
  }
  const before =
    byLineId && isActiveFohByLine
      ? readFohByLineToggleState(seq, byLineId)
      : readModuleSettingToggleOn(seq);
  if (before === next) return;

  const activeEditContext = getActiveSettingEditContext();
  const pageKeyFromCurrent = resolveCurrentPageSaveKey(currentPath);
  const settingsPath = activeEditContext?.mode === "search"
    ? resolveSettingsPathForSeq(seq) ?? activeEditContext.settingsPath
    : isPageBatchSavePath(pageKeyFromCurrent)
      ? pageKeyFromCurrent
    : currentPath.startsWith("/operations/queue-call/settings")
      ? getModuleSettingsBasePath(currentPath) ?? "/operations/queue-call/settings"
      : resolveSettingsPathForSeq(seq) ?? resolveSettingsPathForChange(String(seq));

  const lineLabel = byLineId
    ? formatProductLineList([byLineId]).replace("（无）", byLineId)
    : undefined;
  const fullLabel = byLineId
    ? `${getSettingTitleBySeq(seq)}（${lineLabel} 产线）`
    : undefined;

  const deferBatchSave = Boolean(
    activeEditContext?.mode === "search" || (settingsPath && isPageBatchSavePath(settingsPath)),
  );

  if (deferBatchSave) {
    const pageKey = activeEditContext?.scopeKey ?? resolvePageSaveKey(settingsPath!);
    if (byLineId && isActiveFohByLine) {
      if (isGuestDiningDurationLimitSeq(seq)) {
        writeFohByLineToggleState(seq, byLineId, next);
      } else {
        setPageDraftFohToggle(pageKey, seq, byLineId, next);
      }
      runFohByLineToggleSideEffects(seq, next);
      refreshGuestDiningDurationLimitDependencies();
      requestAnimationFrame(() => applyFohByLineUiSuppressions());
    } else {
      setPageDraftToggle(pageKey, seq, next);
      runModuleSettingToggleSideEffects(seq, next);
    }
    recordModuleSettingDeploymentChange({
      seq,
      fullLabel,
      kind: "toggle",
      before,
      after: next,
      settingsPath,
    });
    syncModuleSettingToggleToDom(seq, next);
    notifyConfigSaved(settingsPath);
    return;
  }

  if (byLineId && isActiveFohByLine) {
    writeFohByLineToggleState(seq, byLineId, next);
    runFohByLineToggleSideEffects(seq, next);
    refreshGuestDiningDurationLimitDependencies();
    requestAnimationFrame(() => applyFohByLineUiSuppressions());
  } else {
    writeModuleSettingToggleOn(seq, next);
    runModuleSettingToggleSideEffects(seq, next);
  }

  recordModuleSettingDeploymentChange({
    seq,
    fullLabel,
    kind: "toggle",
    before,
    after: next,
    settingsPath,
  });
  syncModuleSettingToggleToDom(seq, next);
  window.dispatchEvent(
    new CustomEvent("menusifu:module-setting-changed", {
      detail: { seq, on: next, settingsPath },
    }),
  );
}

/** AI 复杂改配后同步设置页表单 / 多选 / 产线等控件 */
function syncModuleSettingAiMutations(mutations: AiSettingMutation[]): void {
  for (const m of mutations) {
    switch (m.kind) {
      case "toggle":
        applyModuleSettingToggleChange(m.seq, m.on);
        break;
      case "checkbox":
        document
          .querySelectorAll<HTMLInputElement>(`[data-module-setting-checkbox="${m.fieldId}"]`)
          .forEach((input) => {
            input.checked = m.checked;
          });
        break;
      case "radio": {
        document
          .querySelectorAll<HTMLInputElement>(`[data-module-setting-radio="${m.fieldId}"]`)
          .forEach((input) => {
            input.checked = input.value === m.value;
          });
        syncModuleSettingConditionalPanels(m.fieldId);
        const checked = document.querySelector<HTMLInputElement>(
          `[data-module-setting-radio="${m.fieldId}"]:checked`,
        );
        if (checked?.name) syncModuleSettingRadioGroupDisabled(checked.name, m.value);
        break;
      }
      case "number":
        document
          .querySelectorAll<HTMLInputElement>(
            `[data-module-setting-number="${m.fieldId}"], [data-module-setting-field="${m.fieldId}"]`,
          )
          .forEach((input) => {
            input.value = String(m.value);
          });
        break;
      case "text":
        document
          .querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(
            `[data-module-setting-text="${m.fieldId}"]`,
          )
          .forEach((el) => {
            el.value = m.value;
            syncModuleSettingTextCounter(el);
          });
        break;
      case "color":
        document
          .querySelectorAll<HTMLInputElement>(`[data-module-setting-color="${m.fieldId}"]`)
          .forEach((input) => {
            input.value = m.value;
          });
        break;
      case "foh-line": {
        document
          .querySelectorAll<HTMLInputElement>(
            `[data-pos-menu-scope-line="${m.lineId}"][data-pos-menu-scope-lines-seq="${m.seq}"]`,
          )
          .forEach((input) => {
            input.checked = m.on;
          });
        const masterOn = readFohByLineToggleState(m.seq, m.lineId as FohLineNavId);
        runFohByLineToggleSideEffects(m.seq, masterOn);
        requestAnimationFrame(() => applyFohByLineUiSuppressions());
        break;
      }
      case "order-type": {
        const fieldId = isKitchenOrderTypeMultiselectSeq(m.seq)
          ? kitchenOrderTypeCheckboxFieldId(m.seq, m.code)
          : packingSlipOrderTypeCheckboxFieldId(m.seq, m.code);
        document
          .querySelectorAll<HTMLInputElement>(`[data-module-setting-checkbox="${fieldId}"]`)
          .forEach((input) => {
            input.checked = m.checked;
          });
        break;
      }
      case "aviato-scope":
        document
          .querySelectorAll<HTMLInputElement>(`[data-aviato-service-scope="${m.scopeId}"]`)
          .forEach((input) => {
            input.checked = m.checked;
          });
        break;
    }
  }
}

function bindModuleSettingsToggles(): void {
  document.querySelectorAll<HTMLButtonElement>("[data-module-setting-toggle]").forEach((btn) => {
    const seq = Number(btn.getAttribute("data-module-setting-toggle"));
    if (seq) {
      const on = readModuleSettingToggleOn(seq);
      btn.setAttribute("aria-checked", on ? "true" : "false");
      btn.title = on ? t("moduleSettings.toggleOn") : t("moduleSettings.toggleOff");
    }
    syncModuleSettingToggleButton(btn);
    if (btn.dataset.moduleSettingToggleBound === "1") return;
    btn.dataset.moduleSettingToggleBound = "1";
    btn.addEventListener("click", () => {
      if (btn.disabled) return;
      const clickSeq = Number(btn.getAttribute("data-module-setting-toggle"));
      if (!clickSeq) return;
      const next = btn.getAttribute("aria-checked") !== "true";
      applyModuleSettingToggleChange(clickSeq, next);
    });
  });
}

function syncModuleSettingTextCounter(
  el: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement,
): void {
  if (el.tagName === "SELECT") return;
  const max = Number(el.getAttribute("data-max-length") ?? "0");
  if (!max) return;
  const slot = el.tagName === "TEXTAREA" ? "content" : "title";
  const wrap = el.closest("[data-copy-form-field]");
  const counter = wrap?.querySelector(`[data-text-counter="${slot}"]`);
  if (counter) counter.textContent = moduleSettingTextCounter(el.value.length, max);
}

function bindModuleSettingsNestedFields(): void {
  document.querySelectorAll<HTMLInputElement>("[data-module-setting-field]").forEach((input) => {
    if (input.dataset.moduleSettingFieldBound === "1") return;
    input.dataset.moduleSettingFieldBound = "1";
    const fieldId = input.getAttribute("data-module-setting-field");
    if (!fieldId) return;
    const error = input.closest("[data-module-setting-number]")?.querySelector("[data-module-setting-number-error]");
    const syncValidity = () => {
      input.setAttribute("aria-invalid", String(!input.validity.valid));
      if (!error) return;
      const { badInput, valueMissing, valid } = input.validity;
      error.textContent = valid ? "" : badInput ? "请输入数字" : valueMissing ? "请输入数值" : input.max
        ? `请输入 ${input.min}–${input.max} 之间的数值`
        : `请输入不小于 ${input.min} 的整数`;
    };
    const persist = () => {
      if (error) {
        syncValidity();
        if (!input.validity.valid) return;
      }
      const n = Number(input.value);
      if (Number.isFinite(n)) writeModuleSettingFieldNumber(fieldId, n, error ? Number(input.dataset.defaultValue) : undefined);
    };
    input.addEventListener("change", persist);
    input.addEventListener("blur", persist);
    if (error) {
      input.addEventListener("invalid", syncValidity);
      input.addEventListener("input", () => {
        if (input.getAttribute("aria-invalid") === "true") syncValidity();
      });
    }
  });

  document
    .querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(
      "[data-module-setting-text]",
    )
    .forEach((el) => {
    if (el.dataset.moduleSettingTextBound === "1") return;
    if (el.hasAttribute("data-module-setting-readonly")) return;
    el.dataset.moduleSettingTextBound = "1";
    const fieldId = el.getAttribute("data-module-setting-text");
    if (!fieldId) return;
    syncModuleSettingTextCounter(el);
    const persist = () => {
      const max = Number(el.getAttribute("maxlength") ?? "0");
      const value = max > 0 ? el.value.slice(0, max) : el.value;
      if (el.value !== value) el.value = value;
      writeModuleSettingText(fieldId, value);
      syncModuleSettingTextCounter(el);
    };
    el.addEventListener("input", persist);
    el.addEventListener("change", persist);
    el.addEventListener("blur", persist);
  });
}

function bindModuleSettingsFormControls(): void {
  document.querySelectorAll<HTMLInputElement>("[data-module-setting-checkbox]").forEach((input) => {
    if (input.dataset.moduleSettingFormBound === "1") return;
    input.dataset.moduleSettingFormBound = "1";
    const fieldId = input.getAttribute("data-module-setting-checkbox");
    if (!fieldId) return;
    input.addEventListener("change", () => {
      writeModuleSettingCheckbox(fieldId, input.checked, input.closest("[data-brand-channel-settings]") ? true : undefined);
    });
  });

  document.querySelectorAll<HTMLInputElement>("[data-module-setting-radio]").forEach((input) => {
    if (input.dataset.moduleSettingFormBound === "1") return;
    input.dataset.moduleSettingFormBound = "1";
    const fieldId = input.getAttribute("data-module-setting-radio");
    const groupName = input.name;
    if (!fieldId || !groupName) return;
    const onChange = () => {
      if (!input.checked) return;
      writeModuleSettingRadio(fieldId, input.value);
      syncModuleSettingRadioGroupDisabled(groupName, input.value);
      syncModuleSettingConditionalPanels(fieldId);
    };
    input.addEventListener("change", onChange);
    if (input.checked) {
      syncModuleSettingRadioGroupDisabled(groupName, input.value);
      syncModuleSettingConditionalPanels(fieldId);
    }
  });
  syncModuleSettingConditionalPanels();

  document.querySelectorAll<HTMLInputElement>("[data-module-setting-color]").forEach((input) => {
    if (input.dataset.moduleSettingFormBound === "1") return;
    input.dataset.moduleSettingFormBound = "1";
    const fieldId = input.getAttribute("data-module-setting-color");
    if (!fieldId) return;
    input.addEventListener("input", () => writeModuleSettingColor(fieldId, input.value));
    input.addEventListener("change", () => writeModuleSettingColor(fieldId, input.value));
  });

  document.querySelectorAll<HTMLInputElement>("[data-module-setting-number]").forEach((input) => {
    if (input.dataset.moduleSettingFormBound === "1") return;
    input.dataset.moduleSettingFormBound = "1";
    const fieldId = input.getAttribute("data-module-setting-number");
    if (!fieldId) return;
    const min = Number(input.getAttribute("min") ?? "-Infinity");
    const max = Number(input.getAttribute("max") ?? "Infinity");
    const precisionRaw = input.getAttribute("data-module-setting-number-precision");
    const precision =
      precisionRaw != null && Number.isFinite(Number(precisionRaw))
        ? Math.max(0, Math.min(4, Math.floor(Number(precisionRaw))))
        : 0;
    const persist = () => {
      const n = Number(input.value);
      if (!Number.isFinite(n)) return;
      let clamped = Math.min(max, Math.max(min, n));
      if (precision > 0) {
        const factor = 10 ** precision;
        clamped = Math.round(clamped * factor) / factor;
      } else {
        clamped = Math.round(clamped);
      }
      input.value = String(clamped);
      writeModuleSettingNumber(fieldId, clamped, fieldId === "329-paid-break-minutes" ? 10 : clamped);
    };
    input.addEventListener("change", persist);
    input.addEventListener("blur", persist);
  });
}

function renderModuleHubSettingsPage(path: string, pageTitle: string): string {
  const catalog: ModuleSettingCatalogHub | undefined = getModuleSettingsCatalog(path);
  const items = catalog?.items ?? [];

  if (items.length === 0) {
    return `
    <div class="rounded-xl border border-border bg-card p-6 shadow-sm">
      <h2 class="text-base font-semibold tracking-tight text-card-foreground">${escapeHtml(pageTitle)}</h2>
      <p class="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">${t("moduleSettings.empty")}</p>
    </div>`;
  }

  const catalogForGroups = getModuleSettingsCatalog(path);
  let groups = catalogForGroups
    ? buildModuleSettingsGroupsForPreset(catalogForGroups)
    : [];
  if (groups.length === 0) {
    return `
    <div class="rounded-xl border border-border bg-card p-6 shadow-sm">
      <h2 class="text-base font-semibold tracking-tight text-card-foreground">${escapeHtml(pageTitle)}</h2>
      <p class="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground">${t("moduleSettings.empty")}</p>
    </div>`;
  }
  if (isStoreInformationPage(path)) return renderStoreInformationPage(path, groups, renderModuleSettingRowsHtml, renderPageSaveBar(path));
  if (getModuleSettingsBasePath(path) === "/promotions/lottery") {
    const cards = groups.map((group) => `
      <section
        id="${moduleSettingsCategoryDomId(group.groupKey)}"
        class="module-settings-category-card min-w-0 scroll-mt-4 rounded-xl border border-border bg-card"
        aria-label="${escapeHtml(group.groupTitle)}"
      >
        <ul class="m-0 list-none divide-y divide-border p-0" role="list">${renderModuleSettingRowsHtml(group.items)}</ul>
      </section>`).join("");
    return `<div class="module-settings-main flex min-w-0 flex-col gap-6" data-promotion-lottery-settings>${cards}</div>`;
  }
  const itemCount = groups.reduce((sum, g) => sum + g.items.length, 0);
  const countLabel = tf("moduleSettings.count", { count: String(itemCount) });
  const kitchenSettings = isKitchenSettingsPath(path);
  const kdsDisplaySettings = isKdsDisplaySettingsPath(path);
  const kdsWorkflowSettings = isKdsWorkflowSettingsPath(path);
  const printSettings = isPrintSettingsPath(path);
  const sections = groups
    .map((group) => {
      const sectionId = moduleSettingsCategoryDomId(group.groupKey);
      const groupHintHtml = orderPresetSeq(path)
        ? `<div class="px-4 py-3"><a class="text-sm text-primary underline" href="#/orders/settings/order-pricing">相关规则：金额与结算</a></div>`
        : kitchenSettings
        ? renderKitchenSettingsGroupHintHtml(group.groupKey)
        : kdsDisplaySettings
          ? renderKdsDisplaySettingsGroupHintHtml(group.groupKey)
          : kdsWorkflowSettings
            ? renderKdsWorkflowSettingsGroupHintHtml(group.groupKey)
            : printSettings
              ? renderPrintSettingsGroupHintHtml(group.groupKey)
              : "";
      const durationBillingRulesRow =
        group.groupKey === "foh-guest-duration-scenarios"
          ? `<li class="list-none" data-duration-billing-rules-group-row>${renderDurationBillingRulesSectionHtml()}</li>`
          : "";
      const rows = durationBillingRulesRow + renderModuleSettingRowsHtml(group.items);
      return `
      <section
        id="${sectionId}"
        class="module-settings-category-card scroll-mt-4 rounded-xl border border-border bg-card shadow-sm"
        aria-label="${escapeHtml(tf("moduleSettings.categoryAria", { category: group.groupTitle }))}"
      >
        <div class="flex items-baseline justify-between gap-3 border-b border-border px-4 py-3">
          <h3 class="text-sm font-semibold text-card-foreground">${escapeHtml(group.groupTitle)}</h3>
          <span class="shrink-0 text-xs tabular-nums text-muted-foreground">${group.items.length}</span>
        </div>
        ${groupHintHtml}
        <ul class="m-0 list-none divide-y divide-border p-0" role="list">${rows}</ul>
      </section>`;
    })
    .join("");

  const introHtml = kitchenSettings
    ? renderKitchenSettingsHubIntroHtml()
    : kdsDisplaySettings
      ? renderKdsDisplaySettingsHubIntroHtml()
      : kdsWorkflowSettings
        ? renderKdsWorkflowSettingsHubIntroHtml()
        : printSettings
          ? renderPrintSettingsHubIntroHtml()
          : t("moduleSettings.intro");
  const isStoreSettingsHub = isStoreInformationPage(path);
  const isTeamSettingsHub = path === "/team/settings";
  const isFohBrandMenuSettings =
    path === "/operations/queue-call/brand-menu" ||
    path.startsWith("/operations/queue-call/brand-menu/");

  return `
    <div class="module-settings-main space-y-4">
      ${
        isStoreSettingsHub || isTeamSettingsHub || isFohBrandMenuSettings || Boolean(orderPresetSeq(path))
          ? ""
          : `<div class="rounded-xl border border-border bg-card p-5 shadow-sm space-y-4">
        <div>
          <p class="text-sm leading-relaxed text-muted-foreground">${introHtml}</p>
          <p class="mt-2 text-xs font-medium tabular-nums text-muted-foreground">${escapeHtml(countLabel)}</p>
        </div>
      </div>`
      }
      <div class="flex flex-col gap-4">${sections}</div>
    </div>`;
}

/** 系统设置总揽：跳转「硬件管理中心 → 硬件」各类型配置页 */
function renderSettingsOverview(): string {
  const cards = SETTINGS_OVERVIEW_DEVICE_LINKS.map(
    (item) => `
      <li>
        <a
          href="#${item.path}"
          class="group flex min-h-[4.25rem] flex-col justify-center rounded-xl border border-border bg-card px-4 py-3 shadow-sm transition-colors duration-200 hover:border-primary/35 hover:bg-primary/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
        >
          <span class="text-sm font-semibold text-card-foreground group-hover:text-primary">${pick(item.title, item.titleEn)}</span>
          <span class="mt-0.5 text-xs text-muted-foreground">${getUiLocale() === "en" ? item.title : (item.titleEn ?? "")}</span>
        </a>
      </li>`,
  ).join("");
  return `
    <div class="rounded-xl border border-border bg-card p-6 shadow-sm">
      <h2 class="text-base font-semibold tracking-tight text-card-foreground">${t("settings.overview.title")}</h2>
      <p class="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
        ${t("settings.overview.desc")}
      </p>
      <ul class="mt-6 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3" role="list">
        ${cards}
      </ul>
    </div>
  `;
}

function renderAiAssistantChat(): string {
  const welcome = t("ai.welcomeHtml");
  const quickClass =
    "rounded-full border border-border bg-background px-3 py-1.5 text-left text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background";
  const voiceTitle = escapeHtml(t("ai.voice"));
  return `
    <div class="flex min-h-0 min-w-0 flex-1 flex-col gap-3" id="ai-assistant-root">
      <div class="rounded-xl border border-primary/20 bg-primary/[0.06] px-4 py-3 text-sm leading-relaxed text-muted-foreground dark:bg-primary/10">
        <p class="flex items-start gap-2">
          <span class="mt-0.5 shrink-0 text-primary" aria-hidden="true">${AI_ASSISTANT_ICON}</span>
          <span>${t("ai.contextNote")}</span>
        </p>
      </div>
      <div class="flex flex-wrap gap-2" role="group" aria-label="${escapeHtml(t("ai.quickAria"))}">
        <button type="button" class="${quickClass}" data-ai-quick-prompt="打烊结班要在哪配">${escapeHtml(t("ai.quick.search"))}</button>
        <button type="button" class="${quickClass}" data-ai-quick-prompt="开班备款金额设为500">${escapeHtml(t("ai.quick.config"))}</button>
        <button type="button" class="${quickClass}" data-ai-quick-prompt="产线Kiosk开启展示订单类型选择页面">${escapeHtml(t("ai.quick.line"))}</button>
        <button type="button" class="${quickClass}" data-ai-quick-prompt="不需要厨房单的单类勾选外带">${escapeHtml(t("ai.quick.multi"))}</button>
        <a href="#/permissions/roles" class="inline-flex items-center rounded-full border border-dashed border-border px-3 py-1.5 text-xs font-medium text-muted-foreground hover:border-primary/35 hover:text-foreground">${escapeHtml(t("ai.link.permissions"))}</a>
      </div>
      <div
        id="ai-assistant-thread"
        class="min-h-0 flex-1 space-y-4 overflow-y-auto rounded-xl border border-border bg-muted/25 p-4 dark:bg-muted/15"
        role="log"
        aria-live="polite"
        aria-relevant="additions"
      >
        <div class="flex justify-start">
          <div class="max-w-[90%] rounded-2xl rounded-bl-md border border-border bg-card px-4 py-2.5 text-sm leading-relaxed text-card-foreground shadow-sm sm:max-w-[85%]">
            ${welcome}
            <p class="mt-2 text-xs text-muted-foreground">${t("ai.tipVoiceLang")}</p>
          </div>
        </div>
      </div>
      <form id="ai-assistant-form" class="flex min-w-0 shrink-0 flex-col gap-2 sm:flex-row sm:items-end">
        <div class="min-w-0 w-full flex-1 overflow-hidden sm:min-w-0">
          <label for="ai-assistant-input" class="sr-only">${escapeHtml(t("ai.srInputLabel"))}</label>
          <textarea
            id="ai-assistant-input"
            rows="2"
            autocomplete="off"
            placeholder="${escapeHtml(t("ai.input.placeholder"))}"
            class="box-border min-h-[2.75rem] max-w-full w-full resize-y rounded-lg border border-border bg-background px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          ></textarea>
        </div>
        <div class="flex w-full shrink-0 gap-2 sm:w-auto sm:justify-end">
          <button
            type="button"
            id="ai-assistant-voice"
            class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-foreground transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            aria-label="${voiceTitle}"
            aria-pressed="false"
            title="${voiceTitle}"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
          </button>
          <button
            type="submit"
            id="ai-assistant-send"
            class="inline-flex h-11 min-w-[5rem] items-center justify-center rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            ${escapeHtml(t("ai.send"))}
          </button>
        </div>
      </form>
    </div>
  `;
}

function renderAiAssistantFloatingPanel(): string {
  if (!aiAssistantPanelOpen || !shouldShowAiAssistantControl()) return "";
  const panelTitle = escapeHtml(t("ai.panelTitle"));
  const closeLabel = escapeHtml(t("ai.close"));
  const closeIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`;
  return `
    <div
      id="ai-assistant-overlay"
      class="fixed inset-0 z-[60] flex items-end justify-center p-3 sm:items-stretch sm:justify-end sm:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="${panelTitle}"
      tabindex="-1"
    >
      <button
        type="button"
        class="absolute inset-0 bg-black/40 backdrop-blur-[1px] transition-opacity"
        data-ai-assistant-close
        aria-label="${closeLabel}"
      ></button>
      <div class="relative z-[1] flex h-[min(88dvh,40rem)] w-full max-w-lg min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card shadow-2xl animate-fade-in sm:h-full sm:max-h-none sm:w-[min(100%,28rem)] sm:rounded-none sm:border-l sm:border-t-0 sm:border-r-0 sm:border-b-0 sm:shadow-xl">
        <div class="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div class="flex min-w-0 items-center gap-2">
            <span class="shrink-0 text-primary [&>svg]:block" aria-hidden="true">${AI_ASSISTANT_ICON}</span>
            <h2 class="truncate text-sm font-semibold text-card-foreground">${panelTitle}</h2>
          </div>
          <button
            type="button"
            data-ai-assistant-close
            class="inline-flex size-9 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            aria-label="${closeLabel}"
          >
            ${closeIcon}
          </button>
        </div>
        <div class="flex min-h-0 flex-1 flex-col overflow-hidden p-4 pt-3">
          ${renderAiAssistantChat()}
        </div>
      </div>
    </div>
  `;
}

function bindAiAssistantHandlers(): void {
  const root = document.getElementById("ai-assistant-root");
  const form = document.getElementById("ai-assistant-form") as HTMLFormElement | null;
  const input = document.getElementById("ai-assistant-input") as HTMLTextAreaElement | null;
  const thread = document.getElementById("ai-assistant-thread");
  if (!root || !form || !input || !thread) return;

  const appendBubble = (role: "user" | "assistant", content: string | AiAssistantReply): void => {
    const row = document.createElement("div");
    row.className = role === "user" ? "flex justify-end" : "flex justify-start";
    const bubble = document.createElement("div");
    bubble.className =
      role === "user"
        ? "max-w-[90%] rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm leading-relaxed text-primary-foreground shadow-sm sm:max-w-[85%]"
        : "max-w-[90%] rounded-2xl rounded-bl-md border border-border bg-card px-4 py-2.5 text-sm leading-relaxed text-card-foreground shadow-sm sm:max-w-[85%]";
    if (role === "assistant" && typeof content === "object") {
      bubble.innerHTML = content.html;
    } else {
      const text = typeof content === "string" ? content : content.text;
      bubble.innerHTML = escapeHtml(text).replace(/\n/g, "<br/>");
    }
    row.appendChild(bubble);
    thread.appendChild(row);
    thread.scrollTop = thread.scrollHeight;
  };

  root.addEventListener("click", (e) => {
    const confirmBtn = (e.target as HTMLElement).closest("[data-ai-setting-confirm]");
    if (confirmBtn instanceof HTMLElement) {
      e.preventDefault();
      const action = decodeAiSettingConfirmPayload(confirmBtn.getAttribute("data-ai-confirm-payload"));
      if (!action) return;
      const actionsWrap = confirmBtn.closest("[data-ai-confirm-actions]");
      actionsWrap?.querySelectorAll("button").forEach((b) => {
        b.setAttribute("disabled", "true");
        b.classList.add("opacity-60", "pointer-events-none");
      });
      if (action.kind === "toggle") {
        applyModuleSettingToggleChange(action.seq, action.on);
      } else {
        persistAiSettingMutations(action.mutations);
        syncModuleSettingAiMutations(action.mutations);
      }
      appendBubble("assistant", t("ai.confirm.applied"));
      return;
    }
    const cancelBtn = (e.target as HTMLElement).closest("[data-ai-setting-cancel]");
    if (cancelBtn instanceof HTMLElement) {
      e.preventDefault();
      const actionsWrap = cancelBtn.closest("[data-ai-confirm-actions]");
      actionsWrap?.querySelectorAll("button").forEach((b) => {
        b.setAttribute("disabled", "true");
        b.classList.add("opacity-60", "pointer-events-none");
      });
      appendBubble("assistant", t("ai.confirm.cancelled"));
      return;
    }

    const btn = (e.target as HTMLElement).closest("[data-ai-quick-prompt]");
    if (!btn || !(btn instanceof HTMLElement)) return;
    const prompt = btn.getAttribute("data-ai-quick-prompt");
    if (!prompt) return;
    input.value = prompt;
    input.focus();
    form.requestSubmit();
  });

  form.addEventListener("submit", (ev) => {
    ev.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    appendBubble("user", text);
    input.value = "";
    window.setTimeout(() => {
      const reply = aiAssistantReply(text);
      appendBubble("assistant", reply);
    }, 450);
  });

  input.addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    if (e.shiftKey) return;
    if (e.isComposing) return;
    e.preventDefault();
    form.requestSubmit();
  });

  const voiceBtn = document.getElementById("ai-assistant-voice");
  voiceBtn?.addEventListener("click", () => {
    const W = window as unknown as {
      SpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        start: () => void;
        onresult: ((this: unknown, ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
      webkitSpeechRecognition?: new () => {
        lang: string;
        continuous: boolean;
        interimResults: boolean;
        start: () => void;
        onresult: ((this: unknown, ev: { results: ArrayLike<{ 0: { transcript: string } }> }) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
    };
    const SR = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!SR) {
      appendBubble("assistant", t("ai.speech.unsupported"));
      return;
    }
    const rec = new SR();
    rec.lang = getUiLocale() === "en" ? "en-US" : "zh-CN";
    rec.continuous = false;
    rec.interimResults = false;
    voiceBtn.setAttribute("aria-pressed", "true");
    voiceBtn.classList.add("ring-2", "ring-ring");
    rec.onresult = (event) => {
      const r = event.results;
      const transcript = Array.from(r)
        .map((x) => x[0]?.transcript ?? "")
        .join("");
      input.value = (input.value ? `${input.value} ` : "") + transcript.trim();
    };
    rec.onerror = () => {
      appendBubble("assistant", t("ai.speech.micError"));
    };
    rec.onend = () => {
      voiceBtn.setAttribute("aria-pressed", "false");
      voiceBtn.classList.remove("ring-2", "ring-ring");
    };
    try {
      rec.start();
    } catch {
      appendBubble("assistant", t("ai.speech.startFailed"));
      voiceBtn.setAttribute("aria-pressed", "false");
      voiceBtn.classList.remove("ring-2", "ring-ring");
    }
  });
}

function bindAiAssistantPanelInteractions(): void {
  const closePanel = (): void => {
    setAiAssistantPanelOpen(false);
    syncAiAssistantPanelDom();
    document.querySelector<HTMLElement>("[data-sidebar-tools-more-toggle]")?.focus();
  };

  document.querySelectorAll<HTMLElement>("[data-ai-assistant-close]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      closePanel();
    });
  });

  if (aiAssistantPanelEscapeHandler) {
    window.removeEventListener("keydown", aiAssistantPanelEscapeHandler);
  }
  aiAssistantPanelEscapeHandler = (e: KeyboardEvent): void => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    closePanel();
  };
  window.addEventListener("keydown", aiAssistantPanelEscapeHandler);

  requestAnimationFrame(() => {
    document.getElementById("ai-assistant-overlay")?.focus({ preventScroll: true });
    document.getElementById("ai-assistant-input")?.focus({ preventScroll: true });
  });
}

function bindAiAssistantPanel(): void {
  document.querySelectorAll<HTMLElement>("[data-ai-assistant-open]").forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      setAiAssistantPanelOpen(!aiAssistantPanelOpen);
      syncAiAssistantPanelDom();
    });
  });

  if (!aiAssistantPanelOpen) return;

  lockAppScrollForAiPanel();
  bindAiAssistantPanelInteractions();
  bindAiAssistantHandlers();
}

function renderModuleTabs(path: string, tabModule: NavModule): string {
  const tabs = tabModule.children;
  const activeTabPath = getActiveChildTabPath(path, tabs);
  const navLabel = tf("nav.subPagesAria", {
    name: pick(tabModule.title, tabModule.titleEn),
  }).replace(/"/g, "&quot;");
  return `
    <nav class="mb-6" aria-label="${navLabel}">
      <div class="-mx-1 flex gap-0.5 overflow-x-auto overflow-y-hidden pb-px scroll-smooth [scrollbar-width:thin]" role="tablist" data-module-motion-tabs="${escapeHtml(tabModule.id)}">
        ${tabs
          .map((c) => {
            const selected = c.path === activeTabPath;
            const chainBadge = c.chainOnly
              ? `<span class="ml-1 rounded bg-primary/15 px-1 py-px text-[10px] text-primary dark:bg-primary/25">${escapeHtml(t("badge.chain"))}</span>`
              : "";
            return `
          <a href="#${c.path}"
            role="tab"
            aria-controls="module-tab-panel"
            aria-selected="${selected}"
            tabindex="${selected ? "0" : "-1"}"
            class="relative shrink-0 border-b-2 border-transparent px-3 py-2.5 text-sm font-medium transition-colors duration-150 motion-reduce:transition-none min-h-11 inline-flex items-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background rounded-t-md ${
              selected
                ? "text-primary bg-primary/5"
                : "text-muted-foreground hover:border-border hover:bg-muted/60 hover:text-foreground"
            }"
          >
            <span class="truncate">${pick(c.title, c.titleEn)}${chainBadge}</span>
            ${selected ? '<span aria-hidden="true" data-module-tab-indicator class="pointer-events-none absolute inset-x-0 -bottom-0.5 z-10 h-0.5 origin-left bg-primary"></span>' : ""}
          </a>`;
          })
          .join("")}
      </div>
      <div class="h-px w-full bg-border" aria-hidden="true"></div>
    </nav>
  `;
}

/** 公共顶栏门店范围。品牌切换由侧栏顶部承接。 */
function renderHeaderScopeFilters(): string {
  const scope = readScopeFilters();
  const locale = getUiLocale();

  if (isStoreScopeLocked()) {
    const lockedId = scope.store || DEFAULT_LOCKED_STORE_ID;
    const scopedStores = getScopedFilterOptions().stores;
    const options = scopedStores.length ? scopedStores : getDemoScopeStores();
    const storeOpt = options.find((option) => option.value === lockedId) ?? options[0];
    const label = locale === "en" ? storeOpt.labelEn : storeOpt.labelZh;
    return `
    <div
      class="flex max-w-full shrink-0 items-center gap-1.5 rounded-md border border-border bg-muted/40 px-2.5 py-1.5 text-sm text-foreground sm:px-3"
      title="${escapeHtml(t("header.scopeStoreLockedTitle"))}"
      aria-label="${escapeHtml(t("header.scopeStoreLockedAria"))}"
    >
      <span class="text-xs text-muted-foreground">${escapeHtml(t("header.scopeStore"))}</span>
      <span class="font-medium">${escapeHtml(label)}</span>
    </div>`;
  }

  const stores = getHeaderStoreOptions();
  if (!shouldShowHeaderStoreScopeFilter() || !stores.length) return "";
  const selected = stores.some((option) => option.value === scope.store) ? scope.store : stores[0].value;
  const options = stores.map(({ value, labelZh, labelEn }) =>
    `<option value="${escapeHtml(value)}"${value === selected ? " selected" : ""}>${escapeHtml(locale === "en" ? labelEn : labelZh)}</option>`
  ).join("");
  return `<div data-header-scope-filters class="flex max-w-full justify-end">
    ${renderPageStoreFilter(options, { id: "scope-store-select", label: t("header.scopeStoreAria") })}
  </div>`;
}

function refreshHeaderScopeFilters(): void {
  const host = document.querySelector("[data-header-scope-filters]");
  if (!host) return;
  const wrapper = document.createElement("div");
  wrapper.innerHTML = renderHeaderScopeFilters().trim();
  const next = wrapper.firstElementChild;
  if (!next) return;
  host.replaceWith(next);
  bindHeaderScopeFilters();
  syncScopeFilterMetaForEmbeddedPages();
}

function bindEmployeeRosterScopeRefresh(): void {
  if (typeof window === "undefined") return;
  const win = window as Window & { __menusifuRosterScopeRefreshBound?: boolean };
  if (win.__menusifuRosterScopeRefreshBound) return;
  win.__menusifuRosterScopeRefreshBound = true;
  window.addEventListener("storage", (e) => {
    if (e.key === TEAM_EMPLOYEE_ROSTER_STORAGE_KEY) {
      refreshHeaderScopeFilters();
    }
  });
}

function bindHeaderScopeFilters(): void {
  const store = document.querySelector<HTMLSelectElement>("[data-header-scope-filters] #scope-store-select");
  if (!store) return;
  const syncStore = () => {
    const scope = readScopeFilters();
    if (store.value !== scope.store) writeScopeFilters({ ...scope, store: store.value });
  };
  syncStore();
  store.addEventListener("change", syncStore);
}

function renderNavHomePanel(): string {
  const sidebarModules = filterNavModulesByPlatformPreset(
    filterVisibleNavModules(getSidebarOrderedNavModules()),
  );
  const { primary, more } = splitSidebarNavModules(sidebarModules, readSidebarNavLayoutPreset());
  const moduleCount = primary.length + more.length;
  return `
    <div class="rounded-xl border border-border bg-card p-6 shadow-sm">
      <p class="text-sm leading-relaxed text-muted-foreground">${escapeHtml(t("shell.navHomeIntro"))}</p>
      <p class="mt-3 text-xs text-muted-foreground">${escapeHtml(tf("shell.navHomeModuleCount", { count: String(moduleCount) }))}</p>
    </div>`;
}

function renderMain(): string {
  const path = readAppHashPath();
  const isLoyalty = path.startsWith("/members/loyalty/");
  const tabModule = getTabModule(path);
  const { title: pageTitle } = findTitle(path);
  const hubSearchCtx = getActiveHubSheetSearchContext();
  setActiveSettingEditContext(
    hubSearchCtx
      ? {
          mode: "search",
          scopeKey: hubSearchEditScopeKey(hubSearchCtx.hubId),
          settingsPath: path,
          hubId: hubSearchCtx.hubId,
        }
      : null,
  );
  const title = hubSearchCtx ? t("hubSearch.resultsTitle") : pageTitle;
  const isBrandProductsTertiary = isBrandProductsTertiaryPath(path);
  const isBrandMenuTertiary = isBrandMenuTertiaryPath(path);
  const isStoreMenuTertiary = isStoreMenuTertiaryPath(path);
  const isDeviceManagementHardware = isDeviceManagementHardwarePath(path);
  const isTipsManagementTertiary = isTipsManagementTertiaryPath(path);
  const isTeamReportsTertiary = isTeamReportsTertiaryPath(path);
  const isGiftCardsFactory = isGiftCardsFactoryPath(path);
  const isInventoryExpiryIframe = isInventoryExpiryIframePath(path);
  const isMarketingScreensaverIframe = isMarketingScreensaverIframePath(path);
  const isMarketingAdsIframe = isMarketingAdsIframePath(path);
  const isMarketingPosterProIframe = isMarketingPosterProIframePath(path);
  const isAssetCenterMaterialsIframe = isAssetCenterMaterialsIframePath(path);
  const isReportsTipsAllocationIframe = isReportsTipsAllocationIframePath(path);
  const isTeamRolesEmployees = isTeamRolesEmployeesPath(path);
  const isTeamTipsManagementIframe = isTeamTipsManagementPath(path);
  const isTeamPayrollReport = isTeamPayrollReportPath(path);
  const isFohMenuOrderLimitsIframe = isFohMenuOrderLimitsIframePath(path);
  const isOrderSettingsPage = path === MENU_ORDER_OTHER_SETTINGS_PATH || path.startsWith(`${MENU_ORDER_OTHER_SETTINGS_PATH}/`);
  const isFohBuffetRulesIframe = isFohBuffetRulesIframePath(path);
  const isFohEmenuProIframe = isFohEmenuProIframePath(path);
  const isFohCategorySettings = isFohCategorySettingsPath(path);
  const isFohClassificationSettings = isFohClassificationSettingsPath(path);
  const isFullBleedEmbeddedIframe =
    isMarketingScreensaverIframe ||
    isMarketingAdsIframe ||
    isMarketingPosterProIframe ||
    isAssetCenterMaterialsIframe ||
    isFohEmenuProIframe ||
    isReportsTipsAllocationIframe ||
    isTeamRolesEmployees ||
    isTeamTipsManagementIframe ||
    isTeamPayrollReport;
  const isModuleSettingsCatalog = isModuleHubSettingsCatalogPath(path);
  const isDeploymentLog = isDeploymentLogPath(path);
  const isStaffAccounts = isStaffAccountsPath(path);
  const isPermissionList =
    isStaffAccounts ||
    path === "/permissions/staff" ||
    path === "/permissions/roles" ||
    path === "/permissions/change-log";
  const isPermissionsRbac = isPermissionsRbacPath(path);
  const isPlatformPreset = isPlatformPresetPath(path);
  const isLoginLogs = isLoginLogsPath(path);
  const isFinanceRegisterAudit = isFinanceRegisterAuditPath(path);
  const isDemoOrderList = isMerchantDemoAccount() && isOrderListPath(path);
  const isTeamShiftScheduling = isTeamShiftSchedulingPath(path);
  const isTeamBreaksOvertime = isTeamBreaksOvertimePath(path);
  const isTeamClockIn = isTeamClockInPath(path);
  const isTeamTrainingPerformance = isTeamTrainingPerformancePath(path);
  const isFohBrandMenu = isFohBrandMenuPath(path);
  const isChainBrandMgmt = isChainBrandMgmtPath(path);
  const isBrandStoreList = isBrandStoreListPath(path);
  const isGroupStoreList = isGroupStoreListPath(path);
  syncTeamBreaksOvertimeSession(path);
  const wideContentLayout =
    path === PROMOTIONS_PATH || path === CLOUD_PROMOTIONS_PATH ||
    Boolean(hubSearchCtx) ||
    isBrandMenuTertiary ||
    isStoreMenuTertiary ||
    isDeviceManagementHardware ||
    isTipsManagementTertiary ||
    isTeamReportsTertiary ||
    isInventoryExpiryIframe ||
    isMarketingScreensaverIframe ||
    isMarketingAdsIframe ||
    isMarketingPosterProIframe ||
    isAssetCenterMaterialsIframe ||
    isFohMenuOrderLimitsIframe ||
    isFohBuffetRulesIframe ||
    isReportsTipsAllocationIframe ||
    isTeamRolesEmployees ||
    isTeamTipsManagementIframe ||
    isTeamPayrollReport ||
    isGiftCardsFactory ||
    isFinanceRegisterAudit || isDemoOrderList ||
    isTeamShiftScheduling ||
    isTeamBreaksOvertime ||
    isFohBrandMenu ||
    isModuleSettingsCatalog ||
    isFohCategorySettings ||
    isFohClassificationSettings ||
    isPlatformPreset ||
    isLoginLogs;
  const showModuleTabs = shouldShowModuleTabs(tabModule);

  const tertiaryRowClass =
    "flex min-h-0 flex-1 flex-col gap-6 overflow-hidden sm:flex-row sm:items-stretch" + (isStoreInformationPage(path) ? " store-information-workspace" : "");
  const tertiaryMainClass = "min-w-0 min-h-0 flex-1 overflow-y-auto";

  const mainTagClass = path === FOH_ORDER_AUDIT_PATH
    ? "min-h-0 min-w-0 flex-1 overflow-y-auto p-4 md:p-6"
    : isStoreInformationPage(path) ? "store-information-host min-h-0 flex-1 flex flex-col overflow-hidden p-4 md:p-6" : isBrandDecorationPath(path)
    ? "min-h-0 flex-1 overflow-y-auto p-0"
    : path === MENU_IMAGES_PATH
    ? "min-h-0 min-w-0 flex-1 overflow-y-auto p-4 md:p-6"
    : isFullBleedEmbeddedIframe
    ? "min-h-0 flex-1 flex flex-col overflow-hidden p-0"
    : wideContentLayout
      ? "min-h-0 flex-1 flex flex-col overflow-hidden p-4 md:p-6"
      : "min-h-0 flex-1 overflow-y-auto p-4 md:p-6";

  const innerWrapperClass = isLoyalty
    ? "w-full min-w-0"
    : isBrandDecorationPath(path) || path === MENU_IMAGES_PATH
    ? "w-full min-w-0"
    : isFullBleedEmbeddedIframe
    ? "flex w-full min-h-0 min-w-0 flex-1 flex-col"
    : path === FOH_ORDER_AUDIT_PATH || isOrderSettingsPage || isFohBrandMenu || isTeamShiftScheduling || isFohBuffetRulesIframe || path === CLOUD_PROMOTIONS_PATH
      ? "flex w-full min-w-0 min-h-0 flex-1 flex-col"
    : wideContentLayout
        ? "mx-auto flex w-full min-h-0 flex-1 flex-col max-w-[90rem]"
        : isPermissionList
          ? "pc-list-layout w-full min-w-0 space-y-6"
          : "mx-auto max-w-6xl space-y-6";

  const tabsSection = showModuleTabs
    ? wideContentLayout
      ? `<div class="mb-6 shrink-0">${renderModuleTabs(path, tabModule!)}</div>`
      : renderModuleTabs(path, tabModule!)
    : "";

  const tabPanelAttrs =
    path !== FOH_ORDER_AUDIT_PATH && (wideContentLayout || isFullBleedEmbeddedIframe)
      ? ' class="min-h-0 flex-1 flex flex-col overflow-hidden"'
      : "";

  const mainHeading = `<h1 id="main-content" tabindex="-1" class="sr-only">${escapeHtml(title)}</h1>`;
  const headerControls = renderHeaderScopeFilters();
  const appHeaderHtml = headerControls
    ? `<header class="z-40 flex min-h-14 shrink-0 flex-wrap items-center justify-end gap-3 border-b border-border bg-card/95 px-4 py-2 backdrop-blur supports-[backdrop-filter]:bg-card/80 sm:flex-nowrap sm:gap-4 sm:py-0">
        ${mainHeading}
        <div class="flex w-full min-w-0 flex-wrap items-center justify-end gap-2 sm:w-auto sm:flex-nowrap">${headerControls}</div>
      </header>`
    : mainHeading;

  const commercialGate=renderServiceGate(path);
  const merchantTabPanelBody = commercialGate ?? (path === MENU_IMAGES_PATH ? renderMerchantMenuImages() : null) ?? (isBrandDecorationPath(path) ? renderBrandDecorationPage(path) : null) ?? (path === PROMOTIONS_PATH ? renderPromotionPage() : null) ?? (path === CLOUD_PROMOTIONS_PATH ? renderCloudPromotions() : null) ?? (isMerchantServiceCenterPath(path) ? renderMerchantServiceCenter(path) : null) ?? (() => {
    if (hubSearchCtx) {
      const index = buildHubSearchIndex(hubSearchCtx.hubId);
      const hits = index ? queryHubSearchIndex(index, hubSearchCtx.q) : [];
      const scopeKey = hubSearchEditScopeKey(hubSearchCtx.hubId);
      return `<div class="flex min-h-0 flex-1 flex-col overflow-hidden" data-hub-search-edit-scope="${escapeHtml(scopeKey)}">
        <div class="min-h-0 flex-1 overflow-y-auto">
          ${renderHubSearchResultsPane(
            hubSearchCtx.hubId,
            hubSearchCtx.q,
            hits,
            renderHubSearchSettingResult,
          )}
        </div>
        ${renderPageSaveBar(scopeKey)}
      </div>`;
    }
    return null;
  })() ?? (
    isGiftCardsFactory
      ? renderGiftCardsFactoryIframePanel()
      : isInventoryExpiryIframe
        ? renderInventoryExpiryIframeSplit()
        : isMarketingScreensaverIframe
          ? renderMarketingScreensaverIframePanel()
          : isMarketingAdsIframe
            ? renderMarketingAdsIframePanel()
            : isMarketingPosterProIframe
              ? renderMarketingPosterProIframePanel()
              : isAssetCenterMaterialsIframe
                ? renderAssetCenterMaterialsIframePanel()
                : isFohMenuOrderLimitsIframe
                  ? renderFohMenuOrderLimitsPagePanel()
                  : isFohBuffetRulesIframe
                    ? renderFohBuffetRulesPagePanel()
                  : isFohEmenuProIframe
                    ? renderFohEmenuProIframePanel()
                    : isReportsTipsAllocationIframe
                      ? renderReportsTipsAllocationIframePanel()
                      : isTeamRolesEmployees
                        ? renderTeamRolesEmployeesPanel()
                        : isTeamTipsManagementIframe
                          ? renderTeamTipsManagementPanel(path)
                          : isTeamPayrollReport
                            ? renderTeamPayrollReportPanel()
                            : isDeploymentLog
                              ? renderDeploymentLogPage(path)
                              : isBrandProductsTertiary
                                ? (path.replace(/\/$/, "") === SEASONING_DISTRIBUTION_LOG_PATH
                                  ? renderSeasoningDistributionLogPage()
                                  : renderPlaceholder(path, title, tabModule, { brandProductsSubnav: true }))
                                : isBrandMenuTertiary
                                  ? `<div class="${tertiaryRowClass}">
                    ${renderBrandMenuSidebar(path)}
                    <div class="${tertiaryMainClass}">
                      ${renderPlaceholder(path, title, tabModule, { brandMenuSubnav: true })}
                    </div>
                  </div>`
                                  : isStoreMenuTertiary
                                    ? `<div class="${tertiaryRowClass}">
                    ${renderStoreMenuSidebar(path)}
                    <div class="${tertiaryMainClass}">${renderPlaceholder(path, title, tabModule, { storeMenuSubnav: true })}</div>
                  </div>`
                                    : isDeviceManagementHardware
                                      ? (() => {
                                          const hardwareMain = isDeviceManagementPaymentHardwarePath(path)
                                            ? renderDeviceManagementPaymentHardwarePage(path)
                                            : isDeviceManagementFiscalHardwarePath(path)
                                              ? renderDeviceManagementFiscalHardwarePage(path)
                                              : isDeviceManagementCallerIdHardwarePath(path)
                                                ? renderDeviceManagementCallerIdHardwarePage(path)
                                                : isDeviceManagementCashDrawerHardwarePath(path)
                                                  ? renderDeviceManagementCashDrawerHardwarePage(path)
                                                  : isDeviceManagementEmenuHardwarePath(path)
                                                    ? renderDeviceManagementEmenuHardwarePage(path)
                                                    : isDeviceManagementKioskHardwarePath(path)
                                                      ? renderDeviceManagementKioskHardwarePage(path)
                                                      : isDeviceManagementCdsHardwarePath(path)
                                                        ? renderDeviceManagementCdsHardwarePage(path)
                                                        : isDeviceManagementPrinterHardwarePath(path)
                                                          ? renderDeviceManagementPrinterHardwarePage(path)
                                                          : renderPlaceholder(path, title, tabModule, {
                                                              deviceManagementHardwareSubnav: true,
                                                            });
                                          return `<div class="${tertiaryRowClass}">
                    <div class="${tertiaryMainClass} min-h-0 overflow-y-auto">${hardwareMain}</div>
                  </div>`;
                                        })()
                                      : isTeamReportsTertiary
                                        ? `<div class="${tertiaryRowClass}">
                    <div class="${tertiaryMainClass} min-h-0 overflow-hidden">${renderTeamReportsMainPanel(path, title, tabModule)}</div>
                  </div>`
                                        : isTipsManagementTertiary
                                          ? `<div class="${tertiaryRowClass}">
                    ${renderTipsManagementSidebar(path)}
                    <div class="${tertiaryMainClass}">${renderPlaceholder(path, title, tabModule, { tipsManagementSubnav: true })}</div>
                  </div>`
                                          : isFloorPlanPath(path)
                                            ? wrapPageWithSaveBar(path, renderFloorPlanPage())
                                            : isFohBrandMenu
                                              ? renderFohBrandMenuPageWithSettings(path)
                                              : isFohCategorySettingsPath(path)
                                                ? renderFohCategorySettingsPageWithSaveBar(path)
                                                : isFohClassificationSettingsPath(path)
                                                  ? renderFohClassificationSettingsPageWithSaveBar(path)
                                                  : isTeamBreaksOvertime
                                                    ? renderTeamBreaksOvertimePageWithSettings(path)
                                                    : isTeamClockIn
                                                      ? renderTeamClockInPageWithSettings()
                                                      : isTeamTrainingPerformance
                                                        ? renderTeamTrainingPerformancePage()
                                                        : isTeamShiftScheduling
                                                          ? renderTeamShiftSchedulingPageWithSettings()
                                                        : isFinanceRegisterAudit
                                                          ? renderFinanceRegisterAuditPageContent(path)
                                                          : isDemoOrderList
                                                            ? renderOrderListPageContent(path)
                                                            : isNotificationsHubFeaturePath(path)
                                                            ? renderNotificationsHubPageContent(path)
                                                            : path === "/settings/overview"
                                                              ? renderSettingsOverview()
                                                              : isNavHomePath(path)
                                                                ? renderNavHomePanel()
                                                                : isPlatformPreset
                                                                  ? renderPlatformPresetPage(path, MERCHANT_PLATFORM_PRESET_SCOPE)
                                                                  : isModuleHubSettingsCatalogPath(path)
                                                                    ? isFohSettingsPath(path)
                                                                      ? renderFohHubSettingsLayout(path, title, tertiaryRowClass, tertiaryMainClass)
                                                                      : shouldRenderPageSaveBar(path)
                                                                        ? `<div class="${tertiaryRowClass}">
                    ${renderModuleHubSettingsCategorySidebar(path, title)}
                    <div class="${tertiaryMainClass} flex min-h-0 flex-col">
                      <div class="module-settings-scroll-host min-h-0 flex-1 overflow-y-auto">
                        ${renderModuleHubSettingsPage(path, title)}
                      </div>
                      ${isStoreInformationPage(path) ? "" : renderPageSaveBar(path)}
                    </div>
                  </div>`
                                                                        : `<div class="${tertiaryRowClass}">
                    ${renderModuleHubSettingsCategorySidebar(path, title)}
                    <div class="${tertiaryMainClass} module-settings-scroll-host flex flex-col">
                      ${renderModuleHubSettingsPage(path, title)}
                    </div>
                  </div>`
                                                                    : isStaffAccounts
                                                                      ? renderPermissionsRbacPage("/permissions/staff")
                                                                      : isPermissionsRbac
                                                                        ? renderPermissionsRbacPage(path)
                                                                        : isLoginLogs
                                                                          ? renderLoginLogsPage()
                                                                          : isChainBrandMgmt
                                                                            ? renderChainBrandMgmtPage(path)
                                                                            : isBrandStoreList
                                                                              ? renderBrandStoreListPage(path)
                                                                              : isGroupStoreList
                                                                                ? renderGroupStoreListPage(path)
                                                                                : renderPlaceholder(path, title, tabModule)
  );

  return `
    <div data-b-merchant-content class="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
      ${appHeaderHtml}
      <main data-b-merchant-list-host class="${mainTagClass} ${isFohBrandMenu ? "shop-in-shop-main" : ""}">
        <div data-b-merchant-list-width class="${innerWrapperClass}">
          ${tabsSection}
          <div role="tabpanel" aria-label="${title.replace(/"/g, "&quot;")}" id="module-tab-panel"${tabPanelAttrs}>
            ${commercialGate ?? (renderServiceTrialNotice(path) + wrapPageStoreConfigContent(path, merchantTabPanelBody))}
          </div>
        </div>
      </main>
    </div>
  `;
}

function renderDashboardPanel(path: string, title: string): string {
  const scopeLabel = formatScopeFilterLabel(readScopeFilters(), getUiLocale());
  const aggregationNote = formatScopeAggregationNote(getUiLocale());
  const effectiveScopeDesc = describeEffectiveScope(resolveEffectiveScope(), getUiLocale());
  const aggMeta = resolveScopeAggregationMeta();
  const todoKeys =
    aggMeta.mode === "store"
      ? ([
          "dashboard.todo.store.close",
          "dashboard.todo.store.reviews",
          "dashboard.todo.store.device",
          "dashboard.todo.store.staff",
        ] as const)
      : aggMeta.isAggregated
        ? ([
            "dashboard.todo.chain.permissions",
            "dashboard.todo.chain.inventory",
            "dashboard.todo.chain.stores",
            "dashboard.todo.chain.reports",
          ] as const)
        : ([
            "dashboard.todo.store.close",
            "dashboard.todo.store.reviews",
            "dashboard.todo.store.device",
            "dashboard.todo.store.staff",
          ] as const);
  const values = readDemoDashboardValues();
  const kpiLabels = [t("placeholder.kpi.sales"), t("placeholder.kpi.orders"), t("placeholder.kpi.staff")];
  return `
    <div class="rounded-xl border border-border bg-card p-6 shadow-sm">
      <p class="text-sm text-muted-foreground leading-relaxed">${escapeHtml(t("placeholder.route"))}<code class="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">${path}</code></p>
      <p class="mt-3 text-sm text-muted-foreground">${escapeHtml(tf("dashboard.scopeNote", { scope: scopeLabel }))}</p>
      <p class="mt-1 text-xs text-muted-foreground">${escapeHtml(aggregationNote)}</p>
      <p class="mt-1 text-xs font-mono text-muted-foreground/80">${escapeHtml(effectiveScopeDesc)}</p>
      <p class="mt-4 text-base text-card-foreground">${escapeHtml(tf("placeholder.intro", { title }))}</p>
      <div class="mt-5">
        <p class="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">${escapeHtml(t("dashboard.todosTitle"))}</p>
        <ul class="m-0 list-inside list-disc space-y-1.5 text-sm text-muted-foreground">
          ${todoKeys.map((key) => `<li>${escapeHtml(t(key))}</li>`).join("")}
        </ul>
      </div>
    </div>
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      ${kpiLabels
        .map(
          (label, index) =>
            `<div class="rounded-lg border border-border bg-card p-4 shadow-sm"><p class="text-xs font-medium text-muted-foreground">${escapeHtml(label)}</p><p class="mt-2 text-2xl font-semibold tabular-nums text-card-foreground">${escapeHtml(values[index] ?? "—")}</p></div>`,
        )
        .join("")}
    </div>`;
}

function guardNavModuleAccess(path: string): void {
  if (isMerchantServiceCenterPath(path)) {
    if (!canViewMerchantServiceCenter()) replaceHashPath(getFirstAllowedNavPath());
    return;
  }
  const mod = getTabModule(path);
  if (mod && !isNavModuleVisible(mod.id)) {
    replaceHashPath(getFirstAllowedNavPath());
    return;
  }
  if (isChainBrandMgmtPath(path) && !isNavModuleVisible("brand-mgmt")) {
    replaceHashPath(getFirstAllowedNavPath());
    return;
  }
  if (isBrandStoreListPath(path) && !isNavModuleVisible("brand-store-list")) {
    replaceHashPath(getFirstAllowedNavPath());
    return;
  }
  if (isGroupStoreListPath(path) && !isNavModuleVisible("group-store-list")) {
    replaceHashPath(getFirstAllowedNavPath());
    return;
  }
  if (isMerchantPlatformPresetPath(path) && isMvpHiddenSettingsNavChild("set-platform-preset")) {
    replaceHashPath(getFirstAllowedNavPath());
    return;
  }
  const settingsCatalog = getModuleSettingsCatalog(path);
  if (settingsCatalog && !isModuleSettingsPathAllowedByPreset(path, settingsCatalog)) {
    replaceHashPath(getFirstAllowedModuleSettingsPath(settingsCatalog));
    return;
  }
  if (!isPathAllowedByPlatformPreset(path)) {
    replaceHashPath(getFirstAllowedNavPath());
  }
}

function renderPlaceholder(
  path: string,
  title: string,
  tabModule?: NavModule,
  opts?: {
    brandProductsSubnav?: boolean;
    brandMenuSubnav?: boolean;
    storeMenuSubnav?: boolean;
    deviceManagementHardwareSubnav?: boolean;
    tipsManagementSubnav?: boolean;
    teamReportsSubnav?: boolean;
  },
): string {
  if (path.startsWith("/operations/inventory-ordering/materials") || path.startsWith("/operations/inventory-ordering/expiry/rules")) {
    return `<section class="rounded-xl border border-border bg-card p-6" data-inventory-route-placeholder>
      <h2 class="text-lg font-semibold">${escapeHtml(title)}</h2>
      <p class="mt-3 text-sm text-muted-foreground">待配置：此功能入口与路由已建立，尚未接入对应库存业务页面。</p>
      <p class="mt-3 text-sm text-muted-foreground">当前地址：<code>${escapeHtml(path)}</code></p>
    </section>`;
  }
  if (isNativeLoyaltyPath(path)) return renderLoyaltyPage(path);
  const demoCommercePage = renderDemoCommercePage(path);
  if (demoCommercePage !== null) return demoCommercePage;
  if (path.startsWith("/members/loyalty/")) {
    return `<section class="loyalty-page"><div class="loyalty-panel" data-member-route-placeholder>
      <h2>${escapeHtml(title)}</h2>
      <p class="loyalty-muted">此功能尚未配置。</p>
    </div></section>`;
  }
  if (path.startsWith("/members/")) {
    return `<section class="rounded-xl border border-border bg-card p-6" data-member-route-placeholder>
      <h2 class="text-lg font-semibold">${escapeHtml(title)}</h2>
      <p class="mt-3 text-sm text-muted-foreground">待配置：此功能入口与路由已建立，请通过路由配置接入对应会员业务页面。</p>
      <p class="mt-3 text-sm text-muted-foreground">当前地址：<code>${escapeHtml(path)}</code></p>
    </section>`;
  }
  const sidebarSecond = tabModule?.subNavPlacement === "sidebar";
  const sheetSecond = tabModule?.subNavPlacement === "sheet";
  const brandProductsSubnav = opts?.brandProductsSubnav;
  const brandMenuSubnav = opts?.brandMenuSubnav;
  const storeMenuSubnav = opts?.storeMenuSubnav;
  const deviceManagementHardwareSubnav = opts?.deviceManagementHardwareSubnav;
  const tipsManagementSubnav = opts?.tipsManagementSubnav;
  const teamReportsSubnav = opts?.teamReportsSubnav;
  if (path.startsWith("/dashboard/")) {
    return renderDashboardPanel(path, title);
  }
  const modTitle = tabModule ? pick(tabModule.title, tabModule.titleEn) : "";
  const firstBullet = deviceManagementHardwareSubnav
    ? t("placeholder.bullet.deviceHw")
    : tipsManagementSubnav
      ? t("placeholder.bullet.tips")
      : teamReportsSubnav
        ? t("placeholder.bullet.teamReports")
        : brandProductsSubnav
            ? t("placeholder.bullet.brandProducts")
            : brandMenuSubnav
              ? t("placeholder.bullet.brandMenu")
              : storeMenuSubnav
                ? t("placeholder.bullet.storeMenu")
                : tabModule?.id === "permission-mgmt"
                  ? t("placeholder.bullet.permissions")
                  : tabModule?.id === "reservations"
                    ? t("placeholder.bullet.reservations")
                    : sheetSecond && tabModule
                      ? tf("placeholder.sheetModule", { title: modTitle })
                      : sidebarSecond && tabModule
                        ? tf("placeholder.sidebarModule", {
                            title: modTitle,
                          })
                        : tabModule
                          ? tf("placeholder.tabModule", { title: modTitle })
                          : "";
  const navDocLi = sidebarSecond || sheetSecond ? t("placeholder.navDocLong") : t("placeholder.navDocShort");
  const kpiLabels = [t("placeholder.kpi.sales"), t("placeholder.kpi.orders"), t("placeholder.kpi.staff")];
  const aggregationNote =
    tabModule?.id === "reports-finance" || path.startsWith("/reports/")
      ? `<p class="mt-3 text-sm text-muted-foreground">${escapeHtml(formatScopeAggregationNote(getUiLocale()))}</p>`
      : "";
  return `
    <div class="rounded-xl border border-border bg-card p-6 shadow-sm">
      <p class="text-sm text-muted-foreground leading-relaxed">${escapeHtml(t("placeholder.route"))}<code class="rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">${path}</code></p>
      <p class="mt-4 text-base text-card-foreground">${tf("placeholder.intro", { title })}</p>
      ${aggregationNote}
      <ul class="mt-4 list-inside list-disc space-y-2 text-sm text-muted-foreground">
        ${firstBullet ? `<li>${firstBullet}</li>` : ""}
        <li>${navDocLi}</li>
        <li>${t("placeholder.designTokens")}</li>
        <li>${t("placeholder.chainTab")}</li>
      </ul>
    </div>
    <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      ${kpiLabels
        .map(
          (label) =>
            `<div class="rounded-lg border border-border bg-card p-4 shadow-sm"><p class="text-xs font-medium text-muted-foreground">${escapeHtml(label)}</p><p class="mt-2 text-2xl font-semibold tabular-nums text-card-foreground">—</p></div>`,
        )
        .join("")}
    </div>
  `;
}

let fullscreenIframeModalEscapeHandler: ((e: KeyboardEvent) => void) | null = null;

function bindFullscreenIframeModal(dialogId: string, closeButtonId: string): void {
  const goBack = (): void => {
    if (fullscreenIframeModalEscapeHandler) {
      window.removeEventListener("keydown", fullscreenIframeModalEscapeHandler);
      fullscreenIframeModalEscapeHandler = null;
    }
    location.hash = "#/dashboard/overview";
  };
  fullscreenIframeModalEscapeHandler = (e: KeyboardEvent): void => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    goBack();
  };
  window.addEventListener("keydown", fullscreenIframeModalEscapeHandler);
  document.getElementById(closeButtonId)?.addEventListener("click", (e) => {
    e.preventDefault();
    goBack();
  });
  requestAnimationFrame(() => {
    document.getElementById(dialogId)?.focus({ preventScroll: true });
  });
}

function applyDefaultDemoBrandView(): boolean {
  if (getAuthenticatedEmail()?.trim().toLowerCase() !== DEMO_LOGIN_ACCOUNT || isViewSwitchRestricted()) return false;
  // Default presentation only: retain account identity, grants and explicit deep links.
  writeAppShellMode("merchant");
  return switchToBrandView(() => {});
}

function mountLoginShell(): void {
  lastPrimaryShellMountPath = "";
  unmountDemoSwitchFab();
  const app = document.getElementById("app");
  if (!app) return;
  app.innerHTML = renderLoginPage();
  bindLoginPage(() => {
    syncSessionForAuthenticatedUser();
    const useBrandDefault = getAuthenticatedEmail()?.trim().toLowerCase() === DEMO_LOGIN_ACCOUNT && !isViewSwitchRestricted();
    if (useBrandDefault) {
      // Leave /login before scope-change events can synchronously remount the shell.
      replaceHashPath(APP_NAV_HOME_PATH);
      applyDefaultDemoBrandView();
    }
    replaceHashPath(useBrandDefault ? APP_NAV_HOME_PATH : currentMAccount() ? M_PAGES.find(page => mCanVisit(page.path))?.path ?? '/m-platform/permissions/overview' : needsPlatformPresetOnboarding() ? ONBOARDING_PATH : APP_NAV_HOME_PATH);
    mount();
  });
}

let activePayrollPage: PayrollPageHandle | null = null;
let activeEmployeesPage: EmployeesPageHandle | null = null;
let activeTipsPage: TipsPageHandle | null = null;
let lastMountedContentPath = "";

function destroyTeamEmployeesPage(): void {
  activeEmployeesPage?.destroy();
  activeEmployeesPage = null;
}

function destroyTeamTipsPage(): void {
  activeTipsPage?.destroy();
  activeTipsPage = null;
}

function mount(): void {
  withPageInitialization(mountInitializedPage);
}

function mountInitializedPage(): void {
  // Keep the payroll runtime (drafts, employee selection and export jobs) across sibling views.
  const retainedPayrollRoot = activePayrollPage && isAuthenticated() && isTeamPayrollReportPath(location.hash.slice(1))
    ? document.querySelector<HTMLElement>('[data-team-payroll-root]') : null;
  if (!retainedPayrollRoot) {
    activePayrollPage?.destroy();
    activePayrollPage = null;
  }
  destroyTeamEmployeesPage();
  // Sidebar-only redraws must not recreate the automatic allocation runtime.
  const retainedTipsRoot = activeTipsPage && isAuthenticated() && activeTipsPage.canRetain()
    ? document.querySelector<HTMLElement>('[data-team-tips-root]') : null;
  if (!retainedTipsRoot) destroyTeamTipsPage();
  releaseFohMenuOrderLimitsFullscreen();
  releaseFohBuffetRulesFullscreen();
  bindChainBrandOrgSyncListener();
  normalizeTabModuleHashes();
  applyUiLocaleToDocument(getUiLocale());
  syncProductVersionDocumentAttribute();

  const authPath = location.hash.slice(1) || "";
  const previousMountedContentPath = lastMountedContentPath;
  lastMountedContentPath = authPath;
  if (isPitContentPath(authPath) || isPitShellMode()) {
    const normalizedPath = isPitContentPath(authPath) ? normalizePitPath(authPath) : PIT_DEFAULT_PATH;
    if (normalizedPath !== authPath) {
      replaceHashPath(normalizedPath);
    }
    if (!isPitShellMode()) enterPitShell();
    unmountDemoSwitchFab();
    if (!guardPitRouteMount(`#${normalizedPath}`)) return;
    if (handlePitInShellNavigation(normalizedPath)) return;
    const app = document.getElementById("app");
    if (!app) return;
    app.innerHTML = mountPitShell(mount, normalizedPath);
    bindPitShell(mount);
    return;
  }
  if (!isAuthenticated()) {
    if (authPath !== LOGIN_PATH) {
      replaceHashPath(LOGIN_PATH);
    }
    mountLoginShell();
    return;
  }
  if (consumeDelegatedBackendEntry()) return;
  const demoScenario = isMerchantDemoAccount() ? ensureDemoScenario() : null;
  if (demoScenario) synchronizeDemoEmployeeRoster(demoScenario);
  ensureMvpDefaultPlatformPresetOnboardingSkipped();
  if (!shouldShowAiAssistantControl()) {
    setAiAssistantPanelOpen(false);
  }
  if (ensureMvpGroupHqViewSwitchHidden(mount)) return;
  if (ensureMvpMPlatformViewSwitchHidden(mount)) return;
  if (authPath === LOGIN_PATH && getAuthenticatedEmail()?.trim().toLowerCase() === DEMO_LOGIN_ACCOUNT && !isViewSwitchRestricted()) {
    replaceHashPath(APP_NAV_HOME_PATH);
    applyDefaultDemoBrandView();
    mount();
    return;
  }
  if (authPath === LOGIN_PATH && currentMAccount()) {
    replaceHashPath(M_PAGES.find(page => mCanVisit(page.path))?.path ?? '/m-platform/permissions/overview');
    mount();
    return;
  }
  if (authPath === LOGIN_PATH) {
    replaceHashPath(needsPlatformPresetOnboarding() ? ONBOARDING_PATH : APP_NAV_HOME_PATH);
    mount();
    return;
  }
  if (!isMPlatformContentPath(authPath) && needsPlatformPresetOnboarding()) {
    if (!isPlatformPresetOnboardingPath(authPath)) {
      replaceHashPath(ONBOARDING_PATH);
    }
    unmountDemoSwitchFab();
    mountPlatformPresetOnboardingShell(mount);
    return;
  }
  if (isPlatformPresetOnboardingPath(authPath)) {
    replaceHashPath(APP_NAV_HOME_PATH);
    mount();
    return;
  }

  if (
    isLegacyBContentPath(authPath) ||
    (isLegacyBShellMode() &&
      !isEmenuLocalContentPath(authPath) &&
      !isKioskLocalContentPath(authPath) &&
      !isMPlatformContentPath(authPath) &&
      !isPitContentPath(authPath))
  ) {
    if (isViewSwitchRestricted()) {
      exitLegacyBShell();
      replaceHashPath(APP_NAV_HOME_PATH);
      mount();
      return;
    }
    const normalizedPath = normalizeLegacyBPath(authPath);
    if (normalizedPath !== authPath) {
      replaceHashPath(normalizedPath);
      mount();
      return;
    }
    if (!isLegacyBShellMode()) enterLegacyBShell();
    if (!isLegacyBContentPath(previousMountedContentPath)) beginLegacyBVisit();
    const app = document.getElementById("app");
    if (!app) return;
    app.innerHTML = mountLegacyBShell();
    bindLegacyBShell(mount);
    return;
  }

  if (
    isEmenuLocalContentPath(authPath) ||
    (isEmenuLocalShellMode() && !isKioskLocalContentPath(authPath) && !isMPlatformContentPath(authPath) && !isLegacyBContentPath(authPath) && !isPitContentPath(authPath))
  ) {
    if (isViewSwitchRestricted()) {
      exitEmenuLocalShell();
      replaceHashPath(APP_NAV_HOME_PATH);
      mount();
      return;
    }
    const normalizedPath = normalizeEmenuLocalPath(authPath);
    if (authPath !== normalizedPath) {
      replaceHashPath(EMENU_LOCAL_DEFAULT_PATH);
      mount();
      return;
    }
    if (!isEmenuLocalShellMode()) enterEmenuLocalShell();
    const app = document.getElementById("app");
    if (!app) return;
    app.innerHTML = mountEmenuLocalShell(mount, normalizedPath);
    bindEmenuLocalShell(mount);
    return;
  }

  if (
    isKioskLocalContentPath(authPath) ||
    (isKioskLocalShellMode() && !isEmenuLocalContentPath(authPath) && !isMPlatformContentPath(authPath) && !isLegacyBContentPath(authPath) && !isPitContentPath(authPath))
  ) {
    if (isViewSwitchRestricted()) {
      exitKioskLocalShell();
      replaceHashPath(APP_NAV_HOME_PATH);
      mount();
      return;
    }
    const normalizedPath = normalizeKioskLocalPath(authPath);
    if (authPath !== normalizedPath) {
      replaceHashPath(KIOSK_LOCAL_DEFAULT_PATH);
      mount();
      return;
    }
    if (!isKioskLocalShellMode()) enterKioskLocalShell();
    const app = document.getElementById("app");
    if (!app) return;
    app.innerHTML = mountKioskLocalShell(mount, normalizedPath);
    bindKioskLocalShell(mount);
    return;
  }

  if (isMPlatformContentPath(authPath) || (isMPlatformShellMode() && !isLegacyBContentPath(authPath) && !isPitContentPath(authPath))) {
    if (!shouldShowMPlatformViewSwitchOption()) {
      exitMPlatformShell();
      replaceHashPath(APP_NAV_HOME_PATH);
      mount();
      return;
    }
    if (!isMPlatformContentPath(authPath)) {
      replaceHashPath(NAV_BLUEPRINT_ROUTE_PREFIX);
      mount();
      return;
    }
    if (!isMPlatformShellMode()) enterMPlatformShell();
    const app = document.getElementById("app");
    if (!app) return;
    const wasAdminShell = !!app.querySelector("[data-m-platform-shell], [data-b-merchant-content], [data-decoration-workbench]");
    const previousRoutedTab = app.querySelector('[data-admin-routed-tabs] [role="tab"][aria-selected="true"]');
    const routedTabHadFocus = previousRoutedTab === document.activeElement;
    const movingLayer = app.querySelector<HTMLElement>('[data-m-nav-layer]:not(.hidden)');
    const enteringLayer = movingLayer?.getAnimations().some((animation) => animation.playState === "running")
      ? movingLayer.id : "";
    app.innerHTML = mountMPlatformShell(mount, authPath);
    const routeChanged = previousMountedContentPath.split("?")[0] !== readAppHashPath().split("?")[0];
    if (wasAdminShell && routeChanged) {
      const currentRoutedTab = app.querySelector<HTMLElement>('[data-admin-routed-tabs] [role="tab"][aria-selected="true"]');
      const isRoutedTabChange = currentRoutedTab && previousRoutedTab &&
        currentRoutedTab.getAttribute("href") !== previousRoutedTab.getAttribute("href");
      if (isRoutedTabChange && routedTabHadFocus) currentRoutedTab.focus({ preventScroll: true });
      revealAdminContent(
        isRoutedTabChange
          ? app.querySelector("[data-admin-routed-tab-panel]")
          : app.querySelector("[data-admin-motion-page], [data-m-platform-content]"),
        isRoutedTabChange ? "tab" : "page",
      );
    }
    const currentLayer = enteringLayer ? document.getElementById(enteringLayer) : null;
    if (currentLayer && !currentLayer.classList.contains("hidden")) slideAdminNavigationIn(currentLayer);
    bindMPlatformShell(mount);
    bindSidebarUserCenter(() => {
      exitMPlatformShell();
      replaceHashPath(LOGIN_PATH);
      mount();
    });
    return;
  }

  refreshSessionOnMount();
  if (demoScenario) synchronizeDemoTeamSchedule(demoScenario, resolveEffectiveScope().storeIds);
  clearLegacyHeaderRegionFilter();

  const merchantPresetPath = readAppHashPath();
  const legacyDeploymentLogRedirect = resolveLegacyDistributionLogRedirect(merchantPresetPath);
  if (legacyDeploymentLogRedirect) {
    replaceHashPath(legacyDeploymentLogRedirect);
    mount();
    return;
  }
  if (isPlatformPresetPath(merchantPresetPath)) {
    const guard = guardMerchantPlatformPresetPath(merchantPresetPath);
    if (guard.rejectedEdit) {
      window.alert("该业态×产线组合不在本店登录引导范围内，无法配置。");
      if (guard.path !== merchantPresetPath) {
        replaceHashPath(guard.path);
        mount();
        return;
      }
    }
  }

  guardNavModuleAccess(readAppHashPath());

  const previousMerchantPath = lastPrimaryShellMountPath;
  const enteringMerchantShell = previousMerchantPath === "";
  if (enteringMerchantShell) {
    closeAllSidebarSecondarySheets();
    navigationSheetStack = null;
    lastNavHubMountPathByModuleId = {};
  }

  const mountPathForSheet = readAppHashPath();
  const enteredNavHome =
    isNavHomePath(mountPathForSheet) && !isNavHomePath(lastPrimaryShellMountPath);
  if (enteredNavHome) {
    closeAllSidebarSecondarySheets();
    lastNavHubMountPathByModuleId = {};
  }
  lastPrimaryShellMountPath = mountPathForSheet;
  if (
    lastSidebarMountPathForInventorySheet !== mountPathForSheet &&
    !isInventoryManagementPath(mountPathForSheet)
  ) {
    setInventorySecondarySheetOpen(false);
  }
  lastSidebarMountPathForInventorySheet = mountPathForSheet;

  if (
    lastSidebarMountPathForProductCenterMainSheet !== mountPathForSheet &&
    !isProductCenterMainHubPath(mountPathForSheet)
  ) {
    setProductCenterMainSecondarySheetOpen(false);
  }
  lastSidebarMountPathForProductCenterMainSheet = mountPathForSheet;

  if (
    lastSidebarMountPathForMarketingSheet !== mountPathForSheet &&
    !isMarketingHubPath(mountPathForSheet)
  ) {
    setMarketingSecondarySheetOpen(false);
  }
  lastSidebarMountPathForMarketingSheet = mountPathForSheet;

  if (
    lastSidebarMountPathForPromotionsSheet !== mountPathForSheet &&
    !isPromotionsHubPath(mountPathForSheet)
  ) {
    setPromotionsSecondarySheetOpen(false);
  }
  lastSidebarMountPathForPromotionsSheet = mountPathForSheet;

  if (
    lastSidebarMountPathForMembersSheet !== mountPathForSheet &&
    !isMembersHubPath(mountPathForSheet)
  ) {
    setMembersSecondarySheetOpen(false);
  }
  lastSidebarMountPathForMembersSheet = mountPathForSheet;

  if (
    lastSidebarMountPathForGiftCardsSheet !== mountPathForSheet &&
    !isGiftCardsHubPath(mountPathForSheet)
  ) {
    setGiftCardsSecondarySheetOpen(false);
  }
  lastSidebarMountPathForGiftCardsSheet = mountPathForSheet;

  if (
    lastSidebarMountPathForReportsSheet !== mountPathForSheet &&
    !isReportsCenterHubPath(mountPathForSheet)
  ) {
    setReportsSecondarySheetOpen(false);
  }
  lastSidebarMountPathForReportsSheet = mountPathForSheet;

  if (
    lastSidebarMountPathForPrintSheet !== mountPathForSheet &&
    !isPrintTemplatesHubPath(mountPathForSheet)
  ) {
    setPrintSecondarySheetOpen(false);
  }
  lastSidebarMountPathForPrintSheet = mountPathForSheet;

  if (
    lastSidebarMountPathForReservationsSheet !== mountPathForSheet &&
    !isReservationsHubPath(mountPathForSheet)
  ) {
    setReservationsSecondarySheetOpen(false);
  }
  lastSidebarMountPathForReservationsSheet = mountPathForSheet;

  const prevHubPathsForSheets = { ...lastNavHubMountPathByModuleId };
  syncNavModuleSheetsOnRouteChange(mountPathForSheet);
  if (!enteringMerchantShell) {
    ensureNavModuleSheetsOpenForPath(mountPathForSheet, prevHubPathsForSheets);
  }

  if (fullscreenIframeModalEscapeHandler) {
    window.removeEventListener("keydown", fullscreenIframeModalEscapeHandler);
    fullscreenIframeModalEscapeHandler = null;
  }
  if (aiAssistantPanelEscapeHandler) {
    window.removeEventListener("keydown", aiAssistantPanelEscapeHandler);
    aiAssistantPanelEscapeHandler = null;
  }

  const app = document.getElementById("app");
  if (!app) return;

  unlockAppScrollForAiPanel();

  /** 全量重绘会替换 #nav-tree：合并 DOM 读值与 session 记忆，避免二次 mount 时读到的 scrollTop 为 0 */
  const prevNavScrollTop = document.getElementById("nav-tree")?.scrollTop ?? 0;
  const targetNavScroll = Math.max(prevNavScrollTop, readSidebarNavScrollMemory());
  const currentPath = readAppHashPath();
  const wasMerchantShell = !!app.querySelector("[data-b-merchant-content], [data-decoration-workbench]");
  const wasMPlatform = !!app.querySelector("[data-m-platform-shell]");
  const previousSheet = app.querySelector<HTMLElement>('[data-hub-sheet-root][aria-hidden="false"]');
  const previousTabs = app.querySelector<HTMLElement>("[data-module-motion-tabs]");
  const moduleTabsHadFocus = !!previousTabs?.contains(document.activeElement);
  const previousTab = previousTabs?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
  const previousIndicator = previousTab?.querySelector("[data-module-tab-indicator]")?.getBoundingClientRect();
  const standaloneDecoration = /^\/brand-decoration\/pages\/edit\/[^/?]+$/.test(currentPath.split("?")[0]);
  const previousMain = app.querySelector<HTMLElement>("main");
  const prevMainScrollTop = previousMain?.hasAttribute("data-decoration-workbench") === standaloneDecoration
    ? previousMain.scrollTop
    : 0;
  const decorationGate = standaloneDecoration ? renderServiceGate(currentPath) : null;

  app.innerHTML = standaloneDecoration ? `
    <div class="flex h-dvh min-h-0 w-full flex-col overflow-hidden">
      ${renderImpersonationBanner()}
      <main data-decoration-workbench class="min-h-0 min-w-0 flex-1 overflow-auto bg-background">
        ${decorationGate ?? (renderServiceTrialNotice(currentPath) + renderBrandDecorationPage(currentPath))}
      </main>
    </div>
  ` : `
    <div class="relative flex h-dvh min-h-0 w-full flex-col overflow-hidden">
      ${renderImpersonationBanner()}
      <div data-mb-shell-layout ${currentPath.startsWith("/members/loyalty/") ? "data-loyalty-shell" : ""} class="flex min-h-0 min-w-0 flex-1 overflow-hidden">
        ${renderSidebar()}
        ${renderMain()}
      </div>
      ${renderAiAssistantFloatingPanel()}
    </div>
  `;

  installServiceEntitlementRuntime(mount);
  bindServiceGate(mount);
  bindLoyaltyNavigation(app, currentPath);
  bindLoyaltyPage(app);
  if (document.querySelector("[data-promotion-page]")) {
    const scope = resolveEffectiveScope();
    const key = JSON.stringify([scope.perspective, scope.groupId, [...scope.brandIds].sort(), [...scope.storeIds].sort()]);
    const access = currentBrandAccess(pageKey(PROMOTIONS_PATH));
    bindPromotionPage(document, key, access === undefined || access === "edit",
      currentServiceAccess("/members/card/coupon-mgmt").some(right => right.usable),
      getAuthenticatedEmail()?.trim().toLowerCase() === DEMO_LOGIN_ACCOUNT && !isViewSwitchRestricted());
  }
  if (document.querySelector("[data-cloud-promotions]")) {
    const scope = resolveEffectiveScope();
    const key = JSON.stringify([scope.perspective, scope.groupId, [...scope.brandIds].sort(), [...scope.storeIds].sort()]);
    const access = currentBrandAccess(pageKey(CLOUD_PROMOTIONS_PATH));
    bindCloudPromotions(document, key, access === undefined || access === "edit",
      getAuthenticatedEmail()?.trim().toLowerCase() === DEMO_LOGIN_ACCOUNT && !isViewSwitchRestricted());
  }
  mountNavigationSubmenuSheet(app);
  bindNavigationSubmenuSheets(app.firstElementChild as HTMLElement);
  if (wasMerchantShell) {
    syncMerchantNavigationMotion(app, previousSheet, previousMerchantPath === currentPath);
    if (previousMerchantPath.split("?")[0] !== currentPath.split("?")[0]) {
      const tabs = app.querySelector<HTMLElement>("[data-module-motion-tabs]");
      const tab = tabs?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      const indicator = tab?.querySelector<HTMLElement>("[data-module-tab-indicator]") ?? null;
      const isTabChange = !!tab && !!previousTab &&
        previousTabs?.dataset.moduleMotionTabs === tabs?.dataset.moduleMotionTabs &&
        previousTab.getAttribute("href") !== tab.getAttribute("href");
      if (isTabChange && moduleTabsHadFocus) tab.focus({ preventScroll: true });
      if (isTabChange && previousIndicator?.width && indicator) {
        const next = indicator.getBoundingClientRect();
        if (next.width) playAdminMotion(indicator, [
          { transform: `translateX(${previousIndicator.left - next.left}px) scaleX(${previousIndicator.width / next.width})` },
          { transform: "none" },
        ], adminMotion.tab);
      }
      revealAdminContent(app.querySelector("#module-tab-panel, [data-decoration-workbench]"), isTabChange ? "tab" : "page");
    }
  } else if (wasMPlatform) {
    revealAdminContent(app.querySelector("#module-tab-panel, [data-decoration-workbench]"));
  }

  const payrollRoot = app.querySelector<HTMLElement>("[data-team-payroll-root]");
  if (payrollRoot) {
    if (retainedPayrollRoot && activePayrollPage) {
      payrollRoot.replaceWith(retainedPayrollRoot);
      activePayrollPage.setPath(location.hash);
    } else activePayrollPage = mountPayrollPage(payrollRoot, createPayrollPageContext());
  } else if (retainedPayrollRoot) {
    activePayrollPage?.destroy();
    activePayrollPage = null;
  }

  const employeesRoot = app.querySelector<HTMLElement>("[data-team-employees-root]");
  if (employeesRoot) {
    activeEmployeesPage = mountEmployeesPage(employeesRoot, createEmployeesPageContext(),
      /^#\/team\/roles-employees\/roles(?:\/|$)/.test(location.hash) ? "roles" : "employees");
  }

  const tipsRoot = app.querySelector<HTMLElement>("[data-team-tips-root]");
  if (tipsRoot) {
    if (retainedTipsRoot && activeTipsPage) {
      tipsRoot.replaceWith(retainedTipsRoot);
      activeTipsPage.reattach();
    } else activeTipsPage = mountTipsPage(tipsRoot, parseTipsRoute(location.hash), createTipsPageContext());
  } else if (retainedTipsRoot) {
    destroyTeamTipsPage();
  }

  bindMarketingScreensaverFullscreenFlow(app);
  bindMarketingDisplayPage(app);
  bindBrandDecorationPage(app);
  app.querySelectorAll<HTMLElement>('[data-product-images][data-merchant-images]').forEach(bindProductImages);
  bindTipOutRulesFullscreenFlow(app);

  const applySidebarNavScroll = (): void => {
    const nav = document.getElementById("nav-tree");
    if (!nav) return;
    const maxScroll = Math.max(0, nav.scrollHeight - nav.clientHeight);
    nav.scrollTop = Math.min(targetNavScroll, maxScroll);
    rememberSidebarNavScroll(nav.scrollTop);
  };
  requestAnimationFrame(() => {
    applySidebarNavScroll();
    requestAnimationFrame(applySidebarNavScroll);
  });

  if (prevMainScrollTop > 0) {
    const applyMainScroll = (): void => {
      const main = document.querySelector<HTMLElement>("#app main");
      if (!main) return;
      const maxScroll = Math.max(0, main.scrollHeight - main.clientHeight);
      main.scrollTop = Math.min(prevMainScrollTop, maxScroll);
    };
    requestAnimationFrame(() => {
      applyMainScroll();
      requestAnimationFrame(applyMainScroll);
    });
  }

  applyHubSearchFocusHighlight();
  if (consumeHubSheetSearchInputRefocus()) {
    const input = document.querySelector<HTMLInputElement>("[data-hub-sheet-search-input]");
    if (input) {
      const len = input.value.length;
      input.focus();
      try {
        input.setSelectionRange(len, len);
      } catch {
        /* ignore */
      }
    }
  }

  app.firstElementChild?.addEventListener(
    "click",
    (e) => {
      if (bypassHubSearchLeaveGuard) return;
      const active = getActiveSettingEditContext();
      if (active?.mode !== "search" || !active.hubId || !isPageSavePending(active.scopeKey)) return;
      const target = e.target as HTMLElement;
      const actionTarget = target.closest<HTMLElement>(
        [
          "[data-hub-sheet-search-clear]",
          "[data-hub-search-hit]",
          "[data-nav-module-sheet-secondary-close]",
          "[data-inventory-secondary-close]",
          "[data-product-center-main-secondary-close]",
          "[data-marketing-secondary-close]",
          "[data-promotions-secondary-close]",
          "[data-members-secondary-close]",
          "[data-gift-cards-secondary-close]",
          "[data-reports-secondary-close]",
          "[data-print-secondary-close]",
          "[data-reservations-secondary-close]",
          "#nav-tree a[href^='#']",
          "#nav-tree [data-inventory-sidebar-open]",
          "#nav-tree [data-product-center-main-sidebar-open]",
          "#nav-tree [data-marketing-sidebar-open]",
          "#nav-tree [data-promotions-sidebar-open]",
          "#nav-tree [data-members-sidebar-open]",
          "#nav-tree [data-gift-cards-sidebar-open]",
          "#nav-tree [data-reports-sidebar-open]",
          "#nav-tree [data-print-sidebar-open]",
          "#nav-tree [data-reservations-sidebar-open]",
          "#nav-tree [data-nav-module-sheet-sidebar-open]",
          "[data-hub-sheet-root] a[href^='#']",
        ].join(","),
      );
      if (!actionTarget) return;
      e.preventDefault();
      e.stopPropagation();
      e.stopImmediatePropagation();
      void guardHubSearchEditAction(active.hubId, () => replayHubSearchGuardedClick(actionTarget));
    },
    true,
  );

  document.getElementById("nav-tree")?.addEventListener(
    "scroll",
    () => {
      const nav = document.getElementById("nav-tree");
      if (nav) rememberSidebarNavScroll(nav.scrollTop);
    },
    { passive: true },
  );

  document.getElementById("nav-tree")?.addEventListener(
    "click",
    (e) => {
      const invBtn = (e.target as HTMLElement).closest("[data-inventory-sidebar-open]");
      if (invBtn && invBtn instanceof HTMLButtonElement) {
        e.preventDefault();
        closeAllNavModuleSheets();
        setProductCenterMainSecondarySheetOpen(false);
        setMarketingSecondarySheetOpen(false);
        setPromotionsSecondarySheetOpen(false);
        setMembersSecondarySheetOpen(false);
        setGiftCardsSecondarySheetOpen(false);
        setReportsSecondarySheetOpen(false);
        setPrintSecondarySheetOpen(false);
        setReservationsSecondarySheetOpen(false);
        setInventorySecondarySheetOpen(true);
        mount();
        return;
      }
      const pcmBtn = (e.target as HTMLElement).closest("[data-product-center-main-sidebar-open]");
      if (pcmBtn && pcmBtn instanceof HTMLButtonElement) {
        e.preventDefault();
        closeAllNavModuleSheets();
        setInventorySecondarySheetOpen(false);
        setMarketingSecondarySheetOpen(false);
        setPromotionsSecondarySheetOpen(false);
        setMembersSecondarySheetOpen(false);
        setGiftCardsSecondarySheetOpen(false);
        setReportsSecondarySheetOpen(false);
        setPrintSecondarySheetOpen(false);
        setReservationsSecondarySheetOpen(false);
        setProductCenterMainSecondarySheetOpen(true);
        mount();
        return;
      }
      const mktBtn = (e.target as HTMLElement).closest("[data-marketing-sidebar-open]");
      if (mktBtn && mktBtn instanceof HTMLButtonElement) {
        e.preventDefault();
        closeAllNavModuleSheets();
        setInventorySecondarySheetOpen(false);
        setProductCenterMainSecondarySheetOpen(false);
        setPromotionsSecondarySheetOpen(false);
        setMembersSecondarySheetOpen(false);
        setGiftCardsSecondarySheetOpen(false);
        setReportsSecondarySheetOpen(false);
        setPrintSecondarySheetOpen(false);
        setReservationsSecondarySheetOpen(false);
        setMarketingSecondarySheetOpen(true);
        mount();
        return;
      }
      const promoBtn = (e.target as HTMLElement).closest("[data-promotions-sidebar-open]");
      if (promoBtn && promoBtn instanceof HTMLButtonElement) {
        e.preventDefault();
        closeAllNavModuleSheets();
        setInventorySecondarySheetOpen(false);
        setProductCenterMainSecondarySheetOpen(false);
        setMarketingSecondarySheetOpen(false);
        setMembersSecondarySheetOpen(false);
        setGiftCardsSecondarySheetOpen(false);
        setReportsSecondarySheetOpen(false);
        setPrintSecondarySheetOpen(false);
        setReservationsSecondarySheetOpen(false);
        setPromotionsSecondarySheetOpen(true);
        mount();
        return;
      }
      const memBtn = (e.target as HTMLElement).closest("[data-members-sidebar-open]");
      if (memBtn && memBtn instanceof HTMLButtonElement) {
        e.preventDefault();
        closeAllNavModuleSheets();
        setInventorySecondarySheetOpen(false);
        setProductCenterMainSecondarySheetOpen(false);
        setMarketingSecondarySheetOpen(false);
        setPromotionsSecondarySheetOpen(false);
        setGiftCardsSecondarySheetOpen(false);
        setReportsSecondarySheetOpen(false);
        setPrintSecondarySheetOpen(false);
        setReservationsSecondarySheetOpen(false);
        setMembersSecondarySheetOpen(true);
        mount();
        return;
      }
      const rptBtn = (e.target as HTMLElement).closest("[data-reports-sidebar-open]");
      if (rptBtn && rptBtn instanceof HTMLButtonElement) {
        e.preventDefault();
        closeAllNavModuleSheets();
        setInventorySecondarySheetOpen(false);
        setProductCenterMainSecondarySheetOpen(false);
        setMarketingSecondarySheetOpen(false);
        setPromotionsSecondarySheetOpen(false);
        setMembersSecondarySheetOpen(false);
        setGiftCardsSecondarySheetOpen(false);
        setPrintSecondarySheetOpen(false);
        setReservationsSecondarySheetOpen(false);
        setReportsSecondarySheetOpen(true);
        mount();
        return;
      }
      const printBtn = (e.target as HTMLElement).closest("[data-print-sidebar-open]");
      if (printBtn && printBtn instanceof HTMLButtonElement) {
        e.preventDefault();
        closeAllNavModuleSheets();
        setInventorySecondarySheetOpen(false);
        setProductCenterMainSecondarySheetOpen(false);
        setMarketingSecondarySheetOpen(false);
        setPromotionsSecondarySheetOpen(false);
        setMembersSecondarySheetOpen(false);
        setGiftCardsSecondarySheetOpen(false);
        setReportsSecondarySheetOpen(false);
        setReservationsSecondarySheetOpen(false);
        setPrintSecondarySheetOpen(true);
        mount();
        return;
      }
      const resvBtn = (e.target as HTMLElement).closest("[data-reservations-sidebar-open]");
      if (resvBtn && resvBtn instanceof HTMLButtonElement) {
        e.preventDefault();
        closeAllNavModuleSheets();
        setInventorySecondarySheetOpen(false);
        setProductCenterMainSecondarySheetOpen(false);
        setMarketingSecondarySheetOpen(false);
        setPromotionsSecondarySheetOpen(false);
        setMembersSecondarySheetOpen(false);
        setGiftCardsSecondarySheetOpen(false);
        setReportsSecondarySheetOpen(false);
        setPrintSecondarySheetOpen(false);
        setReservationsSecondarySheetOpen(true);
        mount();
        return;
      }
      const gcBtn = (e.target as HTMLElement).closest("[data-gift-cards-sidebar-open]");
      if (gcBtn && gcBtn instanceof HTMLButtonElement) {
        e.preventDefault();
        closeAllNavModuleSheets();
        setInventorySecondarySheetOpen(false);
        setProductCenterMainSecondarySheetOpen(false);
        setMarketingSecondarySheetOpen(false);
        setPromotionsSecondarySheetOpen(false);
        setMembersSecondarySheetOpen(false);
        setReportsSecondarySheetOpen(false);
        setPrintSecondarySheetOpen(false);
        setReservationsSecondarySheetOpen(false);
        setGiftCardsSecondarySheetOpen(true);
        mount();
        return;
      }
      const navModSheetBtn = (e.target as HTMLElement).closest("[data-nav-module-sheet-sidebar-open]");
      if (navModSheetBtn && navModSheetBtn instanceof HTMLButtonElement) {
        const sid = navModSheetBtn.getAttribute("data-nav-module-sheet-sidebar-open");
        if (!sid) return;
        e.preventDefault();
        setInventorySecondarySheetOpen(false);
        setProductCenterMainSecondarySheetOpen(false);
        setMarketingSecondarySheetOpen(false);
        setPromotionsSecondarySheetOpen(false);
        setMembersSecondarySheetOpen(false);
        setGiftCardsSecondarySheetOpen(false);
        setReportsSecondarySheetOpen(false);
        setPrintSecondarySheetOpen(false);
        setReservationsSecondarySheetOpen(false);
        closeAllNavModuleSheets();
        setNavModuleSheetOpen(sid, true);
        mount();
        return;
      }
      const navLink = (e.target as HTMLElement).closest("a[href^='#']");
      if (navLink && navLink instanceof HTMLAnchorElement) {
        const p = navLink.getAttribute("href")?.slice(1) ?? "";
        if (navLink.closest("[data-hub-sheet-root]")) {
          activeTertiarySheetTrail = [];
          closeAllSidebarSecondarySheets();
        }
        if (isNavHomePath(p)) {
          closeAllSidebarSecondarySheets();
        }
        if (p && !isInventoryManagementPath(p)) {
          setInventorySecondarySheetOpen(false);
        }
        if (p && !isProductCenterMainHubPath(p)) {
          setProductCenterMainSecondarySheetOpen(false);
        }
        if (p && !isMarketingHubPath(p)) {
          setMarketingSecondarySheetOpen(false);
        }
        if (p && !isPromotionsHubPath(p)) {
          setPromotionsSecondarySheetOpen(false);
        }
        if (p && !isMembersHubPath(p)) {
          setMembersSecondarySheetOpen(false);
        }
        if (p && !isGiftCardsHubPath(p)) {
          setGiftCardsSecondarySheetOpen(false);
        }
        if (p && !isReportsCenterHubPath(p)) {
          setReportsSecondarySheetOpen(false);
        }
        if (p && !isPrintTemplatesHubPath(p)) {
          setPrintSecondarySheetOpen(false);
        }
        if (p && !isReservationsHubPath(p)) {
          setReservationsSecondarySheetOpen(false);
        }
        for (const m of NAV_MODULES) {
          if (m.subNavPlacement !== "sheet") continue;
          if (p && !pathBelongsToModule(p, m)) setNavModuleSheetOpen(m.id, false);
        }
      }
      const moreToggle = (e.target as HTMLElement).closest("[data-sidebar-more-toggle]");
      if (moreToggle && moreToggle instanceof HTMLButtonElement) {
        e.preventDefault();
        const hashNow = readAppHashPath();
        const { more } = splitSidebarNavModules(getSidebarOrderedNavModules(), readSidebarNavLayoutPreset());
        const cur = getSidebarMoreExpanded(hashNow, more);
        const fromHeight = document.getElementById("sidebar-nav-more-list")?.getBoundingClientRect().height ?? 0;
        writeSidebarMoreExpanded(!cur);
        mount();
        document.querySelector<HTMLElement>("[data-sidebar-more-toggle]")?.focus({ preventScroll: true });
        const list = document.getElementById("sidebar-nav-more-list");
        if (list) {
          list.inert = cur;
          list.classList.remove("hidden");
          list.style.overflow = "clip";
          const height = cur ? 0 : list.scrollHeight;
          const animation = playAdminMotion(list, [
            { height: `${fromHeight}px` }, { height: `${height}px` },
          ], cur ? adminMotion.disclosure.exit : adminMotion.disclosure.enter, cur);
          afterAdminMotion([animation], () => {
            list.classList.toggle("hidden", cur);
            list.style.removeProperty("overflow");
            animation?.cancel();
          });
        }
        return;
      }
      const el = (e.target as HTMLElement).closest("[data-sidebar-toggle]");
      if (!el || !(el instanceof HTMLButtonElement)) return;
      const moduleId = el.getAttribute("data-sidebar-toggle");
      if (!moduleId) return;
      const mod = NAV_MODULES.find((x) => x.id === moduleId);
      if (!mod || mod.subNavPlacement !== "sidebar") return;
      e.preventDefault();
      const hash = readAppHashPath();
      const cur = getSidebarModuleExpanded(mod, hash);
      setSidebarModuleExpanded(mod.id, !cur);
      mount();
    },
    true,
  );

  document.getElementById("inventory-secondary-sheet")?.addEventListener(
    "click",
    (e) => {
      const hit = e.target as HTMLElement;
      if (hit.closest("[data-inventory-secondary-close]")) {
        e.preventDefault();
        setInventorySecondarySheetOpen(false);
        mount();
        return;
      }
      /** 滑层内「效期管理 / 物料管理」等链接仅切换路由，不关闭二级滑层（由 hashchange 触发 mount 保持打开态） */
    },
    true,
  );

  document.getElementById("product-center-main-secondary-sheet")?.addEventListener(
    "click",
    (e) => {
      const hit = e.target as HTMLElement;
      if (hit.closest("[data-pcm-sheet-bp-mgmt-toggle]")) {
        e.preventDefault();
        const hash = readAppHashPath();
        setPcmSheetBrandProductsMgmtExpanded(!getPcmSheetBrandProductsMgmtExpanded(hash));
        mount();
        return;
      }
      if (hit.closest("[data-pcm-sheet-brand-menu-toggle]")) {
        e.preventDefault();
        const hash = readAppHashPath();
        setPcmSheetBrandMenuExpanded(!getPcmSheetBrandMenuExpanded(hash));
        mount();
        return;
      }
      if (hit.closest("[data-pcm-sheet-store-menu-toggle]")) {
        e.preventDefault();
        const hash = readAppHashPath();
        setPcmSheetStoreMenuExpanded(!getPcmSheetStoreMenuExpanded(hash));
        mount();
        return;
      }
      if (hit.closest("[data-product-center-main-secondary-close]")) {
        e.preventDefault();
        setProductCenterMainSecondarySheetOpen(false);
        mount();
      }
    },
    true,
  );

  document.getElementById("marketing-secondary-sheet")?.addEventListener(
    "click",
    (e) => {
      const hit = e.target as HTMLElement;
      if (hit.closest("[data-marketing-secondary-close]")) {
        e.preventDefault();
        setMarketingSecondarySheetOpen(false);
        mount();
      }
    },
    true,
  );

  document.getElementById("promotions-secondary-sheet")?.addEventListener(
    "click",
    (e) => {
      const hit = e.target as HTMLElement;
      if (hit.closest("[data-promotions-secondary-close]")) {
        e.preventDefault();
        setPromotionsSecondarySheetOpen(false);
        mount();
      }
    },
    true,
  );

  document.getElementById("members-secondary-sheet")?.addEventListener(
    "click",
    (e) => {
      const hit = e.target as HTMLElement;
      if (hit.closest("[data-members-secondary-close]")) {
        e.preventDefault();
        setMembersSecondarySheetOpen(false);
        mount();
      }
    },
    true,
  );

  document.getElementById("gift-cards-secondary-sheet")?.addEventListener(
    "click",
    (e) => {
      const hit = e.target as HTMLElement;
      if (hit.closest("[data-gift-cards-secondary-close]")) {
        e.preventDefault();
        setGiftCardsSecondarySheetOpen(false);
        mount();
      }
    },
    true,
  );

  document.getElementById("reports-secondary-sheet")?.addEventListener(
    "click",
    (e) => {
      const hit = e.target as HTMLElement;
      if (hit.closest("[data-reports-secondary-close]")) {
        e.preventDefault();
        setReportsSecondarySheetOpen(false);
        mount();
      }
    },
    true,
  );

  document.getElementById("print-secondary-sheet")?.addEventListener(
    "click",
    (e) => {
      const hit = e.target as HTMLElement;
      if (hit.closest("[data-print-secondary-close]")) {
        e.preventDefault();
        setPrintSecondarySheetOpen(false);
        mount();
      }
    },
    true,
  );

  document.getElementById("reservations-secondary-sheet")?.addEventListener(
    "click",
    (e) => {
      const hit = e.target as HTMLElement;
      if (hit.closest("[data-reservations-secondary-close]")) {
        e.preventDefault();
        setReservationsSecondarySheetOpen(false);
        mount();
      }
    },
    true,
  );

  for (const hubId of listHubSheetSearchHubIds()) {
    const sheetDomId = getHubSheetDomId(hubId);
    document.getElementById(sheetDomId)?.addEventListener(
      "click",
      (e) => {
        const hit = e.target as HTMLElement;
        if (hit.closest(`[data-nav-module-sheet-secondary-close="${hubId}"]`)) {
          e.preventDefault();
          setNavModuleSheetOpen(hubId, false);
          mount();
          return;
        }
        const clearBtn = hit.closest(`[data-hub-sheet-search-clear="${hubId}"]`);
        if (clearBtn) {
          e.preventDefault();
          void guardHubSearchEditAction(hubId, () => {
            clearHubSheetSearch(hubId);
            mount();
          });
          return;
        }
        if (shouldEnterHubSearch(getHubSheetSearchQuery(hubId))) {
          const navLink = hit.closest(`#${CSS.escape(sheetDomId)} a[href^="#"]`);
          if (navLink instanceof HTMLAnchorElement) {
            clearHubSheetSearch(hubId);
            const nextPath = navLink.getAttribute("href")?.replace(/^#/, "") ?? "";
            if (!nextPath || nextPath === readAppHashPath()) {
              e.preventDefault();
              mount();
            }
          }
        }
      },
      true,
    );

    const searchInput = document.querySelector<HTMLInputElement>(
      `[data-hub-sheet-search-input="${hubId}"]`,
    );
    if (!searchInput) continue;
    type HubSearchInputEl = HTMLInputElement & {
      _hubSearchTimer?: number;
      _hubSearchComposing?: boolean;
    };
    const inputEl = searchInput as HubSearchInputEl;
    let userAuthoredSearchInput = false;
    let autofillGuardActive = !getHubSheetSearchQuery(hubId);
    let autofillGuardInterval = 0;

    const stopAutofillGuard = (): void => {
      autofillGuardActive = false;
      window.clearInterval(autofillGuardInterval);
    };
    const markUserAuthoredSearchInput = (): void => {
      userAuthoredSearchInput = true;
      stopAutofillGuard();
    };

    if (autofillGuardActive) {
      inputEl.value = "";
      autofillGuardInterval = window.setInterval(() => {
        if (!inputEl.isConnected) {
          stopAutofillGuard();
          return;
        }
        if (!userAuthoredSearchInput && !getHubSheetSearchQuery(hubId) && inputEl.value) {
          inputEl.value = "";
        }
      }, 250);
    }

    inputEl.addEventListener("beforeinput", markUserAuthoredSearchInput);
    inputEl.addEventListener("paste", markUserAuthoredSearchInput);
    inputEl.addEventListener("drop", markUserAuthoredSearchInput);
    inputEl.addEventListener("keydown", (event) => {
      if (event.key.length === 1 || event.key === "Backspace" || event.key === "Delete") {
        markUserAuthoredSearchInput();
      }
    });
    const flushHubSearch = (): void => {
      if (inputEl._hubSearchComposing) return;
      window.clearTimeout(inputEl._hubSearchTimer);
      inputEl._hubSearchTimer = window.setTimeout(() => {
        if (inputEl._hubSearchComposing) return;
        const nextQuery = inputEl.value;
        if (nextQuery === getHubSheetSearchQuery(hubId)) return;
        void guardHubSearchEditAction(hubId, () => {
          setHubSheetSearchQuery(hubId, nextQuery);
          markHubSheetSearchInputRefocus();
          mount();
        });
      }, 200);
    };
    inputEl.addEventListener("compositionstart", () => {
      markUserAuthoredSearchInput();
      inputEl._hubSearchComposing = true;
      window.clearTimeout(inputEl._hubSearchTimer);
    });
    inputEl.addEventListener("compositionend", () => {
      inputEl._hubSearchComposing = false;
      flushHubSearch();
    });
    inputEl.addEventListener("input", (ev) => {
      if (autofillGuardActive && !userAuthoredSearchInput && !getHubSheetSearchQuery(hubId)) {
        inputEl.value = "";
        return;
      }
      if (inputEl._hubSearchComposing || (ev as InputEvent).isComposing) return;
      flushHubSearch();
    });
    inputEl.addEventListener("keydown", (ev) => {
      if (ev.key !== "Escape") return;
      if (ev.isComposing || inputEl._hubSearchComposing) return;
      if (!getHubSheetSearchQuery(hubId) && !inputEl.value.trim()) return;
      ev.preventDefault();
      ev.stopPropagation();
      window.clearTimeout(inputEl._hubSearchTimer);
      void guardHubSearchEditAction(hubId, () => {
        clearHubSheetSearch(hubId);
        mount();
      });
    });
  }

  document.querySelector("[data-hub-search-results]")?.addEventListener("click", (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLElement>("[data-hub-search-hit]");
    if (!btn) return;
    e.preventDefault();
    const hubId = btn.getAttribute("data-hub-id") ?? "";
    const path = btn.getAttribute("data-hit-path") ?? "";
    const seq = btn.getAttribute("data-hit-seq") ?? "";
    if (!hubId || !path) return;
    void guardHubSearchEditAction(hubId, () => navigateFromHubSearchHit(hubId, path, seq));
  });

  app.firstElementChild?.addEventListener("click", (e) => {
    const tertiaryBack = (e.target as HTMLElement).closest("[data-tertiary-sheet-back]");
    if (tertiaryBack) {
      e.preventDefault();
      activeTertiarySheetTrail.pop();
      clearAllHubSheetSearch();
      mount();
      return;
    }
    const el = (e.target as HTMLElement).closest("[data-tertiary-sidebar-toggle]");
    if (!el || !(el instanceof HTMLButtonElement)) return;
    const groupId = el.getAttribute("data-tertiary-sidebar-toggle");
    if (!groupId) return;
    if (groupId === "team-roles" || groupId === "team-clock") {
      e.preventDefault();
      setTertiarySidebarGroupExpanded(groupId, el.getAttribute("aria-expanded") !== "true");
      mount();
      return;
    }
    if (el.closest("[data-hub-sheet-root]")) {
      e.preventDefault();
      activeTertiarySheetTrail.push(groupId);
      clearAllHubSheetSearch();
      mount();
      return;
    }
    const sheetNavTertiaryItem = NAV_MODULES.filter((mod) => mod.subNavPlacement === "sheet").reduce<
      ProductCenterSidebarSubItem | undefined
    >((acc, mod) => {
      if (acc) return acc;
      return getFilteredNavModuleSheetSubnav(mod).find((x) => x.id === groupId);
    }, undefined);
    const item =
      BRAND_PRODUCTS_SUBNAV.find((x) => x.id === groupId) ??
      STORE_MENU_SUBNAV.find((x) => x.id === groupId) ??
      MEMBERS_SHEET_SUBNAV.find((x) => x.id === groupId) ??
      GIFT_CARDS_SHEET_SUBNAV.find((x) => x.id === groupId) ??
      REPORTS_SHEET_SUBNAV.find((x) => x.id === groupId) ??
      PRINT_SHEET_SUBNAV.find((x) => x.id === groupId) ??
      FINANCE_SHEET_SUBNAV.find((x) => x.id === groupId) ??
      sheetNavTertiaryItem;
    if (!item?.sidebarChildren?.length) return;
    e.preventDefault();
    activeTertiarySheetTrail = [groupId];
    clearAllHubSheetSearch();
    mount();
  });

  bindSidebarUtilities(mount);

  bindSidebarUserCenter(() => {
    replaceHashPath(LOGIN_PATH);
    mount();
  });

  bindAiAssistantPanel();
  document.querySelectorAll<HTMLElement>("[data-restart-onboarding]").forEach((btn) => {
    btn.addEventListener("click", () => {
      restartPlatformPresetOnboardingFromStart();
      replaceHashPath(ONBOARDING_PATH);
      mount();
    });
  });
  bindPermissionsRbac();
  bindPlatformPreset(mount, MERCHANT_PLATFORM_PRESET_SCOPE);
  mountDemoSwitchFab();
  bindViewSwitchControl(mount);
  bindVersionSwitchControl(mount);
  bindImpersonationBanner(mount);
  bindChainBrandMgmtControls(mount);
  bindBrandStoreListControls(mount);
  applyBrandOperationAccess(location.hash.replace(/^#/, "").split("?")[0] || "/nav-home");
  bindGroupStoreListControls(mount);
  bindStaffAccountsPage();
  bindLoginLogsPage(mount);
  bindDeploymentUi(mount);
  bindDeploymentAutoTrigger();
  bindPageSaveBar(mount);
  syncPageSaveGuardPath(mountPathForSheet);
  bindHeaderScopeFilters();
  bindPageStorePicker(mount);
  bindEmployeeRosterScopeRefresh();
  if (!isMerchantDemoAccount()) ensurePresetEmployeesForScopeStores(getScopedFilterOptions().stores);
  syncScopeFilterMetaForEmbeddedPages();
  bindEffectiveScopeChangeListener(mount);
  bindSidebarScopeSwitchers();
  bindSidebarNavSortControls();
  bindSidebarNavDragReorder();
  ensureInventorySheetEscapeListener();
  restoreModuleSettingsScroll(mountPathForSheet);
  restoreModuleSettingsSubnavScroll(mountPathForSheet);
  bindFloorPlanEditor(mount);
  bindFohCategorySettingsUi(mount);
  bindFohClassificationSettingsUi(mount);
  bindFohEmenuProIframeBridge();
  bindTipOutScopeStoreBridge();
  bindIframeSaveDeployBridge();
  bindFohMenuOrderLimitsUi();
  bindFohOrderAudit();
  bindFohBuffetRulesUi();
  bindDeviceManagementPaymentHardware();
  bindDeviceManagementFiscalHardware();
  bindDeviceManagementCallerIdHardware();
  bindDeviceManagementCashDrawerHardware();
  bindDeviceManagementPrinterHardware();
  bindDeviceManagementEmenuHardware();
  bindDeviceManagementKioskHardware();
  bindDeviceManagementCdsHardware();
  bindHardwareGlobalDefaultDevicePickers();
  bindModuleSettingsCategoryNav();
  bindFohSettingsViewMode();
  if (isFohSettingsByLinePath(mountPathForSheet)) {
    requestAnimationFrame(() => applyFohByLineUiSuppressions());
  }
  bindModuleSettingsSubnavScrollMemory();
  bindModuleSettingsToggles();
  bindModuleSettingSceneDescHelp();
  syncDailyCloseCashOptionRowsFromMaster();
  bindDailyCloseSettlementUi();
  syncExternalIntegrationsUrlFields(readModuleSettingToggleOn(CLOUD_EMPLOYEE_SYNC_SEQ));
  bindModuleSettingsNestedFields();
  bindModuleSettingsDishRules();
  bindModuleSettingMenuGroupPickers();
  bindGuestMenuGroupByLineUi();
  bindPosOrderToolbarGroups();
  bindGuestFacingLocaleControls();
  bindKitchenTicketMarginControls();
  bindKdsTerminalSettingsControls();
  bindStoreBusinessHoursControls();
  bindStoreBrandManagementControls();
  bindStoreRestaurantLogoControls();
  bindStoreInformationSections();
  if (isStoreInformationPage(readAppHashPath())) {
    const anchor = location.hash.slice(1).split("#")[1];
    if (anchor) {
      requestAnimationFrame(() => {
        try { document.getElementById(decodeURIComponent(anchor))?.scrollIntoView({ block: "start" }); }
        catch { /* Invalid legacy encoding must not prevent opening the page. */ }
      });
    }
  }
  bindIngenicoBluIntegrationUi();
  bindAdvancedServiceSwitchUi();
  bindDeliveryRegionEditor();
  bindOrderTypeByLineEditor();
  bindModuleSettingsFormControls();
  const settingsCatalogForRbac = getModuleSettingsCatalog(mountPathForSheet);
  if (settingsCatalogForRbac) {
    const basePath = getModuleSettingsBasePath(mountPathForSheet);
    const rbacPath = orderPresetSeq(mountPathForSheet) ? "/orders/settings"
      : isStoreInformationPage(mountPathForSheet) ? "/stores/settings"
      : basePath === "/promotions/lottery" ? basePath : mountPathForSheet;
    applyModuleSettingsRbacAccess(rbacPath, document);
  }
  bindPromoLotteryCustomAnimUpload();
  bindBatchPostPrintChoices();
  bindOrderSameDishDisplayRadios();
  bindCourseSequenceModeUi();
  bindDishSequenceIdDisplayUi();
  bindPosOrderCartPosLinesUi();
  bindPosFindOrderListUi();
  bindPosMenuScopeLinesUi();
  bindPosMenuUiLayoutLinesUi();
  bindPosComboOrderingUi();
  bindDiscountSurchargePresetEditors();
  bindOrderDiscountReasonEditors();
  bindPaymentMethodsEditor();
  bindMemberSmsVerificationUi();
  bindOrderReceiptTriggerUi();
  bindPrintDishCodeByTicketUi();
  bindTakeoutEnhancedDisplayUi();
  bindTableSelectionPageUi();
  bindSingleTableNoMultiOrderUi();
  bindAutoClearTableUi();
  bindStoreClosingAlertUi();
  bindClearTableButtonUi();
  bindClearTableClientNotificationUi();
  bindAllowChangeServerUi();
  bindHomePasswordAuthUi();
  bindGuestChangePartySizeUi();
  bindChildExcludedFromOrderLimitUi();
  bindTablesideServiceCallUi();
  bindSendKitchenWholeOrderUi();
  bindSendKitchenAfterCheckoutUi();
  bindAutoKitchenSendPaymentUi();
  bindGuestEmenuAuthPageUi();
  bindGuestCategoryModeUi();
  bindDurationBillingRulesUi();
  bindHotpotBaseRequiredUi();
  bindHotpotBaseStillShowUi();
  bindGuestDishDetailDisplayUi();
  bindGuestDiningDurationUi();
  bindGuestOrderPlaceIntervalUi();
  bindGuestOrderIntervalAllowCartUi();
  bindGuestMenuOrderIntervalUi();
  bindGuestMenuIntervalAllowCartUi();
  bindHotpotBaseOrderModeUi();
  bindHotpotHalfSurchargeUi();
  bindPointsDishAuthOrderUi();
  bindRuleHitPasswordAuthUi();
  bindGuestKioskFlowPageUi();
  bindEmenuServerReadonlyDishUi();
  bindViewonlyDishRulesUi();
  bindGuestMenuCartUi();
  bindMenusifuBrandLogoUi();
  bindGuestMenuClassificationModeUi();
  bindGuestEmenuProModeUi();
  bindGuestMenuClassNameDisplayUi();
  bindGuestMenuImageModeUi();
  bindOrderRemarkLinesUi();
  bindReceiptSignatureLineUi();
  bindProductRemarkUi();
  bindComboSubitemRemarkLinesUi();
  bindPosKitchenSendTriggerUi();
  bindKitchenLineEditUi();
  bindPosCheckoutEntryLinesUi();
  bindDelayedKitchenSendUi();
  bindPostOrderKitchenSendModeUi();
  bindKitchenSendPasswordAuthUi();
  bindPosSessionSecurityUi();
  bindMaxGuestsPerOrderUi();
  bindOrderTimeoutReminderUi();
  bindCustomDividerNameUi();
  bindEmenuCustomMessageUi();
  bindOrderDisplaySeatUi();
  bindTimedMenuDisplayUi();
  bindLineMergeMatrixUi();
  bindPosButtonVisibilityUi();
  bindPartySizeSelectionPageUi();
  bindPreOrderTableChangeUi();
  bindNotificationVoiceAlertUi();
  bindWaitlistTicketPrintUi();
  bindStaffOrderAlertUi();
  bindPaymentReceiptFlowUi();
  bindPrintPrinterPickUi();
  bindWaitlistModeUi();
  bindCashDrawerReconciliationUi();
  bindFinanceRegisterAuditUi(mount);
  bindOrderListUi(mount);
  bindDemoCommerceStoreFilter(mount);
  bindNotificationsHubUi(mount);
  bindTeamShiftSchedulingUi(mount);
  bindTeamBreaksOvertimeUi(mount);
  bindSettingsCategoryLayouts();
  bindTeamClockInUi(mount);
  bindTeamReportsCloudNoticeUi(mount);
  bindTeamTrainingPerformanceUi(mount);
  refreshCashDrawerVarianceAlertThresholdLabels();
  bindGuestNamePageUi();
  bindGuestPhoneDisplayPageUi();
  bindGuestPhoneRequiredUi();
  bindWaitTimeDisplayUi();
  bindWaitTimeDisplayStyleUi();
  bindTableDeliveryMealCardUi();
  bindMemberRegistrationFieldsUi();
  bindMemberPointsRewardsUi();
  bindGuestMenuLineToggleUi();
  bindGuestMenuStructureUi();
  bindGuestMenuDishNameFontUi();
  bindMemberPreOrderLoginPolicyEditor();
  bindDefaultMainScreenEditor();
  bindTipPercentPresetEditors();
  bindReceiptTipSuggestionEditors();
  bindCheckoutTipCollectionModeEditors();
  bindCardFeesEditors(document, remountModuleSettingsPreservingScroll);
  bindTipCardOrderEditors();
  bindCdsCheckoutEditors();
  bindOrderNumberingSelects();
  bindOrderNumberingClassificationControls();
  if (skipNextModuleSettingsCategoryScroll) {
    skipNextModuleSettingsCategoryScroll = false;
    // restoreModuleSettingsScroll 已在上方执行；此处仅跳过滚到分组，避免视口跳动
  } else {
    scrollToModuleSettingsCategoryFromPath(mountPathForSheet);
  }
  bindModuleSettingsScrollSpy();
}

// Run only once per document open; in-app view switching and explicit routes remain untouched.
if (["", "#", "#/", "#/home", "#/home/"].includes(location.hash) && applyDefaultDemoBrandView()) {
  replaceHashPath(APP_NAV_HOME_PATH);
}

installMenuSearchPathVisibility(isPaidMenuVisible);
bindPageSaveGuard();
bindProviderSessionRevalidation(mount);
bindBrandRuntimeGuards();
const adminAppRoot = document.getElementById("app");
if (adminAppRoot) bindAdminTabMotion(adminAppRoot);
window.addEventListener("hashchange", () => {
  destroyTeamTipsPage();
  mount();
});

if (typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches) {
  document.documentElement.classList.add("dark");
}

void ensurePublishedSubscriptionMenuTree().finally(mount);
