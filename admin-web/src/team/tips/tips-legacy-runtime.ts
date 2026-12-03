import conditionMenuEditor from "./programs/condition-menu-editor.js.txt?raw";
import contributorMethods from "./programs/contributor-methods-editor.js.txt?raw";
import { tipoutDashboardAssets } from "./tips-dashboard-assets";
import { bindTipsPlanningHints } from "./tips-planning-hints";
import { readTipOutSchedule } from "./tips-schedule-source";
import { getEnterpriseMerchantSnapshot } from "../../config/enterprise-merchant-store";
import { isMidFormat } from "../../config/enterprise-merchant-bid";
import { TIPOUT_TEST_CATALOG, readTestPresetStores, testPresetStoreName } from './tips-test-preset-scope';
import testPresets from './legacy/tipout-test-presets.js.txt?raw';
import testPresetUi from './legacy/tipout-test-preset-ui.js.txt?raw';
import common from "./legacy/common.js.txt?raw";
import funding from "./legacy/tipout-funding.js.txt?raw";
import scope from "./legacy/global-scope-filter.js.txt?raw";
import ruleData from "./legacy/ruleData.js.txt?raw";
import personalSales from "./legacy/personalSalesDeduct.js.txt?raw";
import allocation from "./legacy/tipAllocation.js.txt?raw";
import attendance from "./legacy/attendanceMock.js.txt?raw";
import scenarioData from "./legacy/tipout-scenario-data.js.txt?raw";
import timeWindow from "./legacy/tipout-time-window.js.txt?raw";
import employeeWeights from "./legacy/tipout-employee-weights.js.txt?raw";
import scenarioSource from "./legacy/tipout-scenario-source.js.txt?raw";
import scenarioList from "./legacy/tipout-scenario-list.js.txt?raw";
import demoRules from "./legacy/tipout-demo-rules.js.txt?raw";
import manualHours from "./legacy/tipout-manual-hours-store.js.txt?raw";
import rosterDirectory from "./legacy/tipout-roster-directory.js.txt?raw";
import summary from "./legacy/tipout-summary-ui.js.txt?raw";
import summaryDateSort from "./legacy/tipout-summary-date-sort.js.txt?raw";
import businessStatus from "./legacy/tipout-business-status.js.txt?raw";
import datePoolView from "./legacy/tipout-date-pool-view.js.txt?raw";
import dateState from "./legacy/tipout-date-state-store.js.txt?raw";
import payoutRecordUi from "./legacy/tipout-payout-record-ui.js.txt?raw";
import allocationResults from "./legacy/tipout-allocation-results-store.js.txt?raw";
import payrollBridge from "./legacy/tipout-payroll-bridge.js.txt?raw";
import detailRuleFilter from "./legacy/tipout-detail-rule-filter.js.txt?raw";
import detailSnapshot from "./legacy/tipout-detail-snapshot.js.txt?raw";
import detailManualAllocation from "./legacy/tipout-detail-manual-allocation.js.txt?raw";
import attendanceLabel from "./legacy/tipout-attendance-label.js.txt?raw";
import orderTipStatus from "./legacy/orderTipStatus.js.txt?raw";
import paymentMethods from "./legacy/paymentMethodApportion.js.txt?raw";
import exportCode from "./legacy/export.js.txt?raw";
import distribution from "./programs/distribution.js.txt?raw";
import autoAllocation from "./legacy/tipout-auto-allocation.js.txt?raw";
import dashboardModel from "./legacy/tipout-dashboard-model.js.txt?raw";
import summaryAutoAllocation from "./programs/summary-auto-allocation.js.txt?raw";
import storeSummaryAutoAllocation from "./programs/store-summary-auto-allocation.js.txt?raw";
import details from "./programs/details.js.txt?raw";
import rules from "./programs/rules.js.txt?raw";
import editor from "./programs/rule-editor.js.txt?raw";
import contributorSharesEditor from "./programs/contributor-shares-editor.js.txt?raw";
import employeeReconciliation from "./programs/employee-reconciliation.js.txt?raw";
import type { TipsPageContext } from "./tips-context";
import { parseTipsRoute, rewriteLegacyTipsUrl, type TipsRoute } from "./tips-navigation";
import { renderTipsTemplate, type TipsView } from "./tips-templates";

