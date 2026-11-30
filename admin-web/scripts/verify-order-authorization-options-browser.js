// playwright-cli run-code --filename scripts/verify-order-authorization-options-browser.js
// Run in an isolated local demo profile; saving only affects that profile's mock configuration.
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
  await page.goto(route + 'auth');
  const host = page.locator('[data-order-settings-cards]'); await host.waitFor(); await page.waitForTimeout(400);
  const scope = (line, value) => host.locator(`[data-rule-hit-password-auth-field="authorizationScope"][data-line="${line}"][value="${value}"]`);
  const authValidity = (value) => host.locator(`[data-rule-hit-password-auth-field="validity"][data-line="pos"][value="${value}"]`);
  const viewValidity = (line, value) => host.locator(`[data-order-viewonly-validity][data-line="${line}"][value="${value}"]`);
  const pointsValidity = (line, value) => host.locator(`[data-order-points-validity][data-line="${line}"][value="${value}"]`);
  const jump = (name) => page.getByRole('link', { name, exact: true }).click();
  const read = () => page.evaluate(async () => {
    const auth = await import('/src/config/module-settings-rule-hit-password-auth-ui.ts');
    const view = await import('/src/config/module-settings-viewonly-dish-rules-ui.ts');
    const points = await import('/src/config/module-settings-points-dish-auth-order-ui.ts');
    return { auth: auth.readRuleHitPasswordAuthByLine(), staff: view.readViewonlyDishRuleLines(596), validity: view.readViewonlyDishAuthorizationValidity(), points: points.readPointsDishAuthOrderLines(), pointsValidity: points.readPointsDishAuthorizationValidity() };
  });
  const save = async () => {
    await host.locator('[data-page-save-commit]').click();
    await page.getByRole('dialog', { name: '确认变更', exact: true }).getByRole('button', { name: '确认下发', exact: true }).click();
    await page.waitForTimeout(700);
  };
  assert(await host.locator('[data-order-feature="3"] [role="switch"]').count() === 0, 'No general authorization switch');
  assert(await host.locator('[data-order-feature="3"] input[value="unsupported"]:checked').count() === 5, 'All new lines default to unsupported');
  assert(await host.locator('[data-order-feature="3"] [data-rule-hit-password-auth-field="authorizationScope"]').count() === 15, 'Three scope choices per line');
  assert(!await host.locator('[data-order-rule="3"][data-order-line="pos"] [data-rule-hit-password-auth-validity]').isVisible(), 'Unsupported hides validity');
  await scope('pos', 'per-rule').check();
  assert(await authValidity('operation').isChecked(), 'First supported choice defaults to this operation');
  await authValidity('order').check(); await scope('pos', 'unsupported').check();
  assert(!await host.locator('[data-order-rule="3"][data-order-line="pos"] [data-rule-hit-password-auth-validity]').isVisible(), 'Unsupported hides dependent field');
  assert(!(await read()).auth.pos.enabled, 'Unsupported preserves existing disabled contract');
  await scope('pos', 'combined').check(); assert(await authValidity('order').isChecked(), 'Remember general authorization validity');
  assert(await scope('paypad', 'unsupported').isChecked(), 'Sibling line unaffected');
  await scope('pos', 'unsupported').check();
  await jump('可看不可点商品');
  assert(await host.locator('[data-order-feature="4"] [role="switch"]').count() === 0, 'No view-only authorization switch');
  assert(await host.locator('[data-order-feature="4"] [data-order-viewonly-validity][value="unsupported"]:checked').count() === 5, 'View-only default unsupported');
  assert(await host.locator('[data-order-feature="4"] [data-order-viewonly-validity]').count() === 15, 'Three validity choices per line');
  await viewValidity('pos', 'order').check();
  let state = await read(); assert(state.staff.includes('pos') && state.validity.pos === 'order', 'View-only order maps to existing fields');
  assert(!state.auth.pos.enabled, 'View-only authorization independent of general authorization');
  await host.locator('[data-order-viewonly-direct][data-line="pos"][value="direct"]').check();
  assert(!await host.locator('[data-order-viewonly-card][data-order-line="pos"] [data-order-viewonly-auth-row]').isVisible(), 'Direct cart hides authorization choices');
  await host.locator('[data-order-viewonly-direct][data-line="pos"][value="restricted"]').check();
  assert(await viewValidity('pos', 'order').isChecked(), 'Restore direct-cart dependent selection');
  await viewValidity('pos', 'unsupported').check();
  state = await read(); assert(!state.staff.includes('pos') && state.validity.pos === 'order', 'Unsupported disables staff authorization without erasing validity');
  await viewValidity('pos', 'operation').check(); state = await read();
  assert(state.staff.includes('pos') && state.validity.pos === 'operation', 'This operation maps correctly');
  await viewValidity('pos', 'order').check(); assert(await viewValidity('paypad', 'unsupported').isChecked(), 'View-only sibling unaffected');
  await jump('积分商品规则');
  assert(await host.locator('[data-order-feature="6"] [data-order-card-toggle="6"]').count() === 0, 'No points authorization switch');
  assert(await host.locator('[data-order-feature="6"] [data-order-points-validity][value="unsupported"]:checked').count() === 5, 'Points defaults to unsupported');
  assert(await host.locator('[data-order-feature="6"] [data-order-points-validity]').count() === 15, 'Three points authorization options per line');
  const pureOrder = host.locator('[data-order-card-toggle="7"][data-line="pos"]');
  if (!await pureOrder.isChecked()) { await pureOrder.focus(); await pureOrder.press('Space'); }
  await pointsValidity('pos', 'operation').check(); state = await read();
  assert(state.points.includes('pos') && state.pointsValidity.pos === 'operation', 'Points operation maps to existing fields');
  await pointsValidity('pos', 'order').check(); await pointsValidity('pos', 'unsupported').check(); state = await read();
  assert(!state.points.includes('pos') && state.pointsValidity.pos === 'order', 'Points unsupported keeps prior validity without requiring staff authorization');
  assert(!state.auth.pos.enabled && state.staff.includes('pos'), 'Points setting preserves general and view-only configuration');
  assert(await pointsValidity('paypad', 'unsupported').isChecked(), 'Points sibling line unaffected');
  await pointsValidity('pos', 'order').check();
  await jump('规则授权'); await scope('pos', 'combined').check();
  await host.locator('[data-page-save-commit]').click();
  await page.getByRole('dialog', { name: '确认变更', exact: true }).getByRole('button', { name: '取消变更确认', exact: true }).click();
  assert(await scope('pos', 'combined').isChecked() && await viewValidity('pos', 'order').isChecked(), 'Cancel preserves authorization drafts');
  await save(); await page.reload(); await host.waitFor();
  assert(await scope('pos', 'combined').isChecked() && await authValidity('order').isChecked(), 'Legacy enabled/scope/validity restores supported selection');
  assert(await viewValidity('pos', 'order').isChecked(), 'View-only supported selection survives reload');
  assert(await pointsValidity('pos', 'order').isChecked(), 'Points supported selection survives reload');
  await scope('pos', 'unsupported').check(); await jump('可看不可点商品'); await viewValidity('pos', 'unsupported').check(); await jump('积分商品规则'); await pointsValidity('pos', 'unsupported').check();
  await save(); await page.reload(); await host.waitFor();
  assert(await scope('pos', 'unsupported').isChecked() && await viewValidity('pos', 'unsupported').isChecked(), 'Unsupported saves and reloads');
  state = await read();
  assert(!state.auth.pos.enabled && state.auth.pos.authorizationScope === 'combined' && state.auth.pos.validity === 'order', 'Existing general fields retained');
  assert(!state.staff.includes('pos') && state.validity.pos === 'order', 'Existing view-only fields retained');
  assert(await pointsValidity('pos', 'unsupported').isChecked() && !state.points.includes('pos') && state.pointsValidity.pos === 'order', 'Points unsupported saves with existing fields retained');
  assert(await host.locator('[data-order-feature="6"] [data-authorization-help]').first().getAttribute('aria-describedby'), 'Points meaning has contextual help');
  const legacyFieldsUnchanged = await page.evaluate(async () => {
    const auth = await import('/src/config/module-settings-rule-hit-password-auth-ui.ts');
    const html = auth.renderRuleHitPasswordAuthFields('pos', auth.readRuleHitPasswordAuthByLine().pos);
    return (html.match(/data-rule-hit-password-auth-field="authorizationScope"/g) || []).length === 2 && !html.includes('value="unsupported"');
  });
  assert(legacyFieldsUnchanged, 'Other renderer callers keep existing options');
  await page.setViewportSize({ width: 1000, height: 900 });
  for (const category of ['规则授权', '可看不可点商品', '积分商品规则']) {
    await jump(category); await page.waitForTimeout(350);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'No horizontal page overflow: ' + category);
  }
  assert(await host.locator('[data-menu-order-other-category]:not([hidden])').count() === 5, 'Continuous category browsing retained');
  await page.setViewportSize({ width: 1440, height: 1000 }); await jump('规则授权');
  return 'PASS: no switches, strict unsupported defaults, supported scope and validity, independent lines/rules, direct-cart dependency, cancel/save/reload, legacy compatibility and 1000px';
}
