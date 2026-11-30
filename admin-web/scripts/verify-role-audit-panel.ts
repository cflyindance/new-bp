import assert from 'node:assert/strict';
import {filterAuditRecords,allowedAuditTypes,type AuditRecord} from '../src/permissions/permission-audit-domain';
const log=(id:string,type:'m'|'provider',role:string):AuditRecord=>({id,type,at:'2026-11-30T08:00:00Z',actor:'管理员',action:'修改权限',object:role,before:JSON.stringify({roles:[{id:role,grants:{}}]}),after:JSON.stringify({roles:[{id:role,grants:{menu:'read'}}]})});
const rows=[log('platform-a','m','a'),log('platform-b','m','b'),log('merchant-a','provider','a'),log('merchant-b','provider','b')];
assert.deepEqual(filterAuditRecords(rows,['m','provider'],'m','a').map(r=>r.id),['platform-a']);
assert.deepEqual(filterAuditRecords(rows,['m','provider'],'provider','a').map(r=>r.id),['merchant-a']);
assert.deepEqual(filterAuditRecords(rows,allowedAuditTypes(false,true),'m','a'),[]);
assert.deepEqual(filterAuditRecords(rows,allowedAuditTypes(true,false),'provider','a'),[]);
assert.deepEqual(filterAuditRecords(rows,['m','provider'],'m','missing'),[]);
assert.equal(rows.length,4);
console.log('PASS: role/type isolation, denied sources and empty state retain existing audit policy');

const binding:AuditRecord={...log('binding','provider','employee'),before:JSON.stringify({employees:[]}),after:JSON.stringify({roles:[{id:'a'},{id:'b'}],employees:[{employeeId:'e1',bindings:[{id:'binding-a',roleId:'a',scope:{mode:'stores',ids:['s1']}}]}]})};
assert.deepEqual(filterAuditRecords([binding],['provider'],'provider','a').map(r=>r.id),['binding']);
assert.deepEqual(filterAuditRecords([binding],['provider'],'provider','b'),[],'directory context must not leak another role binding');
console.log('PASS: asymmetric name-context snapshot keeps exact role scope');