export interface TipsRuntimeHandle { destroy(): void; prepareQuickSnapshot(systemReallocation?: boolean): unknown }
type Bag = Record<PropertyKey, unknown>;

const programs: Record<TipsView, string> = { distribution, details, rules, "rule-editor": editor, "employee-reconciliation": employeeReconciliation };
const dependencies: Record<TipsView, string[]> = {
  distribution: [common, summary, summaryDateSort, businessStatus, ruleData, personalSales, datePoolView, dateState, allocationResults, allocation, attendance, manualHours, rosterDirectory, payrollBridge, demoRules],
  details: [common, businessStatus, ruleData, personalSales, datePoolView, dateState, allocationResults, allocation, attendance, manualHours, rosterDirectory, payrollBridge, detailRuleFilter, detailSnapshot, detailManualAllocation, attendanceLabel],
  rules: [common, ruleData, dateState, allocationResults, manualHours, rosterDirectory, payrollBridge, demoRules],
  "rule-editor": [common, ruleData, rosterDirectory, orderTipStatus, paymentMethods, personalSales, allocation],
  "employee-reconciliation": [common, attendance, summary, summaryDateSort, rosterDirectory],
};

function runtimeSource(view: TipsView): string {
  return [scope, ...dependencies[view], testPresets, testPresetUi, scenarioData, scenarioSource, employeeWeights, timeWindow, scenarioList, payoutRecordUi, funding,
    "window.TipOutSchedule={read:__scopeAdapter.readTipOutSchedule};",
    "window.TipOutGlobalScopeFilter=Object.assign(window.TipOutGlobalScopeFilter||{},__scopeAdapter);",
    "var TipOutGlobalScopeFilter=window.TipOutGlobalScopeFilter,ruleData=window.ruleData;",
    "var TipOutSummaryUi=window.TipOutSummaryUi,TipOutPaymentMethodApportion=window.TipOutPaymentMethodApportion;",
    "var TipOutSummaryDateSort=window.TipOutSummaryDateSort;",
    "var TipOutBusinessStatus=window.TipOutBusinessStatus;",
    "var TipOutDatePoolView=window.TipOutDatePoolView;",
    "var TipOutTimeWindow=window.TipOutTimeWindow,TipOutScenarioSource=window.TipOutScenarioSource;",
    "var TipOutDateState=window.TipOutDateState;",
    "var TipOutAllocationResults=window.TipOutAllocationResults;",
    "var TipOutAttendance=window.TipOutAttendance,TipAllocation=window.TipAllocation;",
    "var TipOutManualHours=window.TipOutManualHours;",
    "var TipOutRosterDirectory=window.TipOutRosterDirectory;",
    "var TipOutPersonalSalesDeduct=window.TipOutPersonalSalesDeduct,TipOutOrderTipStatus=window.TipOutOrderTipStatus;",
    "var TipOutPayrollBridge=window.TipOutPayrollBridge;",
    "var TipOutDetailRuleFilter=window.TipOutDetailRuleFilter;",
    view === "rule-editor" ? conditionMenuEditor : "", programs[view], view === "distribution" ? autoAllocation + "\n" + dashboardModel + "\n" + summaryAutoAllocation + "\n" + storeSummaryAutoAllocation : "", view === "rule-editor" ? contributorSharesEditor + "\n" + contributorMethods : "", (view === "distribution" || view === "employee-reconciliation") ? exportCode : "",
    "return {prepareQuickSnapshot:function(system){return system?prepareSystemAllocationSnapshot():prepareQuickAllocationSnapshot()},runHandler:function(code,event,element){return(function(){return eval(code)}).call(element)}};",
    "//# sourceURL=team-tips-native-runtime.js"].join("\n\n");
}

