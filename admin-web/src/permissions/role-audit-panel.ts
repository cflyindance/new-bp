import {bindPermissionAudit} from './permission-audit-ui';
import type {AuditType} from './permission-audit-domain';
import {esc} from './center-editor';
import './role-audit-panel.css';

/** Read-only role-scoped records. Opening/filtering never changes the list route. */
export function openRoleAuditPanel(type:AuditType,roleId:string,roleName:string,trigger:HTMLElement):void {
  const dialog=document.createElement('dialog');
  const titleId='role-audit-'+crypto.randomUUID();
  dialog.className='pc-dialog role-audit-panel';
  dialog.setAttribute('aria-labelledby',titleId);
  dialog.innerHTML=`<div class="pc"><header class="role-audit-heading"><h2 id="${titleId}">${esc(roleName)} · 变更记录</h2><form method="dialog"><button type="submit" aria-label="关闭变更记录" title="关闭" data-role-audit-close>×</button></form></header><div data-role-audit-body></div></div>`;
  const details=new Set<HTMLDialogElement>();
  const close=()=>dialog.close();
  dialog.addEventListener('close',()=>{window.removeEventListener('hashchange',close);dialog.remove();details.forEach(detail=>detail.close());if(trigger.isConnected)trigger.focus();},{once:true});
  bindPermissionAudit(dialog.querySelector<HTMLElement>('[data-role-audit-body]')!,undefined,{type,roleId,onDetailOpen:detail=>{details.add(detail);detail.addEventListener('close',()=>details.delete(detail),{once:true});}});
  document.body.append(dialog);
  window.addEventListener('hashchange',close,{once:true});
  dialog.showModal();
}
