import { readTeamEmployeeRoster, TEAM_EMPLOYEE_ROSTER_STORAGE_KEY } from "../../config/team-employee-roster-scope";

export interface PayrollRosterEmployee {
  id?: string;
  name?: string;
  store?: string;
  storeId?: string;
  role?: string;
  adpFile?: string;
  ssn?: string;
  hireDate?: string;
  declarationPreference?: {
    defaultFamilyId: string;
    defaultLocaleCode: string;
    defaultPrintMode: "employee-only" | "bilingual-english";
  };
  [key: string]: unknown;
}

export { toPayrollRoster as projectDemoScenarioPayrollRoster } from "../../demo-scenario/adapters/team-demo-adapter";

export function readPayrollRoster(storage: Storage = localStorage): PayrollRosterEmployee[] {
  return readTeamEmployeeRoster(storage);
}

export function subscribePayrollRoster(
  listener: () => void,
  events: Pick<EventTarget, "addEventListener" | "removeEventListener"> = window,
): () => void {
  const rosterUpdated = () => listener();
  const storageUpdated = (event: Event) => {
    if (!(event instanceof StorageEvent) || event.key === TEAM_EMPLOYEE_ROSTER_STORAGE_KEY) listener();
  };
  events.addEventListener("tipout-roster-updated", rosterUpdated);
  events.addEventListener("storage", storageUpdated);
  return () => {
    events.removeEventListener("tipout-roster-updated", rosterUpdated);
    events.removeEventListener("storage", storageUpdated);
  };
}
