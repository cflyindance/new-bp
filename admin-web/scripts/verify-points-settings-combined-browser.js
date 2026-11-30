// Run using playwright-cli from admin-web in an isolated local profile.
async (page) => {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const base = new URL('/', page.url()).href;
  const route = base + '#/operations/queue-call/menu-order-limits/other/';
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(base); await page.waitForTimeout(800);
  if (await page.getByRole('button', { name: '登录', exact: true }).count()) {
    await page.getByRole('button', { name: '登录', exact: true }).click(); await page.waitForTimeout(1000);
  }
  if (page.url().includes('onboarding')) {
    await page.getByRole('button', { name: '下一步', exact: true }).click();
    await page.getByRole('button', { name: '下一步', exact: true }).click();
    await page.getByRole('button', { name: '进入系统', exact: true }).click();
  }
  await page.goto(route + 'points');
  const host = page.locator('[data-order-settings-cards]'); await host.waitFor(); await page.waitForTimeout(400);
  const assertState = async (line, allowed) => {
    const row=host.locator(`[data-order-feature="6"] [data-order-line="${line}"][data-order-rule="7"]`);
    assert(await row.locator('[data-order-card-toggle="7"]').isChecked() === allowed, 'Correct switch state: '+line);
    assert(await row.locator('[data-order-only-order-state]').innerText() === (allowed?'允许下单':'不允许下单'),'Explicit result: '+line);
  };
  await page.getByRole('link',{name:'积分商品规则',exact:true}).click();
  assert(await host.locator('#menu-order-other-points table').count()===1,'One combined table');
  assert(await host.locator('#menu-order-other-points tbody tr').first().locator('td').first().locator('[data-order-card-toggle="7"]').count()===1,'Order decision precedes redemption authorization');
  assert(await host.locator('#menu-order-other-points tbody tr').count()===2,'Two setting rows');
  assert(await host.locator('[data-order-feature="6"] [data-module-setting-row-seq="594"]').count()===5,'Independent redemption permission');
  assert(await host.locator('[data-order-feature="6"] [data-module-setting-row-seq="527"]').count()===5,'Independent order permission');
  const order=host.locator('[data-order-card-toggle="7"][data-line="pos"]');
  const toggle=async value=>{if(await order.isChecked()!==value){await order.focus();await order.press('Space');} await assertState('pos',value);};
  const points=value=>host.locator(`[data-order-points-validity][data-line="pos"][value="${value}"]`).check();
  const dest='docs/项目文档/assets/order-settings-matrix-20261130/';
  const shot=async name=>{await page.waitForTimeout(300);await page.screenshot({path:dest+name+'.png',fullPage:true});};
  await toggle(true);await points('unsupported');await shot('points-unsupported');
  await points('order');await toggle(true);await shot('points-supported');
  const authColumn=host.locator('#menu-order-other-points thead th').nth(1);const columnBefore=await authColumn.boundingBox();
  await toggle(false);assert(Math.abs((await authColumn.boundingBox()).x-columnBefore.x)<1,'Authorization column stays aligned when hidden');assert(await host.locator('[data-order-points-validity][data-line="pos"][value="order"]').isChecked(),'Blocking pure order preserves redemption authorization');await shot('points-only-blocked');
  assert(!await host.locator('[data-order-points-auth-controls]').first().isVisible(),'Disallowed pure order hides authorization');
  await assertState('paypad',false);
  const help=host.locator('[aria-describedby="matrix-6-pure-order-help"]');await help.focus();await help.click();await shot('points-only-help');await help.press('Escape');
  await toggle(true);assert(await host.locator('[data-order-points-validity][data-line="pos"][value="order"]').isChecked(),'Restores retained pure-order authorization');
  const authHelp=host.locator('[aria-describedby="matrix-6-points-validity-help"]');await authHelp.focus();await authHelp.click();await shot('points-help');await authHelp.press('Escape');
  await host.locator('[data-page-save-commit]').click();
  await page.getByRole('dialog',{name:'确认变更',exact:true}).getByRole('button',{name:'取消变更确认',exact:true}).click();await assertState('pos',true);
  await toggle(true);await host.locator('[data-page-save-commit]').click();await page.getByRole('dialog',{name:'确认变更',exact:true}).getByRole('button',{name:'确认下发',exact:true}).click();await page.waitForTimeout(700);
  await page.reload();await host.waitFor();await assertState('pos',true);
  assert(await host.locator('[data-order-points-validity][data-line="pos"][value="order"]').isChecked(),'Authorization saved independently');
  await toggle(false);await host.locator('[data-page-save-commit]').click();await page.getByRole('dialog',{name:'确认变更',exact:true}).getByRole('button',{name:'确认下发',exact:true}).click();await page.waitForTimeout(700);await page.reload();await host.waitFor();await assertState('pos',false);
  await page.setViewportSize({width:1000,height:900});await page.getByRole('link',{name:'积分商品规则',exact:true}).click();await shot('narrow-points');
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No page overflow');
  const table=host.locator('[data-order-feature="6"] .order-feature-table-scroll');await table.evaluate(el=>el.scrollLeft=el.scrollWidth);await shot('narrow-order');await toggle(true);await assertState('pos',true);
  await page.setViewportSize({width:1440,height:1000});
  return 'PASS: pure-order dependency and retention, single table, explicit labels, independent permissions and settings, cancel/save/reload for both order states, 1000px';
}
