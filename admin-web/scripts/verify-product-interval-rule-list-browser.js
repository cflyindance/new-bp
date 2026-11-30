// Isolated local browser only; run from admin-web with playwright-cli.
async(page)=>{
 const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
 page.setDefaultTimeout(20000);
 const base=new URL('/',page.url()).href;
 await page.setViewportSize({width:1920,height:1080});await page.goto(base);
 const login=page.getByRole('button',{name:'登录',exact:true}),next=page.getByRole('button',{name:'下一步',exact:true}),navigation=page.locator('[aria-label="主导航树"]:visible');
 await login.or(next).or(navigation).first().waitFor();
 if(await login.isVisible()){await login.click();await next.or(navigation).first().waitFor();}
 if(await next.isVisible()){await next.click();await next.click();await page.getByRole('button',{name:'进入系统',exact:true}).click();}
 await navigation.waitFor();
 const route=base+'#/operations/queue-call/menu-order-limits/other/product';await page.goto(route);await page.locator('[data-order-settings-cards]').waitFor();
 await page.evaluate(async()=>{
  const picker=await import('/src/config/brand-menu-structure-picker-ui.ts');const form=await import('/src/config/module-settings-form-ui.ts');
  const keys=line=>picker.BRAND_MENU_STRUCTURE_BY_LINE[line].flatMap(g=>g.categories.flatMap(c=>c.dishes.map(d=>picker.dishKey(g.id,c.id,d.id))));
  localStorage.setItem(form.moduleSettingStorageKey('590-menu-order-interval-rules'),JSON.stringify([
   {id:'list-rule-1',intervalSeconds:300,intervalMinutes:5,structureByLine:{kiosk:keys('kiosk').slice(0,2),emenu:keys('emenu').slice(0,1),sdi:[]}},
   {id:'list-rule-2',intervalSeconds:90,intervalMinutes:1.5,structureByLine:{kiosk:keys('kiosk').slice(2,3),emenu:[],sdi:[]}}
  ]));
 });await page.reload();
 const host=page.locator('[data-order-settings-cards]');await host.waitFor();
 const table=host.locator('[data-menu-order-interval-rule-table]');
 assert(JSON.stringify(await table.locator('thead th').allTextContents())===JSON.stringify(['下单间隔','适用产线','适用商品','操作']),'Four independent columns');
 assert(await table.locator('tbody tr[data-rule-id]').count()===2,'Rules are table rows');
 const row=id=>table.locator(`[data-rule-id="${id}"]`);
 assert((await row('list-rule-1').locator('td').nth(0).innerText())==='5 分钟','Duration displayed without repeated field prefix');
 assert((await row('list-rule-1').locator('td').nth(1).innerText()).includes('eMenu'),'Cross-line scope retained');
 const dest='docs/项目文档/assets/product-interval-rule-list-20261130/';
 const shot=async name=>{if(!await page.locator('[role=dialog]:visible').count()){await page.getByRole('link',{name:'商品下单间隔',exact:true}).click();}await page.waitForTimeout(350);await page.screenshot({path:dest+name+'.png',fullPage:true});};
 await shot('list');
 await row('list-rule-1').locator('[data-menu-order-interval-products-view]').click();
 const products=page.locator('[data-menu-order-interval-products-dialog]:visible');
 assert(await products.locator('[data-product-list-rows] tr').count()===3,'Correct selected products only');await shot('products');await products.getByRole('button',{name:'确定',exact:true}).click();
 await row('list-rule-1').locator('[data-menu-order-interval-edit]').click();const editor=page.locator('[data-menu-order-interval-dialog]:visible');
 await editor.locator('[data-menu-order-interval-dialog-minutes]').fill('2');await editor.locator('[data-menu-order-interval-dialog-minutes]').press('Tab');await editor.locator('[data-menu-order-interval-dialog-seconds]').fill('15');await editor.locator('[data-menu-order-interval-dialog-seconds]').press('Tab');await shot('edit');
 await editor.locator('[data-menu-order-interval-dialog-close]').click();assert((await row('list-rule-1').locator('td').first().innerText())==='5 分钟','Cancel edit retains rule');
 await row('list-rule-1').locator('[data-menu-order-interval-edit]').click();await editor.locator('[data-menu-order-interval-dialog-minutes]').fill('2');await editor.locator('[data-menu-order-interval-dialog-minutes]').press('Tab');await editor.locator('[data-menu-order-interval-dialog-save]').click();
 assert(await table.count()===1 && (await row('list-rule-1').locator('td').first().innerText())==='2 分钟','Edit rerenders the table');
 await row('list-rule-2').locator('[data-menu-order-interval-remove]').click();const remove=page.locator('[data-menu-order-interval-delete-dialog]:visible');await shot('delete');await remove.locator('[data-menu-order-interval-delete-cancel]').click();assert(await row('list-rule-2').count()===1,'Cancel delete retains rule');
 await row('list-rule-2').locator('[data-menu-order-interval-remove]').click();await remove.locator('[data-menu-order-interval-delete-confirm]').click();assert(await table.locator('tbody tr[data-rule-id]').count()===1,'Delete rerenders table');
 await host.locator('[data-page-save-commit]').click();await page.getByRole('dialog',{name:'确认变更',exact:true}).getByRole('button',{name:'确认下发',exact:true}).click();await page.waitForTimeout(700);await page.reload();await host.waitFor();assert(await row('list-rule-2').count()===0 && (await row('list-rule-1').locator('td').first().innerText())==='2 分钟','Saved list survives reload');
 await page.setViewportSize({width:1000,height:900});await page.getByRole('link',{name:'商品下单间隔',exact:true}).click();await shot('narrow');assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No page horizontal overflow');
 await row('list-rule-1').locator('[data-menu-order-interval-remove]').click();await remove.locator('[data-menu-order-interval-delete-confirm]').click();assert(await table.locator('thead th').count()===4 && (await table.innerText()).includes('暂无商品下单间隔规则'),'Empty list retains headers');await page.setViewportSize({width:1920,height:1080});await shot('empty');
 await host.locator('[data-menu-order-interval-add]').click();assert(await editor.isVisible(),'Add remains available from empty table');await editor.locator('[data-menu-order-interval-dialog-close]').click();
 // Dependent placeholders explain why controls are unavailable, without changing values.
 await page.getByRole('link',{name:'订单下单间隔',exact:true}).click();
 const enabled=host.locator('[data-order-card-toggle="0"][data-line="pos"]');
 await enabled.setChecked(true);
 const minute=host.locator('[data-order-duration-part="minutes"][data-line="pos"]');
 await minute.fill('2');await minute.press('Tab');
 const allowed=host.locator('[data-order-card-mode="1"][data-line="pos"][value="allowed"]');await allowed.check();
 await enabled.setChecked(false);
 const reason=host.locator('[data-order-setting-row="order-cart"] [data-order-line="pos"] .order-setting-empty-trigger');
 const checkTip=async(button,text)=>{
  assert(await button.innerText()==='—','Unavailable cell stays concise');
  const tooltip=button.locator('..').locator('[role="tooltip"]');
  await button.hover();assert(await tooltip.isVisible() && await tooltip.innerText()===text,'Hover explains dependency');
  await page.mouse.move(0,0);await button.focus();assert(await tooltip.isVisible(),'Keyboard focus explains dependency');
  assert(await tooltip.evaluate(el=>{const r=el.getBoundingClientRect();return r.width>0&&r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight;}),'Tooltip fits viewport');
  await button.press('Escape');assert(!await tooltip.isVisible(),'Escape dismisses explanation');
 };
 await checkTip(reason,'请先开启订单下单时间间隔');
 await reason.blur();await reason.focus();await page.screenshot({path:dest+'dependency.png',fullPage:true});await reason.press('Escape');
 await enabled.setChecked(true);assert(await minute.inputValue()==='2' && await allowed.isChecked(),'Re-enabling restores interval and cart values');
 assert(!await reason.isVisible(),'Available controls remove placeholder from focus order');
 await page.getByRole('link',{name:'规则授权',exact:true}).click();
 await host.locator('[data-order-feature="3"] [data-rule-hit-password-auth-field="authorizationScope"][data-line="pos"][value="unsupported"]').check();
 await checkTip(host.locator('[data-order-feature="3"] [data-order-setting-row="validity"] [data-order-line="pos"] .order-setting-empty-trigger'),'请先选择逐条规则授权或合并授权');
 await page.getByRole('link',{name:'可看不可点商品',exact:true}).click();
 await host.locator('[data-order-viewonly-direct][data-line="pos"][value="direct"]').check();
 await checkTip(host.locator('[data-order-setting-row="view-validity"] [data-order-line="pos"] .order-setting-empty-trigger'),'当前允许直接加购，无需设置授权有效范围');
 await page.getByRole('link',{name:'积分商品规则',exact:true}).click();
 await host.locator('[data-order-card-toggle="7"][data-line="pos"]').setChecked(false);
 await checkTip(host.locator('[data-order-setting-row="points-validity"] [data-order-line="pos"] .order-setting-empty-trigger'),'请先允许仅含积分商品的订单下单');
 await page.setViewportSize({width:1000,height:900});await page.getByRole('link',{name:'订单下单间隔',exact:true}).click();await enabled.setChecked(false);
 await checkTip(reason,'请先开启订单下单时间间隔');
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Dependency tooltip does not overflow page');
 return 'PASS: rule list columns, product scope/view, edit cancel/save, delete cancel/confirm, empty/add, persistence, dependency hover/focus/Escape/value restoration and 1000px';
}
