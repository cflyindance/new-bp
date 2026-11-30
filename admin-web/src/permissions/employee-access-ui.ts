import {renderStandalonePageHeader} from '../ui/standalone-page-header';
import {employeeWorkbenchSurface} from './employee-access-domain';
import { esc } from './center-editor';
import { PERMISSION_ROLE_LABELS, mActionKey, mPageKey } from './m-platform-catalog';
import {bindMEmployeePreview} from './employee-m-preview';
import { currentMAccess, readMState, saveMState } from './m-platform-store';
import { listStaffLoginAccounts } from './enterprise-staff-account-store';
import { bindProviderAccess } from './provider-access-ui';
import {buildMEditorCatalog,mEditorValue,renderMRolePermissionEditor} from './m-platform-editor';
import {mResolve,mRoleState,type MRole} from './m-platform-domain';
import {mRoleName,openMPermissionComparison} from './m-permission-comparison';
import {invitationStatus} from './account-opening-ui';
import {mStaffAccountName} from './m-staff-account-scenarios';
import './employee-access.css';
const prefix='/m-platform/permissions/staff';

export function bindEmployeeAccess(host:HTMLElement,id:string,preview:boolean,setLeave:(guard:(()=>boolean)|undefined)=>void):void {
  const account=listStaffLoginAccounts().find(a=>a.employeeId===id);
  if(!account){host.innerHTML=renderStandalonePageHeader({titleHtml:'员工不存在',backHtml:`<a class="pc-link" href="#${prefix}">返回列表</a>`});return;}
  let saved=readMState(),selected=[...(saved.employees.find(e=>e.id===id)?.roleIds??[])];
  let merchantGuard:(()=>boolean)|undefined,merchantMounted=false;
  let mode=preview?'effective':'config',surface:string=employeeWorkbenchSurface(location.hash);
  let generation=0,mPreviewGeneration=-1,merchantPreviewGeneration=-1,savedNotice='';
  const dirty=()=>JSON.stringify([...selected].sort())!==JSON.stringify([...(saved.employees.find(e=>e.id===id)?.roleIds??[])].sort());
  const canAssign=()=>currentMAccess(mActionKey('staff','assign'))==='edit';
  const guard=()=>{setLeave(dirty()||merchantGuard?()=>{
    const destination=location.hash;
    if(document.querySelector('[data-employee-leave-dialog]'))return false;
    const modal=document.createElement('dialog');modal.className='pc-dialog mp-permission-dialog';modal.setAttribute('data-employee-leave-dialog','');
    const parts=[dirty()?PERMISSION_ROLE_LABELS.platformRole:'',merchantGuard?'商户访问授权':''].filter(Boolean);
    modal.innerHTML=`<form class="pc"><h2>放弃未保存的修改？</h2><p>${esc(parts.join('、'))}有未保存的修改。离开后将丢弃这些草稿，已保存的权限不变。</p><footer><button type="button" data-cancel>继续编辑</button><button type="submit" class="primary">放弃并离开</button></footer></form>`;
    document.body.append(modal);modal.addEventListener('close',()=>modal.remove());modal.querySelector('[data-cancel]')!.addEventListener('click',()=>modal.close());
    modal.querySelector('form')!.onsubmit=event=>{event.preventDefault();setLeave(undefined);modal.close();location.hash=destination;};modal.showModal();return false;
  }:undefined);updateChrome();};
  const route=`${prefix}/${encodeURIComponent(id)}/roles`;
  host.innerHTML=`<div class="employee-access employee-workbench">${renderStandalonePageHeader({className:'employee-workbench-header',titleHtml:'<span data-employee-page-title>管理授权</span>',backHtml:`<a class="pc-link" data-employee-back href="#${prefix}">返回列表</a>`,subtitleHtml:`<p class="pc-muted"><strong>${esc(mStaffAccountName(account))}</strong> · ${esc(account.loginEmail)} <span class="pc-tag">${invitationStatus(account)}</span></p>`,actionsHtml:'<button type="button" data-employee-mode="effective">查看员工生效权限</button><span data-employee-header-actions="m"></span><span data-employee-header-actions="merchant" hidden></span>'})}<div class="employee-surface-tabs" role="tablist" aria-label="权限维度"><button type="button" role="tab" id="employee-surface-m" data-employee-surface="m">${PERMISSION_ROLE_LABELS.platformScope}<span data-employee-m-dot hidden> · 未保存</span></button><button type="button" role="tab" id="employee-surface-merchant" data-employee-surface="merchant">${PERMISSION_ROLE_LABELS.merchantScope}<span data-employee-provider-dot hidden> · 未保存</span></button></div><p class="pc-notice" role="status" data-employee-snapshot-note hidden></p><div class="employee-stage"><section class="employee-workbench-panel" role="tabpanel" aria-labelledby="employee-surface-m" data-workbench-panel="config:m"><div data-employee-m></div></section><section class="employee-workbench-panel" role="tabpanel" aria-labelledby="employee-surface-merchant" data-workbench-panel="config:merchant"><div data-employee-provider></div></section><section class="employee-workbench-panel employee-effective-panel" role="tabpanel" aria-labelledby="employee-surface-m" data-workbench-panel="effective:m"><div data-employee-m-preview></div></section><section class="employee-workbench-panel employee-effective-panel" role="tabpanel" aria-labelledby="employee-surface-merchant" data-workbench-panel="effective:merchant"><div data-employee-provider-preview></div></section></div></div>`;
  function updateChrome():void {
    host.querySelector('[data-employee-page-title]')!.textContent=mode==='config'?'管理授权':'员工生效权限';
    host.querySelectorAll<HTMLElement>('[data-employee-header-actions]').forEach(slot=>{slot.hidden=mode!=='config'||slot.dataset.employeeHeaderActions!==surface;});
    host.querySelectorAll<HTMLElement>('[data-workbench-panel]').forEach(panel=>{panel.hidden=panel.dataset.workbenchPanel!==mode+':'+surface;});
    const modeAction=host.querySelector<HTMLButtonElement>('[data-employee-mode]')!;
    modeAction.hidden=mode==='effective';
    const back=host.querySelector<HTMLAnchorElement>('[data-employee-back]')!;
    back.href=mode==='effective'?`#${route}${surface==='merchant'?'?surface=merchant':''}`:`#${prefix}`;
    const backLabel=mode==='effective'?'返回管理授权':'返回列表';
    back.setAttribute('aria-label',backLabel);back.title=backLabel;
    host.querySelectorAll<HTMLButtonElement>('[data-employee-surface]').forEach(button=>{
      const active=button.dataset.employeeSurface===surface;
      button.setAttribute('aria-selected',String(active));
      button.tabIndex=active?0:-1;
    });
    host.querySelector<HTMLElement>('[data-employee-m-dot]')!.hidden=!dirty();
    host.querySelector<HTMLElement>('[data-employee-provider-dot]')!.hidden=!merchantGuard;
    const note=host.querySelector<HTMLElement>('[data-employee-snapshot-note]')!;
    note.hidden=mode!=='effective'||!dirty()&&!merchantGuard;
    note.textContent='存在未保存的修改，当前仅展示已保存的生效权限。';
  }
  const mActions=host.querySelector<HTMLElement>('[data-employee-header-actions="m"]')!;
  const merchantActions=host.querySelector<HTMLElement>('[data-employee-header-actions="merchant"]')!;
  const mHost=host.querySelector<HTMLElement>('[data-employee-m]')!;
  const roleName=(id:string)=>mRoleName(id,saved.roles.find(role=>role.id===id)?.name??'失效角色');
  function renderM():void {
    mActions.innerHTML=canAssign()?`<button type="button" class="primary" data-mp-do="save-assignment" ${dirty()?'':'disabled'}>保存更改</button>`:'<span class="pc-muted">只读</span>';
    const rows=selected.map(roleId=>{
      const role=saved.roles.find(item=>item.id===roleId);
      return `<tr><td><strong>${esc(roleName(roleId))}</strong></td><td>${esc(role?.description||'—')}</td>${canAssign()?`<td><button type="button" class="danger" data-employee-remove-role="${esc(roleId)}">解除角色</button></td>`:''}</tr>`;
    }).join('');
    mHost.innerHTML=`<div class="pc-toolbar"><h2>已分配角色</h2>${canAssign()?'<button type="button" data-employee-choose-roles>分配员工角色</button>':''}</div>
      <table><thead><tr><th scope="col">平台管理角色</th><th scope="col">描述</th>${canAssign()?'<th scope="col">操作</th>':''}</tr></thead><tbody>${rows||`<tr><td colspan="${canAssign()?3:2}" class="pc-empty">尚未分配角色</td></tr>`}</tbody></table>
      <footer class="employee-section-footer"><span role="status">${dirty()?'有未保存的修改':savedNotice||'所有修改已保存'}</span></footer>`;
  }
  function showAssignedRolePermissions(role:MRole,trigger:HTMLElement):void {
    const catalog=buildMEditorCatalog(),state=mRoleState(role);
    const value=(key:string)=>mResolve(state,'preview',key);
    let current=[...catalog.resources.values()].find(resource=>resource.type!=='action'&&mEditorValue(catalog,resource.key,value)!=='hidden')?.key??'',search='';
    const dialog=document.createElement('dialog');
    dialog.className='pc-dialog pc-role-permissions mp-picker-role-permissions';
    const title=roleName(role.id)+' · 角色权限';
    dialog.setAttribute('aria-label',title);
    dialog.innerHTML=`<div class="pc"><header class="pc-heading"><h2>${esc(title)}</h2><button type="button" aria-label="关闭" data-close>×</button></header><div data-role-preview></div></div>`;
    const content=dialog.querySelector<HTMLElement>('[data-role-preview]')!;
    const draw=()=>{content.innerHTML=renderMRolePermissionEditor({catalog,selected:current,preview:true,readonly:true,search,own:value,value});};
    dialog.querySelector('[data-close]')!.addEventListener('click',()=>dialog.close());
    dialog.addEventListener('close',()=>{dialog.remove();if(trigger.isConnected)trigger.focus();},{once:true});
    content.addEventListener('click',event=>{
      const button=(event.target as Element).closest<HTMLElement>('[data-page]');
      if(button?.dataset.page){current=button.dataset.page;draw();}
    });
    content.addEventListener('input',event=>{
      const input=event.target as HTMLInputElement;
      if(!input.matches('[data-menu-search]')||(event as InputEvent).isComposing)return;
      search=input.value;const caret=input.selectionStart;draw();
      const next=content.querySelector<HTMLInputElement>('[data-menu-search]');
      next?.focus();next?.setSelectionRange(caret,caret);
    });
    document.body.append(dialog);draw();dialog.showModal();
  }
  function chooseRoles(trigger: HTMLElement):void {
    const pending=new Set(selected);
    const modal=document.createElement('dialog');
    modal.className='pc-dialog mp-permission-dialog';
    modal.setAttribute('aria-label','分配员工角色');
    modal.innerHTML=`<form class="pc"><h2>分配员工角色</h2><div class="pc-form"><label>搜索角色<input data-employee-role-search placeholder="输入角色名称"></label><div class="pc-choice-list" data-employee-role-options></div></div>
      <footer><button type="button" data-cancel>取消</button><button type="submit" class="primary">确认</button></footer></form>`;
    const search=modal.querySelector<HTMLInputElement>('[data-employee-role-search]')!;
    const options=modal.querySelector<HTMLElement>('[data-employee-role-options]')!;
    const draw=()=>{options.innerHTML=saved.roles.filter(role=>roleName(role.id).toLowerCase().includes(search.value.trim().toLowerCase())).map(role=>
      `<div class="pc-role-picker-row"><label><input type="checkbox" data-employee-role="${esc(role.id)}" ${pending.has(role.id)?'checked':''}>${esc(roleName(role.id))}</label>${currentMAccess(mPageKey('roles'))!=='hidden'?`<button type="button" data-picker-role-preview="${esc(role.id)}" aria-label="查看${esc(roleName(role.id))}的权限">查看权限</button>`:''}</div>`
    ).join('')||'<p class="pc-empty">没有匹配角色</p>';};
    search.addEventListener('input',draw);
    options.addEventListener('change',event=>{
      const input=event.target as HTMLInputElement;
      const roleId=input.dataset.employeeRole;
      if(!roleId)return;
      if(input.checked)pending.add(roleId);else pending.delete(roleId);
    });
    options.addEventListener('click',event=>{
      const button=(event.target as Element).closest<HTMLElement>('[data-picker-role-preview]');
      const role=saved.roles.find(item=>item.id===button?.dataset.pickerRolePreview);
      if(button&&role&&currentMAccess(mPageKey('roles'))!=='hidden')showAssignedRolePermissions(role,button);
    });
    modal.querySelector('[data-cancel]')!.addEventListener('click',()=>modal.close());
    modal.addEventListener('close',()=>{
      modal.remove();
      (trigger.isConnected?trigger:mHost.querySelector<HTMLElement>('[data-employee-choose-roles]'))?.focus();
    },{once:true});
    modal.querySelector('form')!.onsubmit=event=>{
      event.preventDefault();
      if(!canAssign())return;
      selected=[...pending];savedNotice='';guard();renderM();modal.close();
    };
    document.body.append(modal);draw();modal.showModal();
  }
  renderM();
  mHost.addEventListener('click',event=>{
    const trigger=(event.target as Element).closest<HTMLElement>('[data-employee-choose-roles]');
    if(!canAssign())return;
    if(trigger){chooseRoles(trigger);return;}
    const button=(event.target as Element).closest<HTMLElement>('[data-employee-remove-role]');
    const roleId=button?.dataset.employeeRemoveRole;
    if(!roleId||!confirm(`确定解除「${roleName(roleId)}」角色？`))return;
    selected=selected.filter(id=>id!==roleId);
    savedNotice='';guard();renderM();
    mHost.querySelector<HTMLElement>('[data-employee-choose-roles]')?.focus();
  });
  function mountMerchant(target:HTMLElement,effective:boolean):void {
    if(currentMAccess(mPageKey('provider-roles'))==='hidden'){target.innerHTML='<h2>商户访问授权</h2><p class="pc-muted">暂无商户访问授权的查看权限</p>';return;}
    const child=document.createElement('div');target.replaceChildren(child);
    try{bindProviderAccess(child,`${prefix}/${encodeURIComponent(id)}/merchant-access`,effective?()=>{}:g=>{merchantGuard=g;guard();},{embedded:true,employeePreview:effective,workbench:true,actionsHost:effective?undefined:merchantActions});}
    catch(e){child.innerHTML=`<p class="pc-error" role="alert">${esc((e as Error).message)}</p>`;}
  }
  function ensurePanel():void {
    if(mode==='config'&&surface==='merchant'&&!merchantMounted){mountMerchant(host.querySelector('[data-employee-provider]')!,false);merchantMounted=true;}
    if(mode==='effective'&&surface==='m'&&mPreviewGeneration!==generation){
      const target=host.querySelector<HTMLElement>('[data-employee-m-preview]')!,child=document.createElement('div');target.replaceChildren(child);
      try{bindMEmployeePreview(child,id,listStaffLoginAccounts().find(a=>a.employeeId===id)?.enabled===true);}catch(e){child.innerHTML=`<p class="pc-error">${esc((e as Error).message)}</p>`;}
      mPreviewGeneration=generation;
    }
    if(mode==='effective'&&surface==='merchant'&&merchantPreviewGeneration!==generation){mountMerchant(host.querySelector('[data-employee-provider-preview]')!,true);merchantPreviewGeneration=generation;}
  }
  host.addEventListener('click',event=>{
    const button=(event.target as Element).closest<HTMLElement>('[data-employee-mode],[data-employee-surface],[data-employee-back]');if(!button)return;
    const returning=button.hasAttribute('data-employee-back');
    if(returning&&mode==='config')return;
    if(returning)event.preventDefault();
    const nextMode=returning?'config':button.dataset.employeeMode??mode,nextSurface=button.dataset.employeeSurface??surface;
    if(mode===nextMode&&surface===nextSurface)return;
    if(nextMode==='effective'&&mode!=='effective')generation++;
    mode=nextMode;surface=nextSurface;
    history.replaceState(null,'',`#${route}${mode==='effective'?'/preview':''}${surface==='merchant'?'?surface=merchant':''}`);
    ensurePanel();guard();
  });
  host.querySelectorAll<HTMLElement>('[role="tablist"]').forEach(list=>list.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
    const buttons=[...list.querySelectorAll<HTMLButtonElement>('[role="tab"]')],index=buttons.indexOf(event.target as HTMLButtonElement);if(index<0)return;
    event.preventDefault();const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:(index+(event.key==='ArrowRight'?1:buttons.length-1))%buttons.length;buttons[next].focus();buttons[next].click();
  }));
  host.addEventListener('click',event=>{
    if(!(event.target as Element).closest('[data-mp-do="save-assignment"]')||!canAssign()||!dirty())return;
    const before=saved.employees.find(e=>e.id===id)?.roleIds??[];
    const previous=new Set(before),nextRoles=new Set(selected);
    const rows=[...new Set([...before,...selected])].filter(roleId=>previous.has(roleId)!==nextRoles.has(roleId)).map(roleId=>({
      label:roleName(roleId),before:previous.has(roleId)?'已分配':'—',after:nextRoles.has(roleId)?'已分配':'—',
    }));
    openMPermissionComparison({
      title:'确认保存更改',summary:`${account.employeeName} · 平台管理角色`,rows,
      save:()=>{
        if(!listStaffLoginAccounts().some(a=>a.employeeId===id))throw Error('员工不存在，请重新打开员工列表。');
        const next=structuredClone(saved),employee=next.employees.find(e=>e.id===id);
        if(employee)employee.roleIds=[...selected];else next.employees.push({id,roleIds:[...selected]});
        saved=saveMState(next,'分配角色',id,['staff','assign']);savedNotice='保存成功';guard();
      },
      onSaved:renderM,
    });
  });
  ensurePanel();guard();
}
