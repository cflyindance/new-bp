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



 await page.getByRole('link',{name:'商品下单间隔',exact:true}).click();
 const module=host.locator('.order-product-module'),dialog=page.locator('[data-menu-order-interval-dialog]');
 await module.locator('[data-menu-order-interval-add]').click();await dialog.waitFor({state:'visible'});
 const picker=dialog.locator('[data-brand-menu-structure-picker]');
 const expected=['POS','PayPad','POS GO','eMenu','SDI'];
 const labels=await picker.locator('[data-brand-menu-line-select]').evaluateAll(nodes=>nodes.map(node=>node.textContent.trim().replace(/\s*0$/,'')));
 assert(labels.every((text,i)=>text===expected[i])&&labels.length===5,'Five lines in order');
 const selectedKeys={};
 for(const line of ['pos','paypad','pos-go','emenu','sdi']){
  await picker.locator('[data-brand-menu-line-select="'+line+'"]').click();
  selectedKeys[line]=await picker.locator('[data-brand-menu-col="dish"] input[type="checkbox"]').first().getAttribute('data-brand-menu-enable');
  await picker.locator('[data-brand-menu-col="dish"] input[type="checkbox"]').first().check();
 }
 await picker.locator('[data-brand-menu-line-select="pos"]').click();assert(await picker.locator('[data-brand-menu-col="dish"] input').first().isChecked(),'Cross-line selection retained');
 await dialog.locator('[data-menu-order-interval-dialog-save]').click();await dialog.waitFor({state:'hidden'});
 const row=module.locator('[data-menu-order-interval-rule-row]').first();assert((await row.innerText()).includes('POS GO'),'List includes new lines');
 await host.locator('[data-page-save-commit]').click();const confirm=page.getByRole('dialog',{name:'确认变更',exact:true});await confirm.waitFor();await confirm.getByRole('button',{name:'确认下发',exact:true}).click();await page.waitForTimeout(500);await page.reload();await host.waitFor();await page.getByRole('link',{name:'商品下单间隔',exact:true}).click();
 await module.locator('[data-menu-order-interval-rule-row] [data-menu-order-interval-edit]').first().click();await dialog.waitFor({state:'visible'});
 for(const line of ['pos','paypad','pos-go','emenu','sdi']){await picker.locator('[data-brand-menu-line-select="'+line+'"]').click();assert(await picker.locator('[data-brand-menu-col="dish"] input').first().isChecked(),'Saved selection retained for '+line);}
 assert(await picker.locator('[data-brand-menu-line-select]').count()===5,'Scope survives reopening');
 await page.screenshot({path:'docs/项目文档/assets/product-interval-picker-lines-20261203.png',fullPage:true});
 await dialog.locator('[data-menu-order-interval-dialog-close]').click();
 await module.locator('[data-menu-order-interval-add]').click();await dialog.waitFor({state:'visible'});
 for(const line of ['pos','paypad','pos-go','emenu','sdi']){await picker.locator('[data-brand-menu-line-select="'+line+'"]').click();assert(await picker.locator('[data-brand-menu-enable="'+selectedKeys[line]+'"]').count()===0,'Occupied product filtered for '+line);}
 await dialog.locator('[data-menu-order-interval-dialog-close]').click();
 const defaults=await page.evaluate(async()=>{const m=await import('/src/config/brand-menu-structure-picker-ui.ts');const el=document.createElement('div');el.innerHTML=m.renderBrandMenuStructurePickerHtml([],undefined,undefined,{enableLines:true});return el.querySelectorAll('[data-brand-menu-line-select]').length});assert(defaults===3,'Other picker default unchanged');
 return 'PASS: five-line selection, cross-line retention, save/reload, conflict scope reopening and default picker isolation';
}
