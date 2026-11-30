import assert from "node:assert/strict";
import { classificationChangesForPreview, registerClassificationPreviewMenuNames } from "../src/config/classification-change-preview";
import type { DeploymentConfigChange } from "../src/config/deployment-types";
const path = "/operations/queue-call/classification-settings";
const before = { categories: [{id: "c1", name: "午餐", scheduleIds: ["h1"], displayChannels: ["emenu"]}], menuByCategory: { c1: {viewOnlyMode: "category", orderableStructureByLine: {emenu: ["d:g:c:a"]}}}, hoursNote: "" };
const after = { ...before, menuByCategory: { c1: {viewOnlyMode: "category", orderableStructureByLine: {emenu: ["d:g:c:b"]}}} };
registerClassificationPreviewMenuNames({ emenu: [{id:"g",name:"火锅",categories:[{id:"c",name:"锅底",dishes:[{id:"a",name:"单锅"},{id:"b",name:"鸳鸯锅"}]}]}] });
const change: DeploymentConfigChange = {fieldKey:"foh-classification-settings:v1",label:"foh-classification-settings:v1",before:"raw before",after:"raw after"};
const original = JSON.stringify(change);
const fields: Record<string,{before:string|null,draft?:string}> = {
 "foh-classification-settings:v1": {before:JSON.stringify(before),draft:JSON.stringify(after)},
 "foh-classification-categories": {before:JSON.stringify(before.categories)},
 "418-business-hour-schedules": {before:JSON.stringify([{id:"h1",name:"午市"}])},
};
const read = (id:string) => fields[id] ?? {before:null};
const result = classificationChangesForPreview(path,[change],read);
assert.equal(result.length,1); assert.equal(result[0].label,"分类菜单");
assert(result[0].details![0].before.includes("单锅")); assert(result[0].details![0].after.includes("鸳鸯锅"));
assert.notEqual(result[0].details![0].before,result[0].details![0].after,"equal dish counts must retain real dish changes");
assert.equal(JSON.stringify(change),original,"display adaptation must not mutate source records");
assert.equal(classificationChangesForPreview("/other",[change],read)[0],change);
assert.equal(classificationChangesForPreview(path,[change],()=>({before:"invalid json"}))[0],change,"unparseable legacy data is preserved");
const unknown = {...after, extension:{original:"保留未知字段"}};
fields["foh-classification-settings:v1"].draft=JSON.stringify(unknown);
assert(classificationChangesForPreview(path,[change],read)[0].details!.some(row=>row.label==="extension"));
console.log("PASS classification display labels, same-count dish replacement, unknown fields, invalid data and source immutability");
