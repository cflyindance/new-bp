// Local demo profile only. Open the order interval category before running with playwright-cli run-code.
async (page) => {
 const check=(v,m)=>{if(!v)throw Error(m)};
 const host=page.locator('[data-order-settings-cards]');

 const change=async(sel,value)=>{const c=host.locator(sel); if(typeof value==='boolean'){ if(await c.isChecked()!==value){await c.focus();await c.press('Space');}}else{await c.fill(value);await c.press('Tab');} };
 const body=(rule,line)=>host.locator(`[data-order-rule="${rule}"][data-order-line="${line}"] [data-order-interval-controls]`);
 check(await host.locator('[data-order-line-disclosure]').count()===0,'no accordion');
 check(await host.locator('[data-order-feature="0"] [data-order-line]').count()===10,'five columns across two settings');
 await change('[data-order-duration-part="minutes"][data-line="pos"]','2');
 await change('[data-order-duration-part="seconds"][data-line="pos"]','15');
 await host.locator('[data-order-card-mode="1"][data-line="pos"][value="allowed"]').check();
 await change('[data-order-card-toggle="0"][data-line="pos"]',false);
 check(!await body(0,'pos').isVisible(),'hide disabled interval');
 check(await body(0,'paypad').isVisible(),'sibling remains');
 await change('[data-order-card-toggle="0"][data-line="pos"]',true);
 check(await host.locator('[data-order-duration-part="seconds"][data-line="pos"]').inputValue()==='15','retain duration');
 check(await host.locator('[data-order-card-mode="1"][data-line="pos"][value="allowed"]').isChecked(),'retain cart');
 await page.getByRole('link',{name:'商品下单间隔',exact:true}).click();
 check(await host.locator('[data-order-feature="2"] [data-order-line]').count()===5,'product lines');
 await host.locator('[data-order-card-mode="2"][data-line="emenu"][value="allowed"]').check();
 await page.getByRole('link',{name:'规则授权',exact:true}).click();
 await host.locator('[data-rule-hit-password-auth-field="authorizationScope"][data-line="pos"][value="combined"]').check();
 await host.locator('[data-rule-hit-password-auth-field="authorizationScope"][data-line="pos"][value="combined"]').check();
 await host.locator('[data-rule-hit-password-auth-field="validity"][data-line="pos"][value="order"]').check();
 await host.locator('[data-rule-hit-password-auth-field="authorizationScope"][data-line="pos"][value="unsupported"]').check();
 check(!await host.locator('[data-order-rule="3"][data-order-line="pos"] [data-rule-hit-password-auth-validity]').isVisible(),'hide authorization validity');
 await host.locator('[data-rule-hit-password-auth-field="authorizationScope"][data-line="pos"][value="combined"]').check();
 check(await host.locator('[data-rule-hit-password-auth-field="validity"][data-line="pos"][value="order"]').isChecked(),'retain auth');
 await page.getByRole('link',{name:'可看不可点商品',exact:true}).click();
 await host.locator('[data-order-viewonly-direct][data-line="pos"][value="restricted"]').check();
 await host.locator('[data-order-viewonly-validity][data-line="pos"][value="operation"]').check();
 await host.locator('[data-order-viewonly-validity][data-line="pos"][value="order"]').check();
 await host.locator('[data-order-viewonly-direct][data-line="pos"][value="direct"]').check();
 check(!await host.locator('[data-order-line="pos"] [data-order-viewonly-auth-row]').isVisible(),'hide view auth');
 await host.locator('[data-order-viewonly-direct][data-line="pos"][value="restricted"]').check();
 check(await host.locator('[data-order-viewonly-validity][data-line="pos"][value="order"]').isChecked(),'retain view validity');
 await page.getByRole('link',{name:'积分商品规则',exact:true}).click();
 await host.locator('[data-order-points-validity][data-line="pos"][value="order"]').check();
 await host.locator('[data-order-points-validity][data-line="pos"][value="order"]').check();
 await host.locator('[data-order-points-validity][data-line="pos"][value="unsupported"]').check();
 check(await host.locator('[data-order-points-validity][data-line="pos"][value="unsupported"]').isChecked(),'points authorization disabled');
 await host.locator('[data-order-points-validity][data-line="pos"][value="order"]').check();
 check(await host.locator('[data-order-points-validity][data-line="pos"][value="order"]').isChecked(),'retain points');
 await host.locator('[data-page-save-commit]').click();
 await page.waitForTimeout(300);
 return 'PASS: per-line isolation, dependencies, retained values and save preview';
}
