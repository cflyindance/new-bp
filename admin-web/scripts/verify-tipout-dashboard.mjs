import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const window={};
for(const f of ['tipout-dashboard-model','tipout-auto-allocation'])vm.runInNewContext(fs.readFileSync('src/team/tips/legacy/'+f+'.js.txt','utf8'),{window});
const model=window.TipOutDashboardModel;
const stores=[{store:'A',ruleCount:1,days:[{date:'2026-11-02',allocatable:true},{date:'2026-11-03',allocatable:true,allocated:true},{date:'2026-11-04',allocatable:false},{date:'2026-11-05',allocatable:true,paid:true}]},{store:'B',ruleCount:1,days:[{date:'2026-11-02',allocatable:true}]},{store:'C',ruleCount:0,days:[{date:'2026-11-02',allocatable:true}]}];
const plan=model.plan(stores);assert.equal(plan.length,2);assert.notEqual(model.key('A','2026-11-02'),model.key('B','2026-11-02'));assert.equal(model.status(stores[2],[]).state,'missing');
const ruleless = { store: 'C', ruleCount: 0 };
const open = { date: '2026-11-02', allocatable: true };
const saved = { date: '2026-11-03', allocatable: false, allocated: true };
const paid = { date: '2026-11-04', allocatable: true, paid: true };
const closed = { date: '2026-11-05', allocatable: false };
const staleFailure = [{ store: 'C', date: open.date, status: 'failed' }];
for (const [days, state, done, total] of [
  [[saved, paid, closed], 'complete', 2, 2],
  [[saved, paid, open, closed], 'partial', 2, 3],
  [[open, closed], 'missing', 0, 1],
  [[closed], 'not-required', 0, 0],
]) {
  const store = { ...ruleless, days };
  assert.deepEqual({ ...model.status(store, staleFailure) }, { state, done, total });
  assert.equal(model.plan([store]).length, 0);
}
let failB=true;const calls=[],states=[];const queue=window.TipOutAutoAllocation.create(plan,async(date,item)=>{calls.push([item.store,date]);if(item.store==='B'&&failB)throw Error('rules invalid');return {status:'success',message:'saved'};},q=>states.push(q.running));
await queue.run();assert.equal(model.counts(queue.items).failed,1);assert.equal(model.counts(queue.items).success,1);assert.equal(model.status(stores[1],queue.items).state,'failed');assert.ok(states.includes(true));assert.equal(queue.running,false);
failB=false;await queue.run(true);assert.deepEqual(calls.map(x=>x[0]),['A','B','B']);assert.equal(model.counts(queue.items).failed,0);assert.equal(model.counts(queue.items).processed,2);
stores[0].days[0].allocated=true;stores[1].days[0].allocated=true;assert.equal(model.plan(stores).length,0);assert.equal(model.status(stores[0],[]).state,'complete');
let legacyCalled='';const legacy=window.TipOutAutoAllocation.create(['2026-11-02'],async date=>{legacyCalled=date;return {status:'skipped'};},()=>{});await legacy.run();assert.equal(legacyCalled,'2026-11-02');assert.equal(legacy.items[0].status,'skipped');
console.log('PASS dashboard: store/date task identity; skip paid, allocated, closed and missing rules; sequential failures; failed-only retry; completion and legacy queue compatibility');

const source = fs.readFileSync('src/team/tips/programs/summary-auto-allocation.js.txt', 'utf8');
const caption = {dataset:{},textContent:'',firstElementChild:null,replaceChildren(row){this.firstElementChild=row;}};
const context=vm.createContext({dashboardInspecting:false,TipOutDashboardModel:model,
  document:{getElementById:()=>caption,createElement:()=>({textContent:''})}});
vm.runInContext(source.slice(source.indexOf('function renderDashboardCurrent('),source.indexOf('function renderDashboardProgress(')),context);
const progressItems=[
  {store:'A',storeLabel:'上海店',status:'success'},
  {store:'A',storeLabel:'上海店',status:'running'},
  {store:'B',storeLabel:'广州店',status:'pending'}
];
const progress=running=>context.renderDashboardCurrent(progressItems, model.counts(progressItems), running);
progress(true);
const firstStore=caption.firstElementChild;
assert.equal(firstStore.textContent,'正在分配 · 上海店（1 / 2 天）');
progressItems[1].status='skipped';
progress(true);
assert.equal(caption.firstElementChild,firstStore,'Same store does not restart the scroll animation');
assert.equal(firstStore.textContent,'正在分配 · 上海店（2 / 2 天）');
progressItems[2].status='running';
progress(true);
assert.notEqual(caption.firstElementChild,firstStore,'New current store receives a new animated row');
assert.equal(caption.firstElementChild.textContent,'正在分配 · 广州店（0 / 1 天）');
progressItems[2].status='failed';
progress(false);
assert.equal(caption.textContent,'已处理 3 / 3 个门店日任务');
console.log('PASS dashboard caption follows the real active store and counts processed store-days');
