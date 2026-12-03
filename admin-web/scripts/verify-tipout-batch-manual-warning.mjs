import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';
const p=fs.readFileSync('src/team/tips/programs/distribution.js.txt','utf8');
const start=p.indexOf('    function inspectAllocationOverwrite('),end=p.indexOf('    function yieldToAllocationUi(',start);
assert.ok(start>=0&&end>start);
const rows=[{dateKey:'2026-10-19',businessStatusResult:{allocatable:true}},{dateKey:'2026-10-20',businessStatusResult:{allocatable:true}},{dateKey:'2026-10-21',businessStatusResult:{allocatable:false}}];
const snapshots={'2026-10-19':{allocationSource:'manual',snapshotHash:'h1'},'2026-10-20':{allocationSource:'manual',snapshotHash:'h2'},'2026-10-21':{allocationSource:'manual',snapshotHash:'h3'}};
const c={buildDateRange:(a,b)=>rows.filter(r=>r.dateKey>=a&&r.dateKey<=b).map(r=>r.dateKey),
  readAllocationScopeRows:()=>rows,invalidateDayPipelineCache(){},
  TipOutDateState:{inspect:()=>({locked:false})},TipOutAllocationResults:{read:(s,d)=>snapshots[d]}};
vm.createContext(c);vm.runInContext(p.slice(start,end),c);
let scope={store:'S',startDate:'2026-10-19',endDate:'2026-10-21'};
let result=c.inspectAllocationOverwrite(scope);assert.deepEqual(Array.from(result.manualDates),['2026-10-19','2026-10-20']);
scope={store:'S',startDate:'2026-10-19',endDate:'2026-10-19'};assert.equal(c.inspectAllocationOverwrite(scope).manualDates.length,1);
c.TipOutDateState.inspect=(s,d)=>({locked:d==='2026-10-19'});assert.equal(c.inspectAllocationOverwrite(scope).manualDates.length,0);
c.TipOutDateState.inspect=()=>({locked:false});snapshots['2026-10-19'].allocationSource='system';assert.equal(c.inspectAllocationOverwrite(scope).manualDates.length,0);
snapshots['2026-10-19'].allocationSource='manual';let before=c.inspectAllocationOverwrite(scope).fingerprint;
snapshots['2026-10-19'].snapshotHash='new';assert.notEqual(c.inspectAllocationOverwrite(scope).fingerprint,before);
assert.match(p,/await executeTipAllocationScope\(scope, inspection, function/);
assert.match(p,/prepareTipoutQuickSnapshot\(scope.store, dateKey, true\)/);
assert.match(p,/await TipOutAllocationResults.commit\(snapshot/);
console.log('batch warning: single/range/manual/system/closed/locked/fingerprint and actual system-commit contracts passed');

const execution=p.slice(end,p.indexOf('    async function submitTipAllocationScope(',end));
const committed=[];
c.window={requestAnimationFrame:fn=>fn(),setTimeout:fn=>fn(),prepareTipoutQuickSnapshot:(s,d,system)=>{assert.equal(system,true);return {store:s,dateKey:d,allocationSource:'system'};}};
c.getAllocatedDatesForStore=()=>new Set(['2026-10-19','2026-10-20']);
c.TipOutAllocationResults.commit=async(s,o)=>committed.push([s,o]);
vm.runInContext(execution,c);
await c.executeTipAllocationScope({store:'S',startDate:'2026-10-19',endDate:'2026-10-21'});
assert.equal(committed.length,2);assert.equal(committed[0][0].allocationSource,'system');
assert.equal(committed[0][1].expectedSnapshotFingerprint,JSON.stringify(snapshots['2026-10-19']));
committed.length=0;c.window.prepareTipoutQuickSnapshot=(s,d)=>{if(d==='2026-10-20')throw Error('validation');return {dateKey:d};};
await assert.rejects(c.executeTipAllocationScope({store:'S',startDate:'2026-10-19',endDate:'2026-10-20'}),/validation/);
assert.equal(committed.length,0);
console.log('range execution prevalidates all dates, commits real system snapshots with optimistic protection');

const submit=p.slice(p.indexOf('    async function submitTipAllocationScope('),p.indexOf('    var cancelAllocationDraft='));
const nodes={
  storeSelect:{value:'S'},dateStart:{value:'2026-10-19'},dateEnd:{value:'2026-10-21'}
};
const feedback=[],progressStates=[];
let fingerprint='before',manualDates=['2026-10-19','2026-10-21'],writes=[],error='',opened;
const s={yieldToAllocationUi:async()=>{},document:{getElementById:id=>nodes[id]},allocationSubmitting:false,allocationOverwriteDraft:null,storeSummaryAutoOpen:false,
  validateSummaryDateRange:()=>true,validateAllocationScope:()=>null,
  inspectAllocationOverwrite:scope=>({eligibleDates:[scope.startDate,scope.endDate],manualDates,fingerprint:JSON.stringify([scope,fingerprint])}),
  openAllocationOverwrite(inspection){opened=inspection;s.allocationOverwriteDraft=inspection;},
  setAllocationSubmitting(v){s.allocationSubmitting=v;},
  openStoreSummaryAutoAllocation(){s.storeSummaryAutoOpen=true;},renderStoreSummaryAutoProgress(progress){progressStates.push({running:progress.running,statuses:progress.items.map(item=>item.status),error:progress.error});if(!progress.running)s.storeSummaryAutoOpen=false;},
  executeTipAllocationScope:async (scope,inspection,report)=>{assert.equal(s.allocationSubmitting,true);assert.equal(s.storeSummaryAutoOpen,true);assert.equal(feedback.at(-1).state,'pending');inspection.eligibleDates.forEach(date=>{report(date,'running',false);report(date,'success',false);});writes.push(scope);return {successCount:2};},renderDailySummaryList(){},
  closeTipAllocationModal(){s.allocationOverwriteDraft=null;},showStoreAllocationFeedback(message,state){error=message;feedback.push({message,state});}};
vm.createContext(s);vm.runInContext(submit,s);
await s.submitTipAllocationScope();assert.equal(writes.length,0);assert.equal(opened.manualDates.length,2);
fingerprint='changed';await s.submitTipAllocationScope(true);assert.equal(writes.length,0);assert.match(error,/已变化/);
await s.submitTipAllocationScope();nodes.dateEnd.value='2026-10-22';
await s.submitTipAllocationScope(true);assert.equal(writes.length,0);assert.match(error,/已变化/);
await s.submitTipAllocationScope();await s.submitTipAllocationScope(true);
assert.equal(writes.length,1);assert.equal(writes[0].store,'S');assert.equal(writes[0].endDate,'2026-10-22');
manualDates=[];opened=null;await s.submitTipAllocationScope();
assert.equal(writes.length,2);assert.equal(writes[1].startDate,'2026-10-19');assert.equal(opened,null);
assert.equal(s.allocationSubmitting,false);
assert.match(feedback.at(-1).message,/小费分配完成，已保存 2 天/);
assert.equal(feedback.at(-1).state,'success');
assert.equal(progressStates.at(-1).running,false);
assert.equal(progressStates.at(-1).statuses.join(','),'success,success');
s.executeTipAllocationScope=async()=>{throw Error('实际可分配金额已变化，请重新计算后确认');};
await s.submitTipAllocationScope();
assert.equal(s.allocationSubmitting,false);
assert.equal(feedback.at(-1).state,'error');
assert.match(progressStates.at(-1).error,/实际可分配金额已变化/);
assert.match(feedback.at(-1).message,/实际可分配金额已变化/);
const template=fs.readFileSync('src/team/tips/templates/distribution.html','utf8');
assert.match(template,/id="allocateBtn"[^>]*startTipAllocationFromSummary/);
assert.doesNotMatch(template,/id="(?:allocationStore|allocationDateStart|allocationDateEnd|confirmAllocateBtn)"/);
assert.match(template,/<strong>覆盖手动调整结果<\/strong>/);
assert.match(template,/id="confirmTipOverwriteBtn"[^>]*>重新分配<\/button>/);
console.log('PASS current summary range allocates directly; manual overwrite and stale scope guards');
