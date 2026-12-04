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


 const feature=host.locator('[data-order-feature="4"]');
 await page.getByRole('link',{name:'可看不可点商品',exact:true}).click();
 const cart=feature.locator('[data-order-viewonly-direct][data-line="pos"]'),operation=feature.locator('[data-order-viewonly-validity][data-line="pos"][value="round"]'),order=feature.locator('[data-order-viewonly-validity][data-line="pos"][value="order"]');
 assert(!await cart.isChecked()&&!await operation.isVisible(),'Default blocks cart and authorization');
 assert(await feature.locator('[data-order-viewonly-validity][value="unsupported"]').count()===0,'No unsupported option');
 const legacy=await page.evaluate(async()=>{
  const form=await import('/src/config/module-settings-form-ui.ts'),rules=await import('/src/config/module-settings-viewonly-dish-rules-ui.ts');
  const fields=['595-viewonly-dish-rules-lines','596-viewonly-dish-rules-lines','596-viewonly-dish-auth-validity-by-line'];const previous=fields.map(id=>form.readModuleSettingJson(id,null));
  form.writeModuleSettingJson(fields[0],['pos']);form.writeModuleSettingJson(fields[1],[]);form.writeModuleSettingJson(fields[2],{pos:'order'});
  const result=rules.readViewonlyDishAuthorizationValidity().pos==='round'&&rules.resolveViewonlyDishBehavior(true,false)==='authorize'&&rules.resolveViewonlyDishBehavior(false,true)==='blocked';
  form.writeModuleSettingJson(fields[1],['pos']);form.writeModuleSettingJson(fields[2],{pos:'operation'});
  if(rules.readViewonlyDishAuthorizationValidity().pos!=='round')throw Error('Legacy operation maps to round');
  fields.forEach((id,i)=>form.writeModuleSettingJson(id,previous[i]));return result;
 });assert(legacy,'Legacy direct config falls back to round and closed always blocks');
 await cart.check();assert(await operation.isVisible()&&await operation.isChecked(),'Enable defaults round');
 await order.check();await cart.uncheck();assert(!await order.isVisible(),'Disabled hides authorization');
 await operation.dispatchEvent('change');await cart.check();assert(await order.isChecked(),'Hidden events ignored and order choice restored');
 assert(!await feature.locator('[data-order-viewonly-direct][data-line="paypad"]').isChecked(),'Lines independent');
 await page.screenshot({path:'docs/项目文档/assets/viewonly-cart-authorization-20261204.png',fullPage:true});
 await host.locator('[data-page-save-commit]').click();const confirm=page.getByRole('dialog',{name:'确认变更',exact:true});await confirm.waitFor();await confirm.getByRole('button',{name:'确认下发',exact:true}).click();await page.waitForTimeout(500);await page.reload();await host.waitFor();await page.getByRole('link',{name:'可看不可点商品',exact:true}).click();assert(await cart.isChecked()&&await order.isChecked(),'Save/reload');
 await cart.uncheck();await host.locator('[data-page-save-commit]').click();await confirm.waitFor();await confirm.getByRole('button',{name:'确认下发',exact:true}).click();await page.waitForTimeout(500);await page.reload();await host.waitFor();await page.getByRole('link',{name:'可看不可点商品',exact:true}).click();assert(!await cart.isChecked()&&!await order.isVisible(),'Disabled persists');await cart.check();assert(await order.isChecked(),'Re-enable restores validity after reload');
 await operation.check();await host.locator('[data-page-save-commit]').click();await confirm.waitFor();await confirm.getByRole('button',{name:'确认下发',exact:true}).click();await page.waitForTimeout(500);await page.reload();await host.waitFor();await page.getByRole('link',{name:'可看不可点商品',exact:true}).click();assert(await operation.isChecked(),'Round persists after reload');
 const stored=await page.evaluate(async()=>{const m=await import('/src/config/module-settings-viewonly-dish-rules-ui.ts');return m.readViewonlyDishAuthorizationValidity().pos});assert(stored==='round','Canonical round value');
 await page.getByRole('link',{name:'商品下单间隔',exact:true}).click();assert((await host.locator('[data-order-setting-row="product-cart"] th').innerText()).includes('加购策略'),'Product policy label');await page.screenshot({path:'docs/项目文档/assets/product-interval-module-20261203.png',fullPage:true});
 return 'PASS: round config persistence, legacy operation migration, blocked access, mandatory authorization, legacy default, hidden-event guard, line isolation and save/reload';
}
