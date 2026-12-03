import fs from 'node:fs';import vm from 'node:vm';import assert from 'node:assert/strict';import {webcrypto} from 'node:crypto';
const storage=new Map([['tipout_rules',JSON.stringify([{id:'real-rule',store:'真实门店',ruleName:'不可修改'}])],['tipout-employees-roster-v1',JSON.stringify([{id:'real-worker',store:'真实门店',name:'真实员工'}])],['tipout_allocation_results_v1',JSON.stringify({'真实门店\u00002026-11-01':{keep:'snapshot'}})],['tipout_allocated',JSON.stringify({'真实门店':['2026-11-01']})],['tipout-payout-records-v1',JSON.stringify({'真实门店\u00002026-11-01':{keep:'paid'}})]]);
const root={localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v))},tipoutTestPresetCatalog:JSON.parse(fs.readFileSync('src/team/tips/test-presets/catalog.json','utf8')),crypto:webcrypto,TextEncoder,URLSearchParams,navigator:{locks:{request:async(k,o,cb)=>(typeof o==='function'?o:cb)()}},setTimeout,TipOutRosterDirectory:{canonicalRosterStoreName:v=>v}};root.window=root;const ctx=vm.createContext(root);for(const n of ['tipout-employee-weights','tipout-time-window','personalSalesDeduct','tipAllocation','tipout-funding','tipout-date-state-store','tipout-allocation-results-store','tipout-test-presets'])vm.runInContext(fs.readFileSync('src/team/tips/legacy/'+n+'.js.txt','utf8'),ctx);
const api=root.TipOutTestPresets;assert.equal(api.catalog.length,34);assert.equal(new Set(api.catalog.map(c=>api.name(c.id))).size,34);assert.equal(api.dates('S07','2026-11-02').length,14);assert.equal(api.dates('C01','2026-11-02').length,1);
root.prepareTipoutQuickSnapshot=(store,date)=>{const d=api.definition(api.owned(store).id),facts=api.facts(store,date);const views=root.TipOutFunding.projectIndependent(d.rules,facts,date);const pools=d.rules.map(r=>{
  const pool={ruleId:String(r.id),poolName:r.ruleName,ruleName:r.ruleName,poolAmount:views[String(r.id)].actual,employees:[]};
  if(r.clockin==='time_window'){
    const result=root.TipOutTimeWindow.allocateRule(r,facts,date);
    return {...pool,poolAmount:result.poolAmount,timeWindow:result,
      employees:result.employeeAmounts.map(employee=>({...employee,hours:0,percentage:0}))};
  }
  return pool;
});return root.TipOutFunding.reconcileExisting({store,dateKey:date,scenarioFacts:facts,pools,summary:{}},d.rules);};
assert.equal(api.defaultDemoStores().length,0);
const defaultRows=await api.ensureDefaultDemos('2026-11-06');
assert.deepEqual(Array.from(defaultRows,r=>r.id),['C17','S09']);
assert.ok(defaultRows.every(r=>r.status==='加载完成'));
assert.deepEqual(Array.from(api.defaultDemoStores(),s=>s.value),['C17','S09'].map(api.name));
const defaultState=new Map(storage);
await api.ensureDefaultDemos('2026-11-07');
assert.deepEqual(storage,defaultState,'returning to the dashboard preserves existing demo records');
const rows=await api.load(api.catalog.map(c=>c.id),false,'2026-11-06');
assert.equal(rows.length,34);
assert.ok(rows.every(r=>['加载完成','保留现有预设'].includes(r.status)));
const before=new Map(storage);await api.load(api.catalog.map(c=>c.id),false,'2026-11-06');for(const [k,v]of before)assert.equal(storage.get(k),v,'repeat load preserves '+k);
for(const key of ['tipout_rules','tipout-employees-roster-v1'])assert.deepEqual(JSON.parse(storage.get(key)).filter(x=>x.store==='真实门店'),JSON.parse(before.get(key)).filter(x=>x.store==='真实门店'));
for(const k of ['tipout_allocation_results_v1','tipout-payout-records-v1'])assert.deepEqual(JSON.parse(storage.get(k))['真实门店\u00002026-11-01'],JSON.parse(before.get(k))['真实门店\u00002026-11-01']);
const result=id=>root.TipOutAllocationResults.read(api.name(id),'2026-11-06');for(const [id,P,C,D,E]of [['C09',100,60,100,40],['C10',100,100,100,0],['C11',100,150,150,0],['C12',100,0,100,100],['C13',100,80,100,20],['C14',500,500,500,0],['C15',30,20,30,10]]){const f=result(id).pools[0].funding;assert.equal(f.target,P,id);assert.equal(f.contributed,C,id);assert.equal(f.actual,D,id);assert.equal(f.ownerContribution,E,id);}
assert.deepEqual(Array.from(result('C13').pools[0].funding.contributions,e=>e.amount).filter(v=>v>0),[20,60]);assert.deepEqual(Array.from(result('C14').pools[0].funding.contributions,e=>e.amount).filter(v=>v>0),[100,200,200]);
const timed=result('C17').pools[0];
assert.equal(timed.poolAmount,60);
assert.equal(timed.employees.find(e=>e.name==='C17员工A').amount,60);
assert.equal(timed.employees.find(e=>e.name==='C17员工B').amount,0);
assert.equal(timed.timeWindow.ruleHoursExclusions.length,1);
assert.match(timed.timeWindow.ruleHoursExclusions[0].text,/09:00–12:00.*14:00–18:00/);
assert.equal(api.facts(api.name('C17'),'2026-11-06')[1].attendance.clockStatus,'已打卡');
assert.equal(root.TipOutDateState.inspect(api.name('S03'),'2026-11-06').payoutStatus,'paid');assert.equal(result('S04').allocationSource,'manual');assert.equal(result('S08').summary.poolAmount,0);
assert.equal(api.dates('S09','2026-11-06').length,1);
assert.ok(result('S09')?.snapshotId);
assert.equal(result('S09').summary.poolAmount,100);
assert.equal(root.TipOutDateState.inspect(api.name('S09'),'2026-11-06').allocationStatus,'allocated');
assert.ok(!JSON.parse(storage.get('tipout_rules')).some(r=>r.store===api.name('S09')));
const s09Route=new URL(api.url('S09'),'https://example.test/').searchParams;
assert.equal(s09Route.get('testCase'),'S09');
assert.equal(s09Route.get('screen'),null);
await api.load(['S09'],true,'2026-11-06');
assert.equal(result('S09').summary.poolAmount,100);
assert.ok(!JSON.parse(storage.get('tipout_rules')).some(r=>r.store===api.name('S09')));
assert.equal(result('S01'),null);assert.equal(api.closed(api.name('S05'),'2026-11-06'),true);assert.equal(api.definition('S06').rules.length,0);
assert.throws(()=>api.beforeAllocation(api.name('E03'),'2026-11-06'),/测试注入/);assert.throws(()=>api.facts(api.name('E08'),'2026-11-06'),/读取失败/);await api.repair(['E03','E08']);api.beforeAllocation(api.name('E03'),'2026-11-06');assert.ok(api.facts(api.name('E08'),'2026-11-06').length);
const untouched=JSON.stringify(result('C11'));await api.load(['C09'],true,'2026-11-06');assert.equal(JSON.stringify(result('C11')),untouched,'restore one preserves another');assert.equal(root.TipOutDateState.inspect(api.name('S03'),'2026-11-06').payoutStatus,'paid','other paid fixture retained');
console.log('PASS 34-case catalog, real funding and payout APIs, repeat loading, scoped restore, controlled faults, date ranges and ordinary records preserved');

const savedResults=storage.get('tipout_allocation_results_v1'),savedRules=storage.get('tipout_rules'),savedRoster=storage.get('tipout-test-preset-roster-v1'),savedMeta=storage.get(api.key);storage.set('tipout_allocation_results_v1','{broken');await assert.rejects(api.load(['C09'],true,'2026-11-06'));assert.equal(storage.get('tipout_rules'),savedRules);assert.equal(storage.get('tipout-test-preset-roster-v1'),savedRoster);assert.equal(storage.get(api.key),savedMeta);storage.set('tipout_allocation_results_v1',savedResults);const collision=JSON.parse(savedRules);collision.push({id:api.ruleId('C01'),store:'真实门店'});storage.set('tipout_rules',JSON.stringify(collision));await assert.rejects(api.load(['C01'],true,'2026-11-06'),/冲突/);assert.equal(storage.get('tipout_allocation_results_v1'),savedResults);storage.set('tipout_rules',savedRules);console.log('PASS corrupt shared storage and rule ID collision refuse restore without partial writes');
