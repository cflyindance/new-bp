import {esc} from './center-editor';

export function permissionFilter(id:string,label:string,value:string,options:readonly (readonly [string,string])[]):string {
  const active=options.find(([key])=>key===value)?.[1];
  return `<button type="button" class="pc-picker-filter" popovertarget="${id}" aria-label="${esc(label)}">${esc(active&&!['','all'].includes(value)?label+' · '+active:label)}</button><div id="${id}" class="pc-picker-options pc-picker-radio" popover="auto">${options.map(([key,text])=>`<button type="button" data-permission-filter="${id}" data-value="${esc(key)}" aria-pressed="${key===value}">${esc(text)}</button>`).join('')}</div>`;
}
export function bindPermissionFilters(root:HTMLElement,change:(id:string,value:string)=>void):void {
  root.querySelectorAll<HTMLButtonElement>('[data-permission-filter]').forEach(button=>{
    button.onclick=()=>{
      const id=button.dataset.permissionFilter!;
      change(id,button.dataset.value??'');
      root.querySelector<HTMLElement>('[popovertarget="'+CSS.escape(id)+'"]')?.focus();
    };
  });
}
