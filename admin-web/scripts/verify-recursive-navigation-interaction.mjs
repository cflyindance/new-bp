import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const source = readFileSync(new URL("../src/main.ts", import.meta.url), "utf8");

const openHandlers = [
  "setInventorySecondarySheetOpen(true)",
  "setProductCenterMainSecondarySheetOpen(true)",
  "setMarketingSecondarySheetOpen(true)",
  "setPromotionsSecondarySheetOpen(true)",
  "setMembersSecondarySheetOpen(true)",
  "setReportsSecondarySheetOpen(true)",
  "setPrintSecondarySheetOpen(true)",
  "setReservationsSecondarySheetOpen(true)",
  "setGiftCardsSecondarySheetOpen(true)",
  "setNavModuleSheetOpen(sid, true)",
];

for (const marker of openHandlers) {
  const start = source.indexOf(marker);
  assert.notEqual(start, -1, `missing primary sheet handler: ${marker}`);
  const handlerTail = source.slice(start, source.indexOf("return;", start));
  assert.doesNotMatch(handlerTail, /replaceHashPath\(/, `${marker} must not navigate to a default child`);
}

assert.match(source, /let activeTertiarySheetTrail: string\[\] = \[\];/);
assert.match(source, /data-tertiary-sheet-frame=/);
assert.match(source, /data-tertiary-sheet-back/);
assert.match(source, /activeTertiarySheetTrail\.push\(groupId\);\s+clearAllHubSheetSearch\(\);\s+mount\(\);/);
const tertiaryToggleStart = source.indexOf('closest("[data-tertiary-sidebar-toggle]")');
assert.notEqual(tertiaryToggleStart, -1, "missing tertiary navigation toggle");
const tertiaryToggleEnd = source.indexOf("\n  });", tertiaryToggleStart);
assert.ok(tertiaryToggleEnd > tertiaryToggleStart, "missing end of tertiary navigation handler");
assert.doesNotMatch(
  source.slice(tertiaryToggleStart, tertiaryToggleEnd),
  /replaceHashPath\(/,
  "drilling into a branch must not navigate",
);
assert.match(source, /navLink\.closest\("\[data-hub-sheet-root\]"\)[\s\S]*closeAllSidebarSecondarySheets\(\)/);
assert.match(
  source,
  /let lastPrimaryShellMountPath = "";/,
  "home navigation needs route memory so a same-route menu redraw does not close the sheet",
);
assert.match(
  source,
  /const enteredNavHome =\s*isNavHomePath\(mountPathForSheet\)\s*&&\s*!isNavHomePath\(lastPrimaryShellMountPath\);[\s\S]*if \(enteredNavHome\) \{[\s\S]*closeAllSidebarSecondarySheets\(\);[\s\S]*\}[\s\S]*lastPrimaryShellMountPath = mountPathForSheet;/,
  "secondary sheets must close only when entering home, not on every home redraw",
);

const navHomeMountGuard = source.slice(
  source.indexOf("if (isNavHomePath(mountPathForSheet))"),
  source.indexOf("lastSidebarMountPathForInventorySheet", source.indexOf("if (isNavHomePath(mountPathForSheet))")),
);
assert.doesNotMatch(
  navHomeMountGuard,
  /closeAllSidebarSecondarySheets\(\)/,
  "same-route #/home remount must preserve a sheet opened by a primary menu click",
);

console.log("recursive navigation interaction verified");
