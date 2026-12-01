import { buildBusinessDateWindow, toLocalBusinessDate } from "./demo-scenario-date";
import { generateDemoScenario } from "./demo-scenario-generator";
import { clearRegisteredBusinessDemoData, readRuntimeOverrides, readStoredScenario, writeRuntimeOverrides, writeStoredScenario, type DemoRuntimeOverride } from "./demo-scenario-storage";
import type { EnterpriseMerchantSnapshot } from "../config/enterprise-merchant-types";
import type { DemoScenario, LocalBusinessDate } from "./demo-scenario-types";
import { validateDemoScenario } from "./demo-scenario-validation";

export interface DemoScenarioRepositoryDeps {
  storage: Storage;
  getSnapshot(): EnterpriseMerchantSnapshot;
  now(): Date;
  scenarioId: string;
  scenarioVersion: number;
  cacheInMemory?: boolean;
}

function organizationKey(snapshot: EnterpriseMerchantSnapshot): string {
  return JSON.stringify([
    snapshot.merchants.map(({ merchantId, groupId, name, timezone }) => [merchantId, groupId, name, timezone]),
    snapshot.stores.map(({ storeId, merchantId, linkedMerchantId, name, status }) => [storeId, merchantId, linkedMerchantId, name, status]),
  ]);
}

export function createDemoScenarioRepository(deps: DemoScenarioRepositoryDeps) {
  let rebuiltAfterFailure = false;
  let cached: DemoScenario | null = null;
  let cachedOrganization = "";
  const anchorDate = (): LocalBusinessDate => toLocalBusinessDate(deps.now());
  const rebuild = (preserveOverrides: boolean, snapshot = deps.getSnapshot()): DemoScenario => {
    const existingOverrides = preserveOverrides ? readRuntimeOverrides(deps.storage) : [];
    const scenario = generateDemoScenario({ snapshot, scenarioId: deps.scenarioId, scenarioVersion: deps.scenarioVersion, anchorDate: anchorDate() });
    const window = new Set(buildBusinessDateWindow(scenario.metadata.anchorDate, 30));
    if (deps.cacheInMemory) {
      cached = scenario;
      cachedOrganization = organizationKey(snapshot);
    } else {
      writeStoredScenario(deps.storage, scenario);
    }
    if (existingOverrides.length || !deps.cacheInMemory) {
      writeRuntimeOverrides(deps.storage, existingOverrides.filter((item) => !item.businessDate || window.has(item.businessDate)));
    }
    return scenario;
  };
  return {
    ensureDemoScenario(): DemoScenario {
      if (deps.cacheInMemory) {
        const snapshot = deps.getSnapshot();
        if (cached?.metadata.anchorDate === anchorDate() && cachedOrganization === organizationKey(snapshot)) return cached;
        return rebuild(true, snapshot);
      }
      const stored = readStoredScenario(deps.storage);
      if (!stored || stored.metadata.scenarioVersion !== deps.scenarioVersion || stored.metadata.scenarioId !== deps.scenarioId) {
        clearRegisteredBusinessDemoData(deps.storage);
        return rebuild(false);
      }
      if (stored.metadata.anchorDate !== anchorDate()) return rebuild(true);
      const issues = validateDemoScenario(stored);
      if (!issues.length) return stored;
      if (rebuiltAfterFailure) throw new Error(`Demo scenario rebuild failed: ${issues[0].code}`);
      rebuiltAfterFailure = true;
      clearRegisteredBusinessDemoData(deps.storage);
      return rebuild(false);
    },
    readDemoScenario(): DemoScenario | null {
      return deps.cacheInMemory ? cached : readStoredScenario(deps.storage);
    },
    resetDemoScenario(): DemoScenario {
      clearRegisteredBusinessDemoData(deps.storage);
      return rebuild(false);
    },
    applyRuntimeOverride(override: DemoRuntimeOverride): void {
      const next = readRuntimeOverrides(deps.storage).filter((item) => item.overrideId !== override.overrideId);
      next.push(override);
      writeRuntimeOverrides(deps.storage, next);
    },
    readRuntimeOverrides(): DemoRuntimeOverride[] { return readRuntimeOverrides(deps.storage); },
  };
}
