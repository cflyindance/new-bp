import assert from 'node:assert/strict';
import {createMDemoState,mStateFromStorage} from '../src/permissions/m-platform-demo';
import {PERMISSION_DEMO_EXTRAS,permissionDemoAccounts,permissionDemoExtraAccounts} from '../src/permissions/permission-demo-identities';
import {mResolve,mIsAdministrator,validateMState} from '../src/permissions/m-platform-domain';
import {mPageKey,mActionKey} from '../src/permissions/m-platform-catalog';
import {createProviderDemoState,providerStateFromStorage} from '../src/permissions/provider-access-demo';
import {validateProviderState,providerRoleAccess,providerCanTarget} from '../src/permissions/provider-access-domain';
import {filterAuditRecords} from '../src/permissions/permission-audit-domain';
import type {Resource} from '../src/permissions/center-domain';
const accounts=[{employeeId:'ent001',employeeName:'刘',loginEmail:'enterprise.liu@menusifu.cn',enabled:true},{employeeId:'ent002',employeeName:'周',loginEmail:'preset.zhou@menusifu.cn',enabled:true},{employeeId:'ent003',employeeName:'吴',loginEmail:'blueprint.wu@menusifu.cn',enabled:true},{employeeId:'ent004',employeeName:'郑',loginEmail:'audit.zheng@menusifu.cn',enabled:true},...PERMISSION_DEMO_EXTRAS].map(a=>({...a,id:'acct-'+a.employeeId,isSystem:true,password:'must-not-appear-in-audit'}));
assert.equal(accounts.length,10);
const m=createMDemoState(accounts);validateMState(m);
assert.equal(m.roles.length,7);assert(m.logs.length>=25);assert.equal(m.employees.length,5);
assert.equal(mIsAdministrator(m,'ent001'),true);assert.equal(accounts.filter(a=>a.enabled&&mIsAdministrator(m,a.employeeId)).length,1);
assert.equal(mResolve(m,'ent002',mPageKey('presets')),'edit');assert.equal(mResolve(m,'ent002',mActionKey('presets','sync')),'edit');assert.equal(mResolve(m,'ent002',mActionKey('presets','publish')),'hidden');
assert.equal(mResolve(m,'ent003',mActionKey('devices','export')),'edit');assert.equal(mResolve(m,'ent003',mActionKey('stores','impersonate')),'edit');
assert.equal(mResolve(m,'ent004',mPageKey('staff')),'read');assert.equal(mResolve(m,'ent004',mActionKey('staff','assign')),'hidden');
assert.equal(mResolve(m,'demo-permission-disabled',mActionKey('devices','export'),false),'hidden');assert.equal(mResolve(m,'demo-permission-unassigned',mPageKey('staff')),'hidden');
assert.equal(m.employees.some(e=>e.roleIds.includes('m-demo-unused')),false);assert.equal(m.employees.find(e=>e.id==='ent003')?.roleIds.length,2);
assert(m.logs.every(l=>!l.action.includes('演示')&&l.actor==='刘企业'));assert(!JSON.stringify(m.logs).includes('must-not-appear-in-audit'));
assert(filterAuditRecords(m.logs.map(l=>({...l,type:'m' as const})),['m'],'m','m-demo-auditor').length>=3);
const before=JSON.stringify(m);createMDemoState(accounts).roles[1].name='changed';assert.equal(JSON.stringify(m),before);
const raw=JSON.stringify({schema:1,revision:8,roles:[],employees:[],logs:[]});assert.deepEqual(mStateFromStorage(raw,()=>{throw Error('Must not seed saved state');}),JSON.parse(raw));assert.throws(()=>mStateFromStorage('',()=>accounts));assert.throws(()=>mStateFromStorage('broken',()=>accounts));
assert.equal(permissionDemoAccounts([{...accounts[1],isSystem:false}]).length,0);assert.equal(permissionDemoAccounts([{...accounts[1],loginEmail:'different@example.test'}]).length,0);
assert.equal(permissionDemoExtraAccounts([{employeeId:'demo-permission-disabled',id:'acct-demo-permission-disabled',loginEmail:'custom@example.test'}]).length,PERMISSION_DEMO_EXTRAS.length-1);
const resources=new Map<string,Resource>([['module:store-mgmt',{key:'module:store-mgmt',title:'门店信息',type:'module'}],['page:/stores/profile',{key:'page:/stores/profile',title:'门店档案',type:'page',parent:'module:store-mgmt'}],['action:demo-store-save',{key:'action:demo-store-save',title:'保存',type:'action',parent:'page:/stores/profile'}],['setting:demo-store',{key:'setting:demo-store',title:'设置',type:'setting',parent:'page:/stores/profile'}]]);
const provider=createProviderDemoState(resources,{brandIds:['b1','b2'],storeIds:['s1','s2'],employees:permissionDemoAccounts(accounts).map(a=>({id:a.employeeId,name:a.employeeName}))});validateProviderState(provider);
assert.equal(provider.roles.length,5);assert.equal(provider.employees.length,4);assert(provider.logs.length>=20);
assert.equal(provider.employees.find(e=>e.employeeId==='ent002')?.bindings.length,2);assert.equal(provider.employees.some(e=>e.employeeId==='demo-permission-unassigned'),false);
assert.equal(providerRoleAccess(provider,'ent002',{brandId:'b1',storeId:'s1'},'action:demo-store-save',resources),'edit');assert.equal(providerRoleAccess(provider,'ent002',{brandId:'b1',storeId:'s2'},'action:demo-store-save',resources),'hidden');
assert.equal(providerCanTarget(provider,'demo-permission-disabled',{brandId:'b1',storeId:'s1'}),true,'stored disabled assignment exists; enabled-account gate remains mandatory at runtime');
assert.equal(provider.employees.some(e=>e.bindings.some(b=>b.roleId==='provider-demo-unused')),false);
assert.equal(createProviderDemoState(resources,{brandIds:[],storeIds:[],employees:[{id:'ent002',name:'周'}]}).employees.length,0);
assert(provider.logs.every(l=>!l.action.includes('演示')&&l.actor==='刘企业'));assert(!JSON.stringify(provider.logs).includes('must-not-appear-in-audit'));


