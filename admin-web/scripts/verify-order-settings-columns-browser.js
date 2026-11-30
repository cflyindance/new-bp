// Isolated local profile only.
async (page) => {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const base = new URL('/', page.url()).href;
  const route = base + '#/operations/queue-call/menu-order-limits/other/';
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(base); await page.waitForTimeout(800);
  if (await page.getByRole('button', { name: '登录', exact: true }).count()) {
    await page.getByRole('button', { name: '登录', exact: true }).click(); await page.waitForTimeout(1000);
  }
  if (page.url().includes('onboarding')) {
    await page.getByRole('button', { name: '下一步', exact: true }).click();
    await page.getByRole('button', { name: '下一步', exact: true }).click();
    await page.getByRole('button', { name: '进入系统', exact: true }).click();
  }
  await page.goto(route + 'interval');
  const host = page.locator('[data-order-settings-cards]'); await host.waitFor(); await page.waitForTimeout(400);
  const features={0:2,2:1,3:2,4:2,6:2};
  for(const [feature,count] of Object.entries(features)){
    const table=host.locator(`[data-order-feature="${feature}"] table`);
    assert(JSON.stringify(await table.locator('thead th').allTextContents())===JSON.stringify(['设置项','POS','PayPad','POS GO','eMenu','SDI']),'Matrix headers: '+feature);
    assert(await table.locator('tbody tr').count()===count,'Setting rows: '+feature);
    const matched=await table.evaluate(el=>[...el.querySelectorAll('tbody tr')].every(row=>row.children.length===6&&[...row.querySelectorAll('[data-order-line]')].every(cell=>el.querySelectorAll('thead th')[cell.closest('td').cellIndex].dataset.matrixLine===cell.dataset.orderLine)));
    assert(matched,'Every control belongs to its product line: '+feature);
    assert(await table.locator('tbody th [data-authorization-help]').count()===count,'One explanation per setting: '+feature);
    assert(await table.locator('tbody td [data-authorization-help]').count()===0,'No repeated help in cells');
  }
  assert(await host.locator('[data-module-setting-row-seq="646"]').count()===10,'General auth resource on both setting rows');
  assert(await host.locator('[data-order-card-toggle="3"],[data-order-card-toggle="6"],[data-order-card-toggle="5"]').count()===0,'No extra authorization switches');
  const control=host.locator('[data-order-card-toggle="0"][data-line="pos"]');
  if(await control.isChecked()){await control.focus();await control.press('Space');}
  assert(!await host.locator('[data-order-interval-controls]').first().isVisible(),'Order duration hides');
  assert(!await host.locator('[data-order-setting-row="order-cart"] [data-order-line="pos"] input').first().isVisible(),'Order cart hides');
  await control.focus();await control.press('Space');
  assert(await host.locator('[data-order-card-mode="1"][data-line="pos"][value="blocked"]').isChecked(),'Default cart remains blocked');
  const minute=host.locator('[data-order-duration-part="minutes"][data-line="pos"]');await minute.fill('120');await minute.press('Tab');
  assert(await minute.inputValue()==='120','Minute/second inputs retain unrestricted duration');
  for(const width of [1920,1440,1000]){
    await page.setViewportSize({width,height:1000});
    for(const name of ['订单下单间隔','商品下单间隔','规则授权','可看不可点商品','积分商品规则']){
      await page.getByRole('link',{name,exact:true}).click();await page.waitForTimeout(150);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No page overflow: '+width+' '+name);
      const key={'订单下单间隔':0,'商品下单间隔':2,'规则授权':3,'可看不可点商品':4,'积分商品规则':6}[name];
      const table=host.locator(`[data-order-feature="${key}"] .order-feature-table-scroll`);
      await table.evaluate(el=>el.scrollLeft=el.scrollWidth);
      const head=table.locator('tbody th').first();
      assert(await head.evaluate(el=>Math.abs(el.getBoundingClientRect().left-el.closest('.order-feature-table-scroll').getBoundingClientRect().left)<2),'Setting label stays visible');
      const last=table.locator('thead th').last();
      assert(await last.evaluate(el=>el.getBoundingClientRect().right<=el.closest('.order-feature-table-scroll').getBoundingClientRect().right+1),'SDI reachable');
      const helps=table.locator('tbody th [data-authorization-help]');
      for(let index=0;index<await helps.count();index++){const help=helps.nth(index);await help.focus();
      assert(await help.evaluate(el=>{const tip=el.parentElement.querySelector('[role="tooltip"]').getBoundingClientRect(),anchor=el.getBoundingClientRect();return tip.width>0&&tip.left>=0&&tip.right<=innerWidth&&tip.top>=0&&tip.bottom<=innerHeight&&(tip.bottom<anchor.top||tip.top>anchor.bottom);}),'Help stays visible without covering its button');await help.press('Escape');}
      await table.evaluate(el=>el.scrollLeft=0);
    }
  }
  await page.setViewportSize({width:1920,height:1080});await page.getByRole('link',{name:'规则授权',exact:true}).click();
  const scroll=host.locator('[data-order-feature="3"] .order-feature-table-scroll');
  await scroll.evaluate(el=>{el.style.maxHeight='120px';el.scrollTop=80;});
  assert(await scroll.locator('thead th').nth(1).evaluate(el=>Math.abs(el.getBoundingClientRect().top-el.closest('.order-feature-table-scroll').getBoundingClientRect().top)<2),'Product line headers stay visible during table vertical scrolling');
  await scroll.evaluate(el=>{el.style.maxHeight='';el.scrollTop=0;});
  return 'PASS: five category matrices, column identity, scoped permissions, defaults and dependency, shared help, sticky labels/headers and 1920/1440/1000px';
}
