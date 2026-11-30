// Run only in an isolated local demo browser profile with playwright-cli run-code.
async (page) => {
  const assert = (condition, message) => { if (!condition) throw new Error(message); };
  const base = new URL('/', page.url()).href;
  const path = '#/operations/queue-call/menu-order-limits/other/';
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.goto(base); await page.waitForTimeout(800);
  if (await page.getByRole('button', { name: '登录', exact: true }).count()) {
    await page.getByRole('button', { name: '登录', exact: true }).click(); await page.waitForTimeout(1100);
  }
  if (page.url().includes('onboarding')) {
    await page.getByRole('button', { name: '下一步', exact: true }).click();
    await page.getByRole('button', { name: '下一步', exact: true }).click();
    await page.getByRole('button', { name: '进入系统', exact: true }).click();
  }
  await page.goto(base + path + 'interval');
  const host = page.locator('[data-order-settings-cards]'); await host.waitFor(); await page.waitForTimeout(400);
  const scroll = host.locator('[data-settings-category-scroll]');
  const links = host.locator('[data-settings-category-link]');
  const active = () => host.locator('[data-settings-category-link][aria-current="true"]').getAttribute('data-settings-category-link');
  assert(await host.locator('[data-settings-category-mode="anchors"]').count() === 1, 'Continuous anchor layout');
  assert(await host.locator('[data-menu-order-other-category]:not([hidden])').count() === 5, 'All five sections stay mounted and visible');
  assert(!(await host.innerText()).includes('暂无待保存修改'), 'No clean-state message');
  assert(await host.locator('[data-page-save-commit]').isDisabled(), 'No changes: save disabled');
  const seconds = host.locator('[data-order-duration-part="seconds"][data-line="pos"]');
  await seconds.fill('35'); await seconds.press('Tab');
  const seen = new Set([await active()]);
  const wheelToBottom = async () => {
    const box = await scroll.boundingBox(); await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    for (let i = 0; i < 40; i++) {
      await page.mouse.wheel(0, 300); await page.waitForTimeout(100); seen.add(await active());
      if (await scroll.evaluate(el => el.scrollTop + el.clientHeight >= el.scrollHeight - 2)) break;
    }
    await page.waitForTimeout(150);
  };
  await wheelToBottom();
  assert(seen.size === 5, 'Mouse wheel reaches and highlights all five categories');
  assert(await active() === 'points', 'Last category highlights at scroll bottom');
  assert(page.url().endsWith('/points'), 'Scrolling updates current category URL');
  await page.getByRole('link', { name: '订单下单间隔', exact: true }).click();
  assert(await seconds.inputValue() === '35', 'Scrolling and category links retain draft');
  await page.getByRole('link', { name: '商品下单间隔', exact: true }).click();
  assert(await host.locator('[data-menu-order-other-category]:not([hidden])').count() === 5, 'Clicking a category never hides its siblings');
  const authLink = page.getByRole('link', { name: '规则授权', exact: true });
  await authLink.focus(); await authLink.press('Enter');
  assert(await active() === 'auth', 'Enter navigates to authorization section');
  await host.locator('[data-page-save-commit]').click();
  await page.getByRole('dialog', { name: '确认变更', exact: true }).getByRole('button', { name: '取消变更确认', exact: true }).click();
  assert(await seconds.inputValue() === '35', 'Cancel confirmation retains draft');
  await page.waitForTimeout(350); await wheelToBottom();
  await host.locator('[data-page-save-commit]').click();
  await page.getByRole('dialog', { name: '确认变更', exact: true }).getByRole('button', { name: '确认下发', exact: true }).click();
  await page.waitForTimeout(900);
  assert(await host.locator('[data-order-save-state]').innerText() === '已保存', 'Success feedback retained');
  assert(await active() === 'points', 'Save remount keeps current category');
  await page.reload(); await host.waitFor(); await page.waitForTimeout(400);
  assert(!(await host.innerText()).includes('暂无待保存修改'), 'Reload does not restore idle message');
  await page.getByRole('link', { name: '订单下单间隔', exact: true }).click();
  assert(await seconds.inputValue() === '35', 'Saved duration survives refresh');
  await page.goto(base + path + 'product'); await host.waitFor(); await page.waitForTimeout(400);
  assert(await active() === 'product', 'Direct product URL positions at the product section');
  assert(await host.locator('[data-menu-order-other-category]:not([hidden])').count() === 5, 'Deep link retains continuous content');
  await page.setViewportSize({ width: 1000, height: 900 });
  await page.getByRole('link', { name: '订单下单间隔', exact: true }).click(); await page.waitForTimeout(350); await wheelToBottom();
  assert(await active() === 'points', 'Narrow view wheel navigation reaches last category');
  assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No page horizontal overflow');
  const panelRegression = await page.evaluate(async () => {
    const { renderSettingsCategoryLayout, bindSettingsCategoryLayouts } = await import('/src/config/settings-category-layout.ts');
    const url = location.href;
    const fixture = document.createElement('div'); fixture.style.cssText = 'position:fixed;left:0;top:0;width:320px;height:300px;display:flex;z-index:1';
    fixture.innerHTML = renderSettingsCategoryLayout('/fixture', [{ key: 'a', title: 'A', targetId: 'scroll-fixture-a' }, { key: 'b', title: 'B', targetId: 'scroll-fixture-b' }], '<section id="scroll-fixture-a">A</section><section id="scroll-fixture-b">B</section>', { mode: 'panels' });
    document.body.append(fixture);
    try {
      bindSettingsCategoryLayouts(fixture);
      const a = fixture.querySelector('#scroll-fixture-a'), b = fixture.querySelector('#scroll-fixture-b');
      const initial = !a.hidden && b.hidden;
      fixture.querySelector('[data-settings-category-link="b"]').click();
      return initial && a.hidden && !b.hidden;
    } finally { fixture.remove(); history.replaceState(null, '', url); }
  });
  assert(panelRegression, 'Shared panel mode is unchanged');
  await page.setViewportSize({ width: 1440, height: 1000 });
  await page.getByRole('link', { name: '订单下单间隔', exact: true }).click();
  return { passed: 'continuous wheel navigation, sidebar/Enter anchors, no idle text, draft/cancel/save/reload, last category, deep link, 1000px and shared panel regression', categories: [...seen] };
}
