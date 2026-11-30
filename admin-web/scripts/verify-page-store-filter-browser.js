// Run in an isolated local browser context; never writes production data.
async(page)=>{
 const assert=(ok,message)=>{if(!ok)throw Error(message)};
 page.setDefaultTimeout(20000);
 const base=new URL('/',page.url()).href;
 await page.setViewportSize({width:1440,height:1000});await page.goto(base);
 const login=page.getByRole('button',{name:'登录',exact:true}),next=page.getByRole('button',{name:'下一步',exact:true}),navigation=page.locator('[aria-label="主导航树"]:visible');
 await login.or(next).or(navigation).first().waitFor();
 if(await login.isVisible()){await login.click();await next.or(navigation).first().waitFor();}
 if(await next.isVisible()){await next.click();await next.click();await page.getByRole('button',{name:'进入系统',exact:true}).click();}
 await navigation.waitFor();
 await page.goto(base+'#/operations/queue-call/menu-order-limits/other/interval');
 const host=page.locator('[data-order-settings-cards]');await host.waitFor();

 const result=[];
 const routes=[
 ['order','/operations/queue-call/menu-order-limits/other/interval'],['profile','/stores/profile'],['hours','/stores/hours'],['settings','/stores/settings'],
 ['team-settings','/team/settings'],['finance-settings','/finance/settings'],['deployment','/settings/deployment-log'],
 ['payments','/finance/register-audit/payments'],['cash-drawer','/finance/register-audit/cash-drawer'],['clock','/team/clock-in'],
 ['shifts','/team/shift-scheduling'],['employees','/team/roles-employees'],['payroll','/team/payroll-report'],['payroll-schedule','/team/payroll-report/schedule-settings'],['payroll-declarations','/team/payroll-report/declaration-settings']
 ];
 const dest='docs/项目文档/assets/page-store-filter-20261130/';
 const inspect=async(name,path)=>{
  await page.goto(base+'#'+path);await page.waitForTimeout(500);
  const selects=page.locator('main [data-page-store-filter] select:visible');
  const metrics=await selects.evaluateAll(elements=>elements.map(el=>{const control=getComputedStyle(el).clipPath!=='none' ? el.closest('[data-page-store-filter]').querySelector('[aria-haspopup="listbox"]') : el;const r=control.getBoundingClientRect(),s=getComputedStyle(control);return {id:el.id,attribute:el.getAttribute('data-enterprise-hw-filter'),width:r.width,height:r.height,radius:s.borderRadius,value:el.value,options:el.options.length,left:r.left,right:r.right,position:s.position,clip:s.clipPath};}));
  assert(metrics.length>0,'Expected store filter '+name);result.push({name,path,metrics,missing:metrics.length?undefined:(await page.locator('main').innerText()).slice(0,120)});
  for(const item of metrics)assert(item.height===48 && item.radius==='12px' && Math.abs(item.width-240)<1,'Shared store style '+name+' '+JSON.stringify(item));
  if(metrics.length)await page.screenshot({path:dest+name+'.png',fullPage:true});
  if(name==='payroll' && await page.locator('.payroll-workspace-active').count()){
   const trigger=page.locator('#payroll-store-trigger');await trigger.click();const popup=page.locator('#payroll-store-picker');await popup.waitFor({state:'visible'});
   assert(await popup.evaluate(el=>{const r=el.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth;}),'Searchable store popup stays inside viewport');
   await page.locator('#payroll-store-search').fill('上海');assert(await page.locator('#payroll-store-search').inputValue()==='上海','Store popup keeps search');
   await page.screenshot({path:dest+'payroll-search.png',fullPage:true});await trigger.click();
  }
 };
 for(const [name,path] of routes)await inspect(name,path);
 await page.evaluate(async()=>{(await import('/src/shell/app-shell-mode.ts')).enterMPlatformShell();});
 await inspect('m-hardware','/m-platform/hardware/devices');
 await inspect('m-device-activity','/m-platform/merchants/device-activity');
 const services=await page.evaluate(async()=>{const store=await import('/src/config/enterprise-merchant-store.ts');const routes=await import('/src/config/enterprise-merchant-scope.ts');return routes.merchantDetailHref(store.getMerchants()[0].merchantId,'services').slice(1);});
 await inspect('m-services',services);
 for(const [name,path] of [['m-hardware','/m-platform/hardware/devices'],['m-device-activity','/m-platform/merchants/device-activity']]){await page.setViewportSize({width:1000,height:900});await inspect(name+'-narrow',path);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No M page overflow');}
 await page.evaluate(async()=>{(await import('/src/shell/app-shell-mode.ts')).exitMPlatformShell();});
 for(const [name,path] of [routes[0],routes[6],routes[7],routes[11],routes[12]]){await page.setViewportSize({width:1000,height:900});await inspect(name+'-narrow',path);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No B page overflow '+name);}
 await page.setViewportSize({width:1440,height:1000});
 await page.goto(base+'#/finance/register-audit/payments');await page.locator('#register-audit-store-filter').waitFor();
 const store=page.locator('#register-audit-store-filter'),oldValue=await store.inputValue();const target=await store.locator('option').evaluateAll((options,current)=>options.find(option=>option.value&&option.value!==current).value,oldValue);
 await store.selectOption(target);await page.waitForTimeout(500);assert(await page.locator('#register-audit-store-filter').inputValue()===target,'Store filter change still applies');
 await page.locator('#register-audit-store-filter').selectOption(oldValue);await page.waitForTimeout(300);
 await page.goto(base+'#/operations/queue-call/menu-order-limits/other/interval');await page.locator('[data-order-settings-cards]').waitFor();await page.waitForTimeout(300);
 await page.locator('[data-order-card-toggle="0"][data-line="pos"]').setChecked(true);
 const minute=page.locator('[data-order-duration-part="minutes"][data-line="pos"]');await minute.fill('12');await minute.press('Tab');
 const picker=page.locator('#page-store-picker-select'),previous=await picker.inputValue();const another=await picker.locator('option').evaluateAll((options,current)=>options.find(option=>option.value&&option.value!==current).value,previous);
 assert(await page.evaluate(async()=>(await import('/src/config/page-save-registry.ts')).isPageSavePending('/operations/queue-call/menu-order-limits/other')),'Order draft is pending before changing stores');await picker.selectOption(another);const confirm=page.locator('#app-confirm-dialog [data-app-confirm-panel]');await confirm.waitFor();await confirm.getByRole('button',{name:'取消',exact:true}).click();
 assert(await picker.inputValue()===previous && await minute.inputValue()==='12','Cancel store change keeps selection and unsaved values');

 return result;
}