// Factories have no page state: every invocation receives fresh scoped objects.
const runtimeFactories = new Map<TipsView, Function>();
function runtimeFactory(view: TipsView): Function {
  let factory = runtimeFactories.get(view);
  if (!factory) {
    factory = new Function("window","document","location","global","globalThis","self","__scopeAdapter",runtimeSource(view));
    runtimeFactories.set(view, factory);
  }
  return factory;
}

function scopeAdapter(context: TipsPageContext, cleanups: Set<() => void>, route: TipsRoute) {
  return {
    readTipOutSchedule,
    readGlobalScopeFilter: () => context.getScope(), readScopeMeta: () => context.getScope(),
    usesInPageStorePicker: () => true,
    readDashboardStoreMetadata: (storeIds: string[]) => {
      const storesById = new Map(getEnterpriseMerchantSnapshot().stores.map(store => [store.storeId, store]));
      return new Map(storeIds.map(id => {
        const store = storesById.get(id);
        return [id, {
          mid: isMidFormat(id) ? id : "",
          address: store?.address?.trim() ?? "",
          postalCode: store?.postalCode?.trim() ?? "",
        }];
      }));
    },
    listScopedStoreOptions: () => readTestPresetStores(route.query) ?? context.getScope().stores.filter(s=>!TIPOUT_TEST_CATALOG.some(c=>testPresetStoreName(c.id)===(s.labelZh||s.labelEn||s.id))).map((s) => ({ value: s.id, labelZh: s.labelZh, labelEn: s.labelEn })),
    writeGlobalStoreFilter: (id: unknown) => context.setStoreScope(String(id ?? "")),
    bindGlobalScopeFilterListener: (fn: (scope: unknown) => void) => { const off = context.subscribeScopeChange(fn); cleanups.add(off); return context.getScope(); },
  };
}

