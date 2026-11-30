// Run in an isolated local profile using playwright-cli run-code.
async (page) => {
  const assert = (value, message) => { if (!value) throw Error(message); };
  const base = new URL('/', page.url()).href;
  await page.setViewportSize({width:1440,height:1000});
  await page.goto(base); await page.waitForTimeout(800);
  if (await page.getByRole('button',{name:'登录',exact:true}).count()) {
    await page.getByRole('button',{name:'登录',exact:true}).click(); await page.waitForTimeout(1000);
  }
  if (page.url().includes('onboarding')) {
    await page.getByRole('button',{name:'下一步',exact:true}).click();
    await page.getByRole('button',{name:'下一步',exact:true}).click();
    await page.getByRole('button',{name:'进入系统',exact:true}).click();
  }
  await page.goto(base+'#/operations/queue-call/menu-order-limits/other/interval');
  const host=page.locator('[data-order-settings-cards]'); await host.waitFor();
  const expected={0:['产线','启用','最小间隔','间隔内加购'],2:['产线','加购策略'],3:['产线','授权范围','授权有效范围'],4:['产线','加购方式','授权有效范围'],6:['产线','兑换授权有效范围','仅含积分商品的订单']};
  for (const [feature, names] of Object.entries(expected)) {
    const table=host.locator(`[data-order-feature="${feature}"] table`);
    assert(await table.count()===1,'Semantic table for feature '+feature);
    const headers=await table.locator('thead th').evaluateAll(els=>els.map(el=>el.cloneNode(true)).map(el=>{el.querySelectorAll('button,[role="tooltip"]').forEach(x=>x.remove());return el.textContent.trim();}));
    assert(JSON.stringify(headers)===JSON.stringify(names),'Independent column headers for '+feature+': '+headers);
    assert(await table.locator('tbody > tr').count()===5,'Five product-line rows for '+feature);
    const aligned=await table.evaluate(el=>{
      const headers=[...el.querySelectorAll('thead th')].map(x=>x.getBoundingClientRect().left);
      return [...el.querySelectorAll('tbody tr')].every(row=>row.children.length===headers.length && [...row.children].every((cell,i)=>Math.abs(cell.getBoundingClientRect().left-headers[i])<1));
    });
    assert(aligned,'Every setting remains under its header: '+feature);
  }
  const order=host.locator('[data-order-feature="0"] [data-order-line="pos"]');
  const toggle=order.locator('[data-order-card-toggle="0"]');
  const setEnabled=async value=>{if(await toggle.isChecked()!==value){await toggle.focus();await toggle.press('Space');}};
  await setEnabled(true);
  await order.locator('[data-order-duration-part="minutes"]').fill('120');
  await order.locator('[data-order-duration-part="minutes"]').press('Tab');
  await order.locator('[data-order-card-mode="1"][value="allowed"]').check();
  await setEnabled(false);
  assert(await order.locator('.order-setting-empty:visible').count()===2,'Unavailable duration and cart show two placeholders');
  assert(await order.locator('td').count()===3,'Disabled parent keeps all cells');
  assert(!await order.locator('[data-order-duration-part="minutes"]').isVisible(),'Disabled duration is not editable');
  await setEnabled(true);
  assert(await order.locator('[data-order-duration-part="minutes"]').inputValue()==='120','Duration retained without a maximum');
  assert(await order.locator('[data-order-card-mode="1"][value="allowed"]').isChecked(),'Cart strategy retained');
  await page.getByRole('link',{name:'规则授权',exact:true}).click();
  const auth=host.locator('[data-order-feature="3"] [data-order-line="pos"]');
  await auth.locator('[data-rule-hit-password-auth-field="authorizationScope"][value="unsupported"]').check();
  assert(await auth.locator('.order-setting-empty:visible').count()===1,'Unsupported authorization has validity placeholder');
  await auth.locator('[data-rule-hit-password-auth-field="authorizationScope"][value="combined"]').check();
  assert(!await auth.locator('.order-setting-empty').isVisible(),'Supported authorization replaces placeholder with controls');
  assert(await host.locator('[data-order-feature="3"] [data-authorization-help]').count()===1,'Field explanation appears once in header');
  await page.getByRole('link',{name:'可看不可点商品',exact:true}).click();
  const view=host.locator('[data-order-viewonly-card][data-order-line="pos"]');
  await view.locator('[data-order-viewonly-direct][value="direct"]').check();
  assert(await view.locator('.order-setting-empty:visible').count()===1,'Direct cart keeps validity cell with placeholder');
  for (const width of [1440,1000]) {
    await page.setViewportSize({width,height:1000});
    for (const category of ['订单下单间隔','商品下单间隔','规则授权','可看不可点商品','积分商品规则']) {
      await page.getByRole('link',{name:category,exact:true}).click(); await page.waitForTimeout(100);
      const section = category === '规则授权' ? '3' : category === '可看不可点商品' ? '4' : category === '积分商品规则' ? '6' : null;
      if (section) {
        const help = host.locator(`[data-order-feature="${section}"] [data-authorization-help]`).first();
        await help.scrollIntoViewIfNeeded(); await help.focus();
        assert(await help.evaluate(el=>{const tip=el.parentElement.querySelector('[role="tooltip"]').getBoundingClientRect(), clip=el.closest('.order-feature-table-scroll').getBoundingClientRect();return tip.width>0&&tip.left>=clip.left&&tip.right<=clip.right;}),'Help is fully visible inside table: '+category);
        await help.press('Escape');
      }
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`No page overflow at ${width}: ${category}`);
    }
    const scrollable=host.locator('[data-order-feature="3"] .order-feature-table-scroll');
    await scrollable.evaluate(el=>{el.scrollLeft=el.scrollWidth;});
    const lastCell=host.locator('[data-order-feature="3"] tbody tr').first().locator('td').last();
    assert(await scrollable.evaluate(el=>{const line=el.querySelector('tbody th').getBoundingClientRect();return Math.abs(line.left-el.getBoundingClientRect().left)<2;}),'Product line remains visible while scrolling');
    assert(await lastCell.evaluate(el=>{const box=el.getBoundingClientRect(), clip=el.closest('.order-feature-table-scroll').getBoundingClientRect();return box.right<=clip.right+1;}),'Last setting is reachable via table scrolling');
  }
  return 'PASS: independent semantic headers, five aligned rows, dependent placeholders, retained values, shared help and table-only scrolling at 1440/1000px';
}
