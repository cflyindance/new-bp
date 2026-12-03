import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';

const source = fs.readFileSync('src/team/tips/programs/rules.js.txt', 'utf8');
new Function(source);
let persisted = [{ id: 1, store: 'Store', ruleName: 'Rule', receivers: [{ pct: 100 }] }];
let fail = false;
let pending;
let rendered = 0;
const notices = [];
const forbidden = () => { throw new Error('Rule actions must not access allocation services'); };
const window = { location: { href: '' }, prepareTipoutQuickSnapshot: forbidden };
const context = {
  URLSearchParams, window, createRuleChangeReallocationIntent: store => "confirmed-"+store,
  ruleData: {
    getRules: () => structuredClone(persisted),
    saveRules: rules => {
      if (fail) throw new Error('quota');
      persisted = structuredClone(rules);
    },
  },
  closeRuleActions() {},
  renderRulesTable: () => rendered++,
  showNotification: message => notices.push(message),
  confirmAction: (_message, callback, options) => { pending = { callback, options }; },
  localStorage: { getItem: forbidden, setItem: forbidden },
  TipOutDateState: new Proxy({}, { get: forbidden }),
  TipOutAllocationResults: new Proxy({}, { get: forbidden }),
  setTimeout: forbidden,
};
vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('    function deleteRule('), source.indexOf('    function openAddRuleModal')), context);
vm.runInContext(source.slice(source.indexOf('    function toggleRuleEnabled(')), context);

const button = { closest: () => ({ getAttribute: () => '1' }) };
const before = structuredClone(persisted[0]);
context.toggleRuleEnabled(button);
assert.deepEqual(persisted, [before]);
assert.equal(pending.options.alternateText, '禁用并关闭');
pending.callback(true);
assert.deepEqual(persisted, [{ ...before, enabled: false }]);
assert.equal(window.location.href, '');

context.toggleRuleEnabled(button);
assert.equal(persisted[0].enabled, true);
assert.equal(rendered, 2);
fail = true;
context.toggleRuleEnabled(button);
pending.callback(false);
assert.equal(persisted[0].enabled, true);
assert.equal(rendered, 2);
assert.equal(window.location.href, '');
assert.match(notices.at(-1), /禁用失败/);

fail = false;
context.deleteRule(button);
assert.equal(persisted.length, 1);
assert.equal(pending.options.okText, '删除并重新分配');
pending.callback(false);
assert.deepEqual(persisted, []);
assert.equal(window.location.href, 'index.html?screen=store&store=Store&datePreset=this-week&ruleChangeIntent=confirmed-Store');
assert.ok(!source.includes('tipout_rule_status_recalculation_v1'));
const common = fs.readFileSync('src/team/tips/legacy/common.js.txt','utf8');
const session = new Map();
const intentContext = {
  TipOutDateState:{requestId:()=> 'nonce'},
  sessionStorage:{setItem:(k,v)=>session.set(k,v),getItem:k=>session.get(k),removeItem:k=>session.delete(k)},
};
vm.runInNewContext(common.slice(common.indexOf('var RULE_CHANGE_REALLOCATION_KEY'),common.indexOf('// Notification')),intentContext);
const params = new URLSearchParams({screen:'store',store:'Store',ruleChangeIntent:'nonce'});
assert.equal(intentContext.consumeRuleChangeReallocationIntent(params),false);
intentContext.createRuleChangeReallocationIntent('Other store');
assert.equal(intentContext.consumeRuleChangeReallocationIntent(params),false);
intentContext.createRuleChangeReallocationIntent('Store');
assert.equal(intentContext.consumeRuleChangeReallocationIntent(params),true);
assert.equal(intentContext.consumeRuleChangeReallocationIntent(params),false);
console.log('PASS confirmation, save failure, direct enable and one-time same-store reallocation intent');

vm.runInContext(source.slice(source.indexOf('    function ruleStoreKey('), source.indexOf('    function renderRulesTable(')), context);
window.TipOutRosterDirectory = {canonicalRosterStoreName: value => value === 'Legacy Store' ? '门店' : value};
window.TipOutGlobalScopeFilter = {
  listScopedStoreOptions: () => [{value:'M00000001',labelZh:'门店'}],
  readDashboardStoreMetadata: ids => new Map(ids.map(id => [id,{mid:id}])),
};
assert.equal(context.readRuleStoreMids().get(context.ruleStoreKey('Legacy Store')),'M00000001');
assert.equal(context.readRuleStoreMids().get(context.ruleStoreKey('Unavailable')),undefined);
console.log('PASS rule store MID resolves legacy aliases and remains absent for unknown stores');