export function mountLegacyTipsRuntime(shadow: ShadowRoot, root: HTMLElement, route: TipsRoute, context: TipsPageContext, quickPreparation = false): TipsRuntimeHandle {
  const controller = new AbortController();
  const cleanups = new Set<() => void>(), timers = new Set<number>(), intervals = new Set<number>(), animationFrames = new Set<number>();
  const observers = new Set<MutationObserver>();
  const realWindow = window, realDocument = document;
  const mountedUrl = realWindow.location.href, mountedHistoryState = realWindow.history.state;
  const on = (target: EventTarget, type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) =>
    target.addEventListener(type, listener, { ...(typeof options === "boolean" ? { capture: options } : options), signal: controller.signal });
  if (!quickPreparation) cleanups.add(bindTipsPlanningHints(shadow, root));
  const docTarget: Bag = {
    body: root, head: realDocument.head, documentElement: root, readyState: "complete", defaultView: realWindow,
    createElement: realDocument.createElement.bind(realDocument), createTextNode: realDocument.createTextNode.bind(realDocument),
    getElementById: (id: string) => shadow.getElementById(id), querySelector: shadow.querySelector.bind(shadow), querySelectorAll: shadow.querySelectorAll.bind(shadow),
    addEventListener: (t: string, l: EventListenerOrEventListenerObject, o?: boolean | AddEventListenerOptions) => on(root, t, l, o),
    removeEventListener: root.removeEventListener.bind(root),
  };
  const scopedDocument = new Proxy(docTarget, { get(t, p) { if (p === "activeElement") return shadow.activeElement; if (p in t) return t[p]; const v = Reflect.get(realDocument, p, realDocument); return typeof v === "function" ? v.bind(realDocument) : v; }, set(t,p,v){t[p]=v;return true;} });
  const locationFacade = new Proxy({} as Location, { get(_t,p){ if(p === "search") return route.view === "distribution" ? parseTipsRoute(realWindow.location.hash).query : route.query; if(p === "href") return `${realWindow.location.origin}/#${route.href}`; if(p === "replace") return (value: string) => { const mapped=rewriteLegacyTipsUrl(String(value)); context.replace(mapped ?? String(value)); }; const v=Reflect.get(realWindow.location,p,realWindow.location); return typeof v === "function" ? v.bind(realWindow.location) : v; }, set(_t,p,v){ if(p === "href"){ const mapped=rewriteLegacyTipsUrl(String(v)); context.navigate(mapped ?? String(v)); return true; } return Reflect.set(realWindow.location,p,v); } });
  const winTarget: Bag = {
    registerTipOutCleanup: (fn: () => void) => cleanups.add(fn),
    BroadcastChannel: realWindow.BroadcastChannel ? class extends BroadcastChannel {
      constructor(name: string) { super(name); cleanups.add(() => this.close()); }
    } : undefined,
    tipoutQuickPreparation: quickPreparation,
    tipoutIsPageActive: () => !controller.signal.aborted && (quickPreparation || root.isConnected && parseTipsRoute(realWindow.location.hash).href.split('?')[0] === route.href.split('?')[0]),
    tipoutTestPresetCatalog: TIPOUT_TEST_CATALOG,
    tipoutTestPresetView: readTestPresetStores(route.query)!==null,
    tipoutDashboardAssets,
    tipoutDashboardAssetBase: `${import.meta.env.BASE_URL}tipout/dashboard/`,
    prepareTipoutQuickSnapshot: (store: string, dateKey: string, systemReallocation = false) => {
      const host = realDocument.createElement('div');
      const isolatedShadow = host.attachShadow({ mode: 'open' });
      const isolatedRoot = realDocument.createElement('div');
      isolatedRoot.innerHTML = renderTipsTemplate('details');
      isolatedShadow.append(isolatedRoot);
      const query = `?store=${encodeURIComponent(store)}&date=${encodeURIComponent(dateKey)}`;
      const isolatedContext: TipsPageContext = { ...context, setStoreScope: () => {}, subscribeScopeChange: () => () => {}, navigate: () => {}, replace: () => {}, getScrollOwner: () => null };
      const runtime = mountLegacyTipsRuntime(isolatedShadow, isolatedRoot, { view: 'details', query, href: `/team/tips/details${query}` }, isolatedContext, true);
      try { return runtime.prepareQuickSnapshot(systemReallocation); } finally { runtime.destroy(); }
    },
    document: scopedDocument, location: locationFacade, parent: null, top: null, self: null,
    addEventListener: (t:string,l:EventListenerOrEventListenerObject,o?:boolean|AddEventListenerOptions)=>on(realWindow,t,l,o), removeEventListener: realWindow.removeEventListener.bind(realWindow),
    setTimeout:(h:TimerHandler,n?:number,...a:unknown[])=>{const id=realWindow.setTimeout(()=>{timers.delete(id);typeof h === "function" ? h(...a) : realWindow.eval(h)},n);timers.add(id);return id;},
    clearTimeout:(id:number)=>{timers.delete(id);realWindow.clearTimeout(id)}, setInterval:(h:TimerHandler,n?:number,...a:unknown[])=>{const id=realWindow.setInterval(h,n,...a);intervals.add(id);return id;}, clearInterval:(id:number)=>{intervals.delete(id);realWindow.clearInterval(id)},
    requestAnimationFrame:(fn:FrameRequestCallback)=>{const id=realWindow.requestAnimationFrame((time)=>{animationFrames.delete(id);fn(time)});animationFrames.add(id);return id;},
    cancelAnimationFrame:(id:number)=>{animationFrames.delete(id);realWindow.cancelAnimationFrame(id)},
    scrollTo:(_x:number,y:number)=>{const el=context.getScrollOwner();if(el)el.scrollTop=y}, scrollBy:(_x:number,y:number)=>{const el=context.getScrollOwner();if(el)el.scrollTop+=y},
  };
  const scopedWindow = new Proxy(winTarget, { get(t,p){ if(p in t)return t[p]; const v=Reflect.get(realWindow,p,realWindow); return typeof v === "function" ? v.bind(realWindow) : v; }, set(t,p,v){t[p]=v;return true;} });
  if (route.view === 'details' && !quickPreparation) {
    on(realWindow, 'hashchange', (event: Event) => {
      if (realWindow.location.href === mountedUrl) return;
      const allow = winTarget.tipoutAllowLeave;
      const targetUrl = realWindow.location.href, targetHistoryState = realWindow.history.state;
      if (typeof allow === 'function' && !allow(() => {
        realWindow.history.replaceState(targetHistoryState, '', targetUrl);
        realWindow.dispatchEvent(new HashChangeEvent('hashchange', { oldURL: mountedUrl, newURL: targetUrl }));
      })) {
        event.stopImmediatePropagation();
        realWindow.history.replaceState(mountedHistoryState, '', mountedUrl);
      }
    }, { capture: true });
  }
  winTarget.parent=scopedWindow; winTarget.top=scopedWindow; winTarget.self=scopedWindow;
  const normalizeHandlers = (node: ParentNode) => node.querySelectorAll<HTMLElement>("*").forEach((el) => Array.from(el.attributes).forEach((a) => { if(/^on/i.test(a.name)){el.setAttribute(`data-native-${a.name.toLowerCase()}`,a.value);el.removeAttribute(a.name);} }));
  normalizeHandlers(root);
  const observer = new MutationObserver((items)=>items.forEach((item)=>item.addedNodes.forEach((node)=>{if(node instanceof HTMLElement){normalizeHandlers(node);Array.from(node.attributes).forEach((a)=>{if(/^on/i.test(a.name)){node.setAttribute(`data-native-${a.name.toLowerCase()}`,a.value);node.removeAttribute(a.name);}})}})));
  observer.observe(root,{childList:true,subtree:true});
  observers.add(observer);
  let api: { prepareQuickSnapshot(systemReallocation?: boolean): unknown; runHandler(code:string,event:Event,element:HTMLElement): unknown };
  try {
    api = runtimeFactory(route.view)(scopedWindow,scopedDocument,locationFacade,scopedWindow,scopedWindow,scopedWindow,scopeAdapter(context,cleanups,route));
    root.dispatchEvent(new Event("DOMContentLoaded"));
  } catch (cause) { observer.disconnect(); controller.abort(); throw new Error("Native tips runtime failed to initialize",{cause}); }
  ["click","change","input","submit","mouseover","mouseout","keydown"].forEach((type)=>on(root,type,(event:Event)=>{const el=(event.target as Element | null)?.closest<HTMLElement>(`[data-native-on${type}]`);if(!el||!root.contains(el))return;if(type === "click" && el.closest("a"))event.preventDefault();api.runHandler(el.getAttribute(`data-native-on${type}`)??"",event,el);},true));
  on(root,"click",(event:Event)=>{
    const anchor=(event.target as Element|null)?.closest<HTMLAnchorElement>("a[href]");
    if(!anchor||!root.contains(anchor)||anchor.hasAttribute("data-native-onclick"))return;
    const mapped=rewriteLegacyTipsUrl(anchor.getAttribute("href")??"");
    if(!mapped)return;
    event.preventDefault();
    event.stopPropagation();
    context.navigate(mapped);
  },true);
  return { prepareQuickSnapshot: (systemReallocation?: boolean) => api.prepareQuickSnapshot(systemReallocation), destroy(){observers.forEach((item)=>item.disconnect());observers.clear();controller.abort();cleanups.forEach((f)=>f());cleanups.clear();timers.forEach(clearTimeout);timers.clear();intervals.forEach(clearInterval);intervals.clear();animationFrames.forEach(cancelAnimationFrame);animationFrames.clear();root.querySelectorAll(".show").forEach((el)=>el.classList.remove("show"));} };
}