for(const action of ['新建角色','编辑角色','保存角色权限','复制角色','删除角色','分配角色','新建账号','编辑账号','更新密码','停用账号','启用账号','删除账号','邀请开通账号','重发邀请','撤销邀请','接受邀请'])assert(m.logs.some(log=>log.action===action),action);
for(const action of ['新建访问角色','编辑访问角色','更新访问角色权限','复制访问角色','删除访问角色','添加商户访问授权','更新商户访问范围','移除商户访问授权'])assert(provider.logs.some(log=>log.action===action),action);
for(const log of [...m.logs,...provider.logs]){assert.notEqual(log.before,log.after,log.action);JSON.parse(log.before);JSON.parse(log.after);}
assert(m.roles.every(r=>!r.name.includes('演示')));assert(provider.roles.every(r=>!r.name.includes('演示')));
assert(PERMISSION_DEMO_EXTRAS.every(a=>!a.isSystem));
assert(permissionDemoAccounts([{...accounts[4],isSystem:false}]).length===1);
const providerRaw=JSON.stringify({schema:1,revision:7,systemEmployeeIds:[],employees:[],roles:[],logs:[]});
assert.deepEqual(providerStateFromStorage(providerRaw,()=>{throw Error('must preserve stored snapshots');}),JSON.parse(providerRaw));
console.log('PASS: all operation fixtures, invitation states, ordinary accounts, secret-free diffs and saved snapshots');

const {buildCenterCatalog}=await import('../src/permissions/center-catalog');
const live=createProviderDemoState(buildCenterCatalog().resources);
assert(live.roles.filter(r=>r.id!=='provider-demo-unused').every(r=>Object.keys(r.grants).length>0),'active role examples must use current catalog keys');
assert(live.roles.find(r=>r.id==='provider-demo-finance')?.grants['module:finance-center']==='read');
const pending=PERMISSION_DEMO_EXTRAS.find(a=>a.employeeId==='permission-invite-pending')!;
const expired=PERMISSION_DEMO_EXTRAS.find(a=>a.employeeId==='permission-invite-expired')!;
const revoked=PERMISSION_DEMO_EXTRAS.find(a=>a.employeeId==='permission-invite-revoked')!;
assert(Date.parse(pending.invitation!.expiresAt)>Date.now());assert(Date.parse(expired.invitation!.expiresAt)<Date.now());assert(revoked.invitation?.revoked);
console.log('PASS: current finance catalog and invitation status branches');

for(const a of PERMISSION_DEMO_EXTRAS.filter(a=>a.invitation))assert.equal(Date.parse(a.invitation!.expiresAt)-Date.parse(a.invitation!.sentAt),72*3600000,'invitation history must have a valid 72-hour lifetime');
