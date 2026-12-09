import {esc} from './center-editor';
import {renderStaffAuthorizationEmpty} from './center-staff-roles';

export function openStaffRolePermissionPreview(host:HTMLElement,title:string,summary:(category?:string)=>string,trigger:HTMLElement|null):void {
  const dialog=document.createElement('dialog');
  dialog.className='pc-dialog pc-prototype-workspace-modal pc-staff-role-preview';
  dialog.setAttribute('aria-label',title);
  dialog.innerHTML='<div class="pc"><header class="pc-heading"><div class="pc-prototype-modal-heading"><button type="button" aria-label="关闭" data-close>×</button><h2>'+esc(title)+'</h2></div></header><div class="pc-form" data-staff-role-preview>'+(summary()||renderStaffAuthorizationEmpty('暂无已授权权限'))+'</div></div>';
  const area=dialog.querySelector<HTMLElement>('[data-staff-role-preview]')!;
  dialog.querySelector('[data-close]')!.addEventListener('click',()=>dialog.close());
  dialog.addEventListener('keydown',event=>{if(event.key==='Escape')event.stopPropagation();});
  dialog.addEventListener('close',()=>{dialog.remove();if(trigger?.isConnected)trigger.focus();},{once:true});
  dialog.addEventListener('click',event=>event.stopPropagation());
  const updateExpandButtons=()=>{
    const branches=[...area.querySelectorAll('details')];
    area.querySelector<HTMLButtonElement>('[data-role-summary-expand="open"]')?.toggleAttribute('disabled',branches.every(branch=>branch.open));
    area.querySelector<HTMLButtonElement>('[data-role-summary-expand="close"]')?.toggleAttribute('disabled',branches.every(branch=>!branch.open));
  };
  area.addEventListener('click',event=>{
    const button=(event.target as Element).closest<HTMLButtonElement>('[data-role-summary-category],[data-role-summary-expand]');
    if(!button)return;
    if(button.dataset.roleSummaryCategory){
      const scroll=area.querySelector('nav')?.scrollTop??0;
      area.innerHTML=summary(button.dataset.roleSummaryCategory);
      area.querySelector('nav')?.scrollTo(0,scroll);
      area.querySelector<HTMLElement>('[data-role-summary-category][aria-current]')?.focus({preventScroll:true});
    }else{
      area.querySelectorAll('details').forEach(branch=>{branch.open=button.dataset.roleSummaryExpand==='open';});
    }
    updateExpandButtons();
  });
  area.addEventListener('toggle',updateExpandButtons,true);
  updateExpandButtons();
  host.append(dialog);
  dialog.showModal();
}
