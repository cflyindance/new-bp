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


 const points=host.locator('[data-order-feature="6"]');
 assert(JSON.stringify(await points.locator('[data-matrix-line]').allTextContents())===JSON.stringify(['Kiosk','OO','eMenu','SDI']),'Points four lines');
 assert(JSON.stringify(await host.locator('[data-order-feature="0"] [data-matrix-line]').allTextContents())===JSON.stringify(['POS','PayPad','POS GO','eMenu','SDI']),'Other categories unchanged');
 await page.getByRole('link',{name:'积分商品规则',exact:true}).click();
 const kiosk=points.locator('[data-order-card-toggle="7"][data-line="kiosk"]'),oo=points.locator('[data-order-card-toggle="7"][data-line="online-order"]');
 assert(!await kiosk.isChecked()&&!await oo.isChecked(),'Defaults blocked');
 await kiosk.check();const validity=points.locator('[data-order-points-validity][data-line="kiosk"][value="order"]');await validity.check();
 assert(!await oo.isChecked(),'Isolation');await kiosk.uncheck();assert(!await validity.isVisible(),'Hide dependent');await kiosk.check();assert(await validity.isChecked(),'Retention');
 await oo.check();await points.locator('[data-order-points-validity][data-line="online-order"][value="operation"]').check();
 await host.locator('[data-page-save-commit]').click();const confirm=page.getByRole('dialog',{name:'确认变更',exact:true});await confirm.waitFor();assert((await confirm.innerText()).includes('Kiosk'),'Confirmation label');
 await confirm.getByRole('button',{name:'确认下发',exact:true}).click();await page.waitForTimeout(500);await page.reload();await host.waitFor();
 await page.getByRole('link',{name:'积分商品规则',exact:true}).click();assert(await kiosk.isChecked()&&await oo.isChecked()&&await validity.isChecked(),'Save reload');
 await page.screenshot({path:'docs/项目文档/assets/points-product-lines-20261203.png',fullPage:true});
 await page.setViewportSize({width:1000,height:900});assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No page overflow');
 return 'PASS: four-line scope, defaults, isolation, authorization retention, save/reload and narrow layout';
}
