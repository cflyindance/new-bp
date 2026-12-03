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

 const order=host.locator('[data-order-allow-cart="1"][data-line="pos"]'),product=host.locator('[data-order-allow-cart="2"][data-line="pos"]'),direct=host.locator('[data-order-viewonly-direct][data-line="pos"]');
 assert(await host.locator('[data-order-allow-cart]').count()===10,'Two five-line switch sets');
 assert(await host.locator('[data-order-card-mode="1"],[data-order-card-mode="2"],input[type=radio][data-order-viewonly-direct]').count()===0,'Binary radios replaced');
 const interval=host.locator('[data-order-card-toggle="0"][data-line="pos"]');await interval.setChecked(true);
 assert(!await order.isChecked() && !await product.isChecked(),'First configuration defaults blocked');
 await order.focus();await order.press('Space');assert(await order.isChecked(),'Keyboard toggle allows cart');
 assert((await order.locator('..').innerText()).includes('允许加购')&&!await product.isChecked(),'Status text and product isolation');
 assert(!await host.locator('[data-order-allow-cart="1"][data-line="paypad"]').isChecked(),'Other line unchanged');
 await interval.setChecked(false);assert(!await order.isVisible(),'Parent off hides cart');await interval.setChecked(true);assert(await order.isChecked(),'Parent restore retains value');
 const dest='docs/项目文档/assets/order-binary-switches-20261203/';await page.screenshot({path:dest+'order.png',fullPage:true});
 await page.getByRole('link',{name:'商品下单间隔',exact:true}).click();await product.check();await page.waitForTimeout(200);await page.screenshot({path:dest+'product.png',fullPage:true});
 await page.getByRole('link',{name:'可看不可点商品',exact:true}).click();
 await direct.uncheck();const validity=host.locator('[data-order-viewonly-validity][data-line="pos"][value="order"]');await validity.check();
 await direct.check();assert(!await validity.isVisible()&&(await direct.locator('..').innerText()).includes('允许直接加购'),'Direct cart hides authorization');
 await direct.uncheck();assert(await validity.isVisible()&&await validity.isChecked(),'Authorization restores saved choice');
 await page.waitForTimeout(200);await page.screenshot({path:dest+'viewonly.png',fullPage:true});
 await host.locator('[data-page-save-commit]').click();const confirm=page.getByRole('dialog',{name:'确认变更',exact:true});await confirm.waitFor();await confirm.getByRole('button',{name:'确认下发',exact:true}).click();await page.waitForTimeout(500);await page.reload();await host.waitFor();
 assert(await order.isChecked()&&await product.isChecked()&&!await direct.isChecked(),'Save and reload retains binary values');
 await page.setViewportSize({width:1000,height:900});await page.getByRole('link',{name:'可看不可点商品',exact:true}).click();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Narrow page does not overflow');
 return 'PASS: defaults, keyboard, status, line/scene isolation, dependencies, authorization retention, save/reload and 1000px';
}
