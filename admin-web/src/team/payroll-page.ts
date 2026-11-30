import storeFilterCss from "../ui/page-store-filter.css?raw";
import payrollCss from "./payroll/payroll-page.css?raw";
import { mountPayrollScheduleController } from './payroll/payroll-schedule-controller';
import payrollPolishCss from "./payroll/payroll-polish.css?raw";
import { createPayrollPageContext, type PayrollPageContext } from "./payroll/payroll-context";
import { mountLegacyPayrollRuntime, type PayrollRuntimeHandle } from "./payroll/payroll-legacy-runtime";
import { renderPayrollPageTemplate } from "./payroll/payroll-template";
import { mountPayrollBatchExportController, type PayrollBatchExportControllerHandle } from "./payroll/payroll-batch-export-controller";
import { createPayrollDeclarationSettingsController, type PayrollDeclarationSettingsHandle } from "./payroll/payroll-declaration-settings";
import { createPayrollDeclarationRepository } from "./payroll/payroll-declaration-api";
import { payrollViewFromPath } from './payroll/payroll-navigation';

export interface PayrollPageHandle {
  setPath(path: string): void;
  destroy(): void;
}

const mountedPages = new WeakMap<HTMLElement, PayrollPageHandle>();

function isScrollContainer(element: HTMLElement): boolean {
  return ["auto", "scroll"].includes(window.getComputedStyle(element).overflowY)
    && element.scrollHeight > element.clientHeight;
}

function canScroll(element: HTMLElement, deltaY: number): boolean {
  if (!isScrollContainer(element)) return false;
  if (deltaY < 0) return element.scrollTop > 0;
  return element.scrollTop + element.clientHeight < element.scrollHeight;
}

export function mountPayrollPage(
  container: HTMLElement,
  context: PayrollPageContext = createPayrollPageContext(),
): PayrollPageHandle {
  mountedPages.get(container)?.destroy();

  const shadowRoot = container.shadowRoot ?? container.attachShadow({ mode: "open" });
  shadowRoot.innerHTML = `<style>${payrollCss}</style><style>${payrollPolishCss}</style><style>${storeFilterCss.replaceAll(":root", ":host")}</style>${renderPayrollPageTemplate()}`;
  const pageRoot = shadowRoot.querySelector<HTMLElement>("[data-team-payroll-page]");
  if (!pageRoot) throw new Error("Native Payroll page root was not rendered.");

  const handleWheel = (event: WheelEvent): void => {
    const scrollOwner = container.closest<HTMLElement>("[data-team-payroll-scroll]");
    if (!scrollOwner || event.deltaY === 0) return;
    const eventPath = event.composedPath();
    if (eventPath.some(node => node instanceof HTMLElement && node.hasAttribute("data-payroll-declaration-settings"))) return;
    const isFilterInteraction = eventPath.some(
      (node) => node instanceof HTMLElement && node.classList.contains("payroll-filter-popover"),
    );
    if (isFilterInteraction) {
      // Leave native scrolling to the list; never forward it to the workspace.
      event.stopPropagation();
      return;
    }
    const isModalInteraction = eventPath.some(
      (node) => node instanceof HTMLElement && ((node.classList.contains("modal-overlay") && node.classList.contains("show")) || (node.tagName === 'DIALOG' && node.hasAttribute('open'))),
    );
    const localScroller = eventPath.find(
      (node): node is HTMLElement => node instanceof HTMLElement && isScrollContainer(node),
    );
    if (localScroller && localScroller !== scrollOwner) {
      if (!canScroll(localScroller, event.deltaY)) event.preventDefault();
      return;
    }
    if (isModalInteraction) {
      event.preventDefault();
      return;
    }
    const before = scrollOwner.scrollTop;
    scrollOwner.scrollTop += event.deltaY;
    if (scrollOwner.scrollTop !== before) event.preventDefault();
  };
  container.addEventListener("wheel", handleWheel, { passive: false });

  const declarationScope = context.getScope();
  const declarationRepository = createPayrollDeclarationRepository({
    organizationId: declarationScope.brandId || "demo-organization",
    storeId: declarationScope.storeId || undefined,
    actorId: "payroll-admin",
    permission: "publish",
  });
  let runtime: PayrollRuntimeHandle | null = mountLegacyPayrollRuntime(shadowRoot, pageRoot, context, declarationRepository);
  let batchExport: PayrollBatchExportControllerHandle | null = mountPayrollBatchExportController(
    shadowRoot,
    pageRoot,
    runtime.getBatchBridge(),
    context,
  );
  const returnToReport = () => { location.hash = '/team/payroll-report'; };
  let declarationSettings: PayrollDeclarationSettingsHandle | null = createPayrollDeclarationSettingsController({ shadowRoot, pageRoot, context, runtime, routeMode: true, onBack: returnToReport });
  const handle: PayrollPageHandle = {
    setPath(path) {
      const view = payrollViewFromPath(path);
      pageRoot.dataset.payrollView = view;
      if (view === 'schedule') schedule.open(); else schedule.close();
      if (view === 'declarations') void declarationSettings?.open(); else declarationSettings?.close();
    },
    destroy() {
      schedule.destroy();
      declarationSettings?.destroy();
      declarationSettings = null;
      batchExport?.destroy();
      batchExport = null;
      runtime?.destroy();
      runtime = null;
      container.removeEventListener("wheel", handleWheel);
      shadowRoot.innerHTML = "";
      mountedPages.delete(container);
    },
  };
  const schedule = mountPayrollScheduleController(shadowRoot, runtime.getBatchBridge(), context, { pageRoot, onBack: returnToReport });
  mountedPages.set(container, handle);
  handle.setPath(location.hash);
  return handle;
}
