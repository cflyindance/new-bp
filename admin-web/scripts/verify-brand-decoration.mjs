import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
const dir=await mkdtemp(join(process.env.BRAND_DECORATION_TEST_TEMP||tmpdir(),'brand-decoration-'));
try{
  await Promise.all(['domain','store','schedule','plans','palette','demo-data','industry-suites','motion','order-trial','usage-analysis-domain','usage-analysis-demo','usage-assets','suite-pricing'].map(name=>build({entryPoints:[`src/brand-decoration/${name}.ts`],bundle:true,platform:'node',format:'esm',outfile:join(dir,name+'.mjs')})));
  const D=await import(pathToFileURL(join(dir,'domain.mjs'))),S=await import(pathToFileURL(join(dir,'store.mjs')));

  const U = await import(pathToFileURL(join(dir, 'usage-analysis-domain.mjs')));
  const { decorationUsageDemo } = await import(pathToFileURL(join(dir, 'usage-analysis-demo.mjs')));
  const { aggregateAssetUsage } = await import(pathToFileURL(join(dir, 'usage-assets.mjs')));
  const usageAt = Date.UTC(2026, 11, 1, 12);
  const usageDemo = decorationUsageDemo(usageAt);
  const usageRows = U.buildUsageRows(usageDemo, usageAt);

  const assetFilters = { keyword: '', channel: '', source: '', pricing: '', brand: '', region: '' };
  const assetUsage = filters => aggregateAssetUsage(usageRows, { ...assetFilters, ...filters });
  const allAssets = assetUsage({});
  const paidAssets = assetUsage({ pricing: 'paid' });
  const paidKit = paidAssets.find(asset => asset.source === 'suite' && asset.channel === 'kiosk');
  const paidPage = paidAssets.find(asset => asset.source === 'platform' && asset.channel === 'emenu');
  assert.equal(paidKit.brands.length, 1);
  assert.equal(paidKit.stores.length, 2);
  assert.equal(paidKit.brands[0].storeCount, 2);
  assert.ok(paidKit.stores.every(match => match.pages.length > 1 && match.row.brand.id === 'shanlan'));
  assert.ok(!paidKit.stores.find(match => match.row.store.mid === '850001').pages.some(page => page.id === 'home'));
  assert.equal(paidPage.name, paidKit.name);
  assert.deepEqual(paidPage.stores.map(match => match.pages.map(page => page.id)), [['menu'], ['menu']]);
  assert.equal(assetUsage({ brand: 'harvest', keyword: paidKit.name, channel: 'kiosk' }).length, 0);
  assert.equal(assetUsage({ keyword: paidKit.name, channel: 'emenu', source: 'suite' }).length, 0);
  assert.equal(assetUsage({ channel: 'emenu', source: 'platform', pricing: 'paid', region: '圣迭戈' })[0].stores.length, 2);
  assert.deepEqual(assetUsage({ source: 'ai', pricing: 'unknown' }).map(asset => [asset.name, asset.stores.length]), [['桂花季首页', 1]]);
  assert.ok(allAssets.every((asset, index) => index === 0 || asset.stores.length <= allAssets[index - 1].stores.length));
  const sharedKit = allAssets.find(asset => asset.source === 'suite' && asset.name === '沉浸大图');
  assert.deepEqual(sharedKit.brands.map(({ brand, storeCount }) => [brand.id, storeCount]), [['coastal', 2], ['harvest', 1]]);
  assert.deepEqual(sharedKit.stores.find(match => match.row.brand.id === 'harvest').pages.map(page => page.id), ['menu']);

  const sameName = paidKit.stores[0];
  const kitPage = sameName.pages[0];
  const versionedKit = { ...kitPage, suite: { ...kitPage.suite, version: kitPage.suite.version + 1 } };
  const otherBrand = { ...sameName.row.brand, id: 'second-brand', name: '第二品牌' };
  const usedPage = usageRows.flatMap(row => row.pages).find(page => page.source === 'ai');
  const mockRows = [
    { ...sameName.row, pages: [kitPage, usedPage] },
    { ...sameName.row, brand: otherBrand, pages: [versionedKit, { ...usedPage, assetId: 'different-template' }] },
    { ...sameName.row, channel: 'emenu', pages: [kitPage] },
  ];
  const kitRollup = aggregateAssetUsage(mockRows, { ...assetFilters, source: 'suite' });
  assert.equal(kitRollup.length, 2);
  assert.deepEqual(kitRollup.map(asset => [asset.channel, asset.brands.length, asset.stores.length]), [['kiosk', 2, 2], ['emenu', 1, 1]]);
  assert.equal(aggregateAssetUsage(mockRows, { ...assetFilters, source: 'ai' }).length, 2);
  const baseFilters = { keyword: '', brand: '', region: '', channel: '', scheme: '', suite: '', source: '', pricing: '', coverage: '' };
  const queryUsage = (options = {}) => {
    const filters = { ...baseFilters, ...options };
    const { eligible, matched } = U.selectUsage(usageRows, filters);
    return { matched, summary: U.summarizeUsage(eligible, matched, filters) };
  };
  assert.equal(usageRows.length, 15);
  assert.deepEqual(queryUsage().summary, {
    brands: 3, stores: 7, paid: 4, ai: 1, reference: 2,
    coverage: [{ channel: 'kiosk', numerator: 5, denominator: 8 }, { channel: 'emenu', numerator: 6, denominator: 7 }],
  });
  const mixed = queryUsage({ keyword: '850001', channel: 'kiosk' }).matched[0];
  assert.equal(mixed.pages.find(page => page.id === 'home').source, 'ai');
  assert.equal(mixed.pages.find(page => page.id === 'home').release, mixed.activity);
  const inheritedMenu = mixed.pages.find(page => page.id === 'menu');
  assert.equal(inheritedMenu.release, mixed.daily);
  assert.equal(inheritedMenu.pricing, 'paid');
  assert.equal(inheritedMenu.suite.authorized, true);
  const activityEnded = U.buildUsageRows(usageDemo, usageAt + 5 * 86_400_000)
    .find(row => row.store.mid === mixed.store.mid && row.channel === mixed.channel);
  assert.equal(activityEnded.activity, undefined);
  assert.equal(activityEnded.pages.find(page => page.id === 'home').source, 'suite');
  assert.equal(queryUsage({ suite: 'signature-collection', source: 'ai' }).matched.length, 0);
  const paidSinglePages = queryUsage({ suite: 'signature-collection', source: 'platform' });
  assert.equal(paidSinglePages.matched.length, 2);
  assert.ok(paidSinglePages.matched.every(row => row.channel === 'emenu'));
  const brandWithUnusedEntitlement = queryUsage({ brand: 'harvest', channel: 'kiosk' });
  assert.ok(brandWithUnusedEntitlement.matched.every(row => row.entitlements.length === 1));
  assert.equal(brandWithUnusedEntitlement.summary.paid, 0);
  const colorOnlyDemo = decorationUsageDemo(usageAt);
  const harvestEmenu = colorOnlyDemo[2].decoration.releases.find(release => release.snapshot.channel === 'emenu');
  harvestEmenu.snapshot.styles.home = { mode: 'default', theme: 'jade' };
  harvestEmenu.snapshot.primary = '#286f98';
  const colorOnlyRow = U.buildUsageRows(colorOnlyDemo, usageAt).find(row => row.store.mid === '850007' && row.channel === 'emenu');
  assert.ok(colorOnlyRow.pages.every(page => page.source === 'system'));
  assert.equal(U.rowCovered(colorOnlyRow), true);

  const C=await import(pathToFileURL(join(dir,'palette.mjs')));
  for(const id of [...Object.keys(C.PALETTES),'custom']){
    for(const color of ['#808080','#fff2c5','#0a1830']){
      const palette=C.resolvePalette(id,color);
      assert.ok(C.contrast(palette.primary,palette.onPrimary)>=4.5);
      assert.ok(C.contrast(palette.nativeAccent,'#ffffff')>=4.5);
      assert.ok(C.contrast(palette.ink,palette.background)>=4.5);
      for(const role of ['label','selected','success','warning','error']){
        assert.ok(C.contrast(palette[role+'Text'],palette[role+'Fill'])>=4.5, id+' '+role);
      }
      assert.ok(C.contrast(palette.muted,palette.surface)>=4.5);
      assert.ok(C.contrast(palette.secondaryText,palette.secondaryFill)>=4.5);
      assert.ok(C.contrast(palette.selectedMuted,palette.selectedFill)>=4.5);
      assert.ok(C.contrast(palette.controlLine,palette.surface)>=3);
      assert.ok(C.contrast(palette.controlLine,palette.background)>=3);
      assert.notEqual(palette.selectedFill,palette.labelFill);
      assert.notEqual(palette.successFill,palette.errorFill);
    }
  }
  const { SUITE_INDUSTRIES, INDUSTRY_DESIGNS } = await import(pathToFileURL(join(dir, 'industry-suites.mjs')));
  assert.equal(SUITE_INDUSTRIES.length, 14);
  assert.equal(new Set(Object.values(INDUSTRY_DESIGNS).map(design => design.tile)).size, SUITE_INDUSTRIES.length);
  for (const channel of ['kiosk', 'emenu']) {
    const ids = new Set(D.pageSuites(channel).map(suite => suite.id));
    for (const { id, label } of SUITE_INDUSTRIES) {
      const suites = D.pageSuites(channel, id);
      assert.equal(suites.length, 10);
      assert.equal(new Set(suites.map(suite => suite.preset)).size, 10);
      for (const suite of suites) {
        assert.ok(suite.name.startsWith(label));
        assert.equal(suite.priceUsdCents, undefined);
        assert.ok(!ids.has(suite.id));
        ids.add(suite.id);
        const draft = D.newScheme(channel, '业态套件', '品牌');
        D.applyPageSuite(draft, suite, false);
        D.validateScheme(draft);
        assert.equal(draft.pageSuite.industry, id);
        assert.ok(D.pages(channel).every(([page]) => draft.styles[page].industry === id &&
          draft.styles[page].preset === suite.preset && draft.styles[page].fromSuite));
        draft.styles.home.industry = undefined;
        assert.throws(() => D.validateScheme(draft), /页面套件布局无效/);
      }
    }
    assert.equal(ids.size, 145);
  }
  for (const { id } of SUITE_INDUSTRIES) {
    const presets = D.pageTemplatePresets(id);
    assert.equal(presets.length, 12);
    const paletteColors = new Set();
    for (const preset of presets) {
      const colors = D.recommendedTemplatePalette(id, preset);
      assert.ok(C.contrast(colors.primary, colors.onPrimary) >= 4.5);
      assert.ok(C.contrast(colors.ink, colors.background) >= 4.5);
      assert.ok(C.contrast(colors.selectedText, colors.selectedFill) >= 4.5);
      paletteColors.add(colors.primary);
      for (const channel of ['kiosk', 'emenu']) {
        const start = D.newScheme(channel, '单页模板', '品牌');
        for (const [page] of D.pages(channel)) {
          const draft = D.copy(start);
          draft.styles[page] = { mode: 'custom', theme: D.presetTheme(preset,page), preset, industry: id, templateColors: 'template' };
          D.validateScheme(draft);
          assert.equal(D.pageTemplatePalette(draft.styles[page]).primary, colors.primary);
          assert.equal(draft.primary, start.primary);
          assert.equal(Object.values(draft.styles).filter(style=>style.mode==='custom').length, 1);
          const inherited = D.copy(draft);
          inherited.styles[page].templateColors = 'scheme';
          D.validateScheme(inherited);
          assert.equal(D.pageTemplatePalette(inherited.styles[page]), undefined);
          assert.ok(D.changes(draft, inherited).some(change=>change.label.endsWith(' · 配色')));
        }
      }
    }
    assert.equal(paletteColors.size, 12);
  }
  assert.equal(D.pageTemplatePresets().length, 5);
  console.log('PASS: 12 page-only industry templates, isolated application and readable template palettes.');
  console.log('PASS: 14 industries, 10 distinct suite presets per industry and full channel page coverage.');
  for (const channel of ['kiosk', 'emenu']) {
    const draft = D.newScheme(channel, '套件方案', '品牌');
    const before = D.copy(draft);
    const suites = D.pageSuites(channel);
    const [first, second, third] = suites;
    assert.equal(suites.length, 5);
    assert.equal(new Set(suites.map(suite => suite.preset)).size, 5);
    assert.equal(suites.filter(suite => suite.priceUsdCents).length, 1);
    const premium = D.copy(draft);
    premium.styles.home = { mode: 'custom', theme: D.presetTheme('atelier', 'home'), preset: 'atelier' };
    assert.throws(() => D.requireSchemeSuitePurchase({ schema: 1, revision: 0, schemes: [], releases: [] }, premium), /请先购买/);
    const legacy = D.copy(draft);
    D.applyPageSuite(legacy, { id: 'quick-order', name: '快捷点单', version: 1,
      layouts: Object.fromEntries(D.pages(channel).map(([page]) => [page, 'jade'])) }, false);
    D.validateScheme(legacy);
    assert.equal(legacy.styles.home.preset, undefined);
    assert.equal(legacy.pageSuite.version, 1);
    for (const suite of suites) {
      const sample = D.copy(draft);
      D.applyPageSuite(sample, suite, false);
      D.validateScheme(sample);
      assert.ok(D.pages(channel).every(([page]) => sample.styles[page].preset === suite.preset &&
        sample.styles[page].theme === suite.layouts[page] && sample.styles[page].fromSuite));
    }
    draft.rules = { kind: 'activity', pageIds: ['menu'] };
    draft.sharedHeader = 'custom';
    draft.pageContent = { home: { title: '欢迎' } };
    D.applyPageSuite(draft, first, false);
    assert.deepEqual(Object.keys(draft.styles), D.pages(channel).map(([id]) => id));
    assert.notEqual(draft.styles.home.theme, draft.styles.menu.theme);
    assert.notEqual(draft.pageSuite, first);
    assert.equal(draft.styles.menu.fromSuite, true);
    assert.equal(draft.styles.menu.theme, first.layouts.menu);
    assert.ok(D.changes(before, draft).some(change => change.label === '页面套件'));
    draft.styles.menu = { mode: 'default', theme: 'jade' };
    const manualLayout = { mode: 'custom', theme: 'noir' };
    draft.styles.detail = manualLayout;
    D.applyPageSuite(draft, second, false);
    assert.deepEqual(draft.styles.menu, D.suitePageStyle(draft, 'menu'));
    assert.deepEqual(draft.styles.detail, manualLayout);
    assert.equal(draft.paletteId, before.paletteId);
    assert.equal(draft.sharedHeader, 'custom');
    assert.deepEqual(draft.rules.pageIds, ['menu']);
    assert.deepEqual(draft.pageContent, { home: { title: '欢迎' } });
    delete draft.pageContent;
    D.validateScheme(draft);
    D.applyPageSuite(draft, third, true);
    assert.deepEqual(draft.styles.menu, D.suitePageStyle(draft, 'menu'));
    D.applyPageSuite(draft, undefined, false);
    assert.ok(Object.values(draft.styles).every(style => style.mode === 'default' && !style.fromSuite));
    D.validateScheme(draft);
  }
  const themed=D.newScheme('kiosk','方案','品牌');
  const old=D.copy(themed);delete old.paletteId;D.validateScheme(old);
  themed.styles.home.theme='noir';
  assert.equal(themed.paletteId,'system');
  assert.equal(themed.primary,C.PALETTES.system.primary);
  assert.equal(themed.primary,'#ffb702');
  const formerSystem={...themed,primary:'#0958d9'};
  D.validateScheme(formerSystem);
  assert.equal(C.resolvePalette(formerSystem.paletteId,formerSystem.primary).primary,'#ffb702');
  const customBlue={...formerSystem,paletteId:'custom'};
  D.validateScheme(customBlue);
  assert.equal(C.resolvePalette(customBlue.paletteId,customBlue.primary).primary,'#0958d9');
  const changed={...themed,paletteId:'indigo',primary:C.PALETTES.indigo.primary};
  D.validateScheme(changed);
  assert.ok(D.changes(themed,changed).some(item=>item.label==='方案主题色'&&item.after==='靛蓝'));
  console.log('PASS: palette contrast, legacy compatibility and publication differences.');
  const values=new Map(),storage={getItem:k=>values.get(k)??null,setItem:(k,v)=>values.set(k,v)};
  for (const channel of ['kiosk', 'emenu']) {
    const draft = D.newScheme(channel, '已选套件', '甲品牌');
    const suite = D.pageSuites(channel).find(item => item.id === 'brand-display');
    assert.ok(suite);
    D.applyPageSuite(draft, suite, false);
    const legacyLayout = { mode: 'default', theme: 'jade' };
    const manualLayout = { mode: 'custom', theme: 'noir' };
    draft.styles.menu = legacyLayout;
    draft.styles.home = manualLayout;
    const data = { schema: 1, revision: 1, schemes: [draft], releases: [] };
    const release = D.publish(data, draft.id, 'demo', '甲品牌');
    const scope = 'legacy-suite-' + channel;
    const key = S.storageKey(scope);
    const raw = JSON.stringify(data);
    storage.setItem(key, raw);
    const reloaded = S.readData(scope, '甲品牌', storage);
    assert.deepEqual(reloaded.schemes[0].styles.menu, D.suitePageStyle(draft, 'menu'));
    assert.deepEqual(reloaded.schemes[0].styles.home, manualLayout);
    assert.deepEqual(reloaded.releases[0], release);
    assert.equal(storage.getItem(key), raw, 'loading a legacy draft leaves storage untouched');
    const saved = S.writeData(scope, reloaded, 1, storage);
    assert.deepEqual(JSON.parse(storage.getItem(key)), saved);
  }
  let data=S.readData('brand-a/store-a','甲品牌',storage);
  assert.equal(data.schemes[0].styles.home.mode,'default');assert.equal(Object.keys(data.schemes[0].styles).length,24);
  assert.equal(data.schemes[0].id,S.readData('brand-a/store-a','甲品牌',storage).schemes[0].id,'seed IDs survive route remount');
  const kiosk=data.schemes[0];kiosk.styles.home={mode:'custom',theme:'noir'};
  data=S.writeData('brand-a/store-a',data,0,storage);
  assert.equal(S.readData('brand-a/store-a','甲品牌',storage).schemes[0].styles.home.theme,'noir');
  for(const scope of ['brand-a/store-b','brand-b/store-a'])assert.equal(S.readData(scope,'其他品牌',storage).schemes[0].styles.home.mode,'default','scope isolation');
  assert.equal(data.schemes[1].styles.home.mode,'default','channel isolation');
  assert.throws(()=>S.writeData('brand-a/store-a',data,0,storage),/其他窗口/);
  const release=D.publish(data,kiosk.id,'demo','甲品牌·A店');assert.equal(release.version,1);
  data.schemes[0].brandName='改名';assert.equal(release.snapshot.brandName,'甲品牌','immutable snapshot');
  const second=D.publish(data,kiosk.id,'demo','甲品牌·A店');assert.equal(second.version,2);
  assert.throws(()=>D.publish(data,kiosk.id,'demo','甲品牌·A店'),/无需重复发布/);
  const emenu=data.schemes[1];assert.equal(D.publish(data,emenu.id,'demo','甲品牌·A店').version,1,'channel versions independent');
  const bad=D.copy(data);bad.schemes[0].primary='javascript:alert(1)';assert.throws(()=>D.validateData(bad));
  const before=storage.getItem(S.storageKey('brand-a/store-a'));
  assert.throws(()=>S.writeData('brand-a/store-a',data,1,{...storage,setItem:()=>{throw Error('quota')}}),/存储空间/);
  assert.equal(storage.getItem(S.storageKey('brand-a/store-a')),before,'failed write leaves previous data');
  values.set(S.storageKey('broken'),'{');assert.throws(()=>S.readData('broken','',storage),/损坏/);
  const A=await import(pathToFileURL(join(dir,'schedule.mjs')));
  const activity={id:'winter',channel:'kiosk',name:'冬季',releaseId:release.id,starts:100,ends:200,pageIds:['home']};
  A.saveActivity(data,activity);
  data.schedule.defaults.kiosk=second.id;
  assert.equal(A.resolveSchedule(data,'kiosk',99).active,undefined);
  assert.equal(A.resolveSchedule(data,'kiosk',100).activeRelease.id, release.id);
  assert.equal(A.resolveSchedule(data,'kiosk',200).fallback.id, second.id);
  assert.equal(A.resolveSchedule(data,'emenu',100).active,undefined);
  assert.throws(()=>A.saveActivity(data,{...activity,id:'conflict',starts:199,ends:201}),/重叠/);
  A.saveActivity(data,{...activity,id:'next',starts:200,ends:300});
  assert.equal(A.resolveSchedule(data,'kiosk',200).active.id,'next');
  activity.endedAt=150;
  assert.equal(A.resolveSchedule(data,'kiosk',150).active,undefined);
  assert.equal(A.parseLocal('2026-12-01T10:00','Asia/Shanghai'),Date.parse('2026-12-01T02:00Z'));
  assert.throws(()=>A.parseLocal('2026-11-01T01:30','America/New_York'),/重复/);
  assert.throws(()=>A.parseLocal('2026-03-08T02:30','America/New_York'),/不存在/);
  const P=await import(pathToFileURL(join(dir,'plans.mjs')));
  const stores=[{id:'a',name:'甲店',timezone:'Asia/Shanghai'},{id:'b',name:'乙店',timezone:'Asia/Shanghai'}];
  const paid = D.pageSuites('kiosk').find(suite => suite.priceUsdCents);
    const paidPlan = D.newScheme('kiosk', '付费套件方案', '品牌');
    paidPlan.rules = { kind: 'default', storeIds: ['a'], timezone: 'Asia/Shanghai', pageIds: D.pages('kiosk').map(([page]) => page) };
    const paidData = { schema: 1, revision: 0, schemes: [paidPlan], releases: [] };
    assert.throws(() => D.requirePageSuitePurchase(paidData, 'kiosk', paid), /请先购买/);
    D.applyPageSuite(paidPlan, paid, false);
    assert.equal(paidPlan.pageSuite.priceUsdCents, undefined);
    assert.throws(() => P.publishPlan(paidData, paidPlan, stores, 'demo'), /请先购买/);
    const previewPlan = D.copy(paidPlan);
    D.purchasePageSuite(paidData, 'kiosk', paid.id);
    D.purchasePageSuite(paidData, 'kiosk', paid.id);
    assert.equal(paidData.suitePurchases.length, 1);
    assert.deepEqual(paidPlan, previewPlan);
    assert.equal(D.hasSuitePurchase(paidData, 'emenu', paid.id), false);
    assert.equal(D.hasSuitePurchase({ schema: 1, revision: 0, schemes: [], releases: [] }, 'kiosk', paid.id), false);
    D.validateData(paidData);
    P.publishPlan(paidData, paidPlan, stores, 'demo');
    assert.equal(paidData.releases[0].snapshot.pageSuite.id, paid.id);
    console.log('PASS: paid suite purchase, channel isolation and publication authorization.');
    const Pricing = await import(pathToFileURL(join(dir, 'suite-pricing.mjs')));
    const purchasedAt = Date.UTC(2026, 0, 31, 9);
    const monthly = { type:'month', cents:1900, enabled:true };
    const quarterly = { type:'quarter', cents:4900, enabled:true };
    const fixed = { type:'term', cents:2900, days:90, enabled:true };
    assert.equal(Pricing.suiteExpiresAt(monthly, purchasedAt), '2026-02-28T09:00:00.000Z');
    assert.equal(Pricing.suiteExpiresAt(quarterly, purchasedAt), '2026-04-30T09:00:00.000Z');
    assert.equal(Pricing.suiteExpiresAt(fixed, purchasedAt), new Date(purchasedAt + 90 * 86400000).toISOString());
    assert.throws(() => Pricing.validateSuitePrices([{ type:'free', cents:0, enabled:true }, monthly]));
    assert.throws(() => Pricing.validateSuitePrices([{ ...fixed, days:0 }]));
    assert.deepEqual(Pricing.suitePrices({ pricing:[monthly,quarterly] }).map(Pricing.suitePriceKey), ['months:1','months:3']);
    assert.equal(Pricing.suiteExpiresAt({ ...fixed, days:undefined, months:1 },purchasedAt), Pricing.suiteExpiresAt(monthly,purchasedAt));
    const secondTerm = { ...fixed, days:30 };
    Pricing.validateSuitePrices([fixed,secondTerm]);
    assert.notEqual(Pricing.suitePriceKey(fixed),Pricing.suitePriceKey(secondTerm));
    assert.throws(() => Pricing.validateSuitePrices([monthly,{ ...monthly,type:'term',months:1,cents:1800 }]), /相同期限/);
    const timedSuite = { ...D.pageSuites('kiosk')[0], priceUsdCents:1900, pricing:[monthly, quarterly, fixed] };
    const timedData = { schema:1, revision:0, schemes:[], releases:[] };
    const previousStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const merchantSuite = { ...timedSuite, id:'merchant-example', name:'自建套件' };
    const catalogKey = 'menusifu:brand-decoration:suites:v1';
    const rows = new Map([
      [catalogKey, [{ id:timedSuite.id, channel:'kiosk', active:timedSuite }]],
      [catalogKey + ':brand:brand-a', [{ id:merchantSuite.id, channel:'kiosk', active:merchantSuite }]],
    ]);
    Object.defineProperty(globalThis, 'localStorage', { configurable:true, value:{ getItem:key => JSON.stringify(rows.get(key) ?? []) } });
    try {
      const suitesA = () => D.availablePageSuites(timedData, 'kiosk', undefined, 'brand-a');
      assert.equal(suitesA().find(suite => suite.id === merchantSuite.id)?.source, 'merchant');
      assert.equal(suitesA().find(suite => suite.id === merchantSuite.id)?.priceUsdCents, undefined);
      assert.equal(suitesA().find(suite => suite.id === timedSuite.id)?.priceUsdCents, 1900);
      assert.ok(!D.availablePageSuites(timedData, 'kiosk', undefined, 'brand-b').some(suite => suite.id === merchantSuite.id));
      assert.ok(!D.availablePageSuites(timedData, 'emenu', undefined, 'brand-a').some(suite => suite.id === merchantSuite.id));
      assert.throws(() => D.purchasePageSuite(timedData, 'kiosk', merchantSuite.id), /无需购买或已停售/);
      rows.get(catalogKey + ':brand:brand-a')[0].offline = true;
      assert.ok(!suitesA().some(suite => suite.id === merchantSuite.id));
      assert.throws(() => D.purchasePageSuite(timedData,'kiosk',timedSuite.id,{ ...monthly, cents:99 },purchasedAt), /定价已更新/);
      D.purchasePageSuite(timedData,'kiosk',timedSuite.id,monthly,purchasedAt);
      const timedScheme = D.newScheme('kiosk','定期购买','测试');
      D.applyPageSuite(timedScheme,timedSuite,true);
      const expiry = Date.parse(timedData.suitePurchases[0].expiresAt);
      assert.equal(timedData.suitePurchases[0].priceUsdCents,1900);
      assert.equal(D.suiteAccessExpired(timedData,timedScheme,expiry-1),false);
      assert.equal(D.suiteAccessExpired(timedData,timedScheme,expiry),true);
      D.purchasePageSuite(timedData,'kiosk',timedSuite.id,quarterly,expiry);
      assert.equal(timedData.suitePurchases.length,2);
      assert.equal(D.suiteAccessExpired(timedData,timedScheme,expiry),false);
      D.validateData(timedData);
    } finally {
      if (previousStorage) Object.defineProperty(globalThis,'localStorage',previousStorage);
      else delete globalThis.localStorage;
    }
    console.log('PASS: plan quotes, calendar dates, expiry, renewal and old record compatibility.');
  const flow=S.readData('flow','甲品牌',storage);
  const makePlan=(name,rules)=>({...D.newScheme('kiosk',name,'甲品牌'),rules});
  const daily=makePlan('日常',{kind:'default',storeIds:['a','b'],timezone:'Asia/Shanghai',pageIds:['home']});
  P.publishPlan(flow,daily,stores,'demo');
  const start=Date.now()+3600000,end=start+3600000;
  const winter=makePlan('冬季',{kind:'activity',starts:start,ends:end,storeIds:['a'],timezone:'Asia/Shanghai',pageIds:['home']});
  P.publishPlan(flow,winter,stores,'demo');
  assert.equal(P.planPage(flow,'a','kiosk','home',start).snapshot.id,winter.id);
  assert.equal(P.planPage(flow,'a','kiosk','menu',start).snapshot.id,daily.id);
  assert.equal(P.planPage(flow,'b','kiosk','home',start).snapshot.id,daily.id);
  assert.equal(P.planPage(flow,'a','kiosk','home',end).snapshot.id,daily.id);
  assert.throws(()=>P.checkPlanPublication(flow,makePlan('重叠',winter.rules),stores),/甲店.*方案「冬季」/);
  assert.doesNotThrow(()=>P.checkPlanPublication(flow,makePlan('相邻',{...winter.rules,starts:end,ends:end+1000}),stores));
  assert.throws(()=>P.validatePlanRules({...winter.rules,storeIds:['a','b']},'kiosk',[stores[0],{...stores[1],timezone:'America/New_York'}]),/同一时区/);
  assert.throws(()=>P.validatePlanRules({...winter.rules,storeIds:['unknown']},'kiosk',stores),/有权/);
  const newDaily=makePlan('新日常',{...daily.rules,storeIds:['a']});
  P.publishPlan(flow,newDaily,stores,'demo');
  assert.equal(P.planPage(flow,'a','kiosk','home',end).snapshot.id,newDaily.id);
  assert.equal(P.planPage(flow,'b','kiosk','home',end).snapshot.id,daily.id);
  P.publishPlan(flow,newDaily,stores,'demo');
  flow.releases.find(item=>item.snapshot.id===newDaily.id).offShelf=true;
  assert.equal(P.planPage(flow,'a','kiosk','home',end).snapshot.id,daily.id,'下架后不能回退到同方案的历史版本');
  P.publishPlan(flow,newDaily,stores,'demo');
  assert.equal(P.planPage(flow,'a','kiosk','home',end).snapshot.id,newDaily.id,'重新上架使用新快照');

  const draftScope = makePlan('门店待定',{kind:'activity', storeIds:[], timezone:'', pageIds:['home']});
  draftScope.draftStep = 'rules';
  const offlineScope = D.copy(daily);
  const archived = D.copy(flow.releases.find(release => release.snapshot.id === daily.id));
  archived.offShelf = true;
  const unpublishedScope = { schema: 1, revision: 0, schemes: [draftScope, offlineScope], releases: [archived] };
  const history = JSON.stringify(unpublishedScope.releases);
  P.updateUnpublishedPlanStores(unpublishedScope, draftScope.id, ['a'], stores, start);
  assert.deepEqual(draftScope.rules.storeIds,['a']);
  assert.equal(draftScope.rules.timezone,'Asia/Shanghai');
  assert.equal(draftScope.draftStep,'rules');
  P.updateUnpublishedPlanStores(unpublishedScope, offlineScope.id, ['b'], stores, start);
  assert.deepEqual(offlineScope.rules.storeIds,['b']);
  assert.equal(offlineScope.draftStep,undefined);
  assert.equal(JSON.stringify(unpublishedScope.releases),history);
  assert.equal(P.latestPlanReleases(unpublishedScope).length,0);
  assert.throws(() => P.updateUnpublishedPlanStores(unpublishedScope, draftScope.id, ['a','missing'], stores, start), /有权/);
  assert.throws(() => P.updateUnpublishedPlanStores(unpublishedScope, draftScope.id, [], stores, start), /有权/);
  assert.throws(() => P.updateUnpublishedPlanStores(unpublishedScope, draftScope.id, ['a','b'], [stores[0],{...stores[1], timezone:'America/New_York'}], start), /时区/);

  const scopeChange = { ...D.copy(flow), schemes: [D.copy(daily), D.copy(newDaily)] };
  const liveDaily = P.latestPlanReleases(scopeChange).find(item => item.snapshot.id === daily.id);
  const oldSnapshot = JSON.stringify(liveDaily);
  P.updatePublishedPlanStores(scopeChange, daily.id, liveDaily.id, ['a'], stores, 'demo', end);
  const amended = P.latestPlanReleases(scopeChange).find(item => item.snapshot.id === daily.id);
  assert.deepEqual(amended.rules.storeIds, ['a']);
  assert.deepEqual(amended.snapshot.styles, liveDaily.snapshot.styles);
  assert.equal(JSON.stringify(liveDaily), oldSnapshot, 'scope adjustment preserves history');
  assert.notEqual(P.planAt(scopeChange, 'b', 'kiosk', end).fallback?.snapshot.id, daily.id);
  assert.equal(P.planAt(scopeChange, 'a', 'kiosk', end).fallback?.snapshot.id, newDaily.id,
    'retained store must not displace newer fallback');
  assert.throws(() => P.updatePublishedPlanStores(scopeChange, daily.id, liveDaily.id, ['a','b'], stores, 'demo', end));
  assert.throws(() => P.updatePublishedPlanStores(scopeChange, daily.id, amended.id, [], stores, 'demo', end));
  P.updatePublishedPlanStores(scopeChange, daily.id, amended.id, ['a','b'], stores, 'demo', end);
  assert.equal(P.planAt(scopeChange, 'b', 'kiosk', end).fallback.snapshot.id, daily.id);

  const activityChange = { schema: 1, revision: 0, schemes: [D.copy(winter)], releases: [] };
  const other = makePlan('同期限时', {...winter.rules, storeIds:['b']});
  activityChange.schemes.push(other);
  P.publishPlan(activityChange, winter, stores, 'demo');
  P.publishPlan(activityChange, other, stores, 'demo');
  let liveWinter = P.latestPlanReleases(activityChange).find(item => item.snapshot.id === winter.id);
  const ongoing = start + 1;
  assert.throws(() => P.updatePublishedPlanStores(activityChange, winter.id, liveWinter.id, ['a','b'], stores, 'demo', ongoing), /重叠/);
  assert.equal(activityChange.releases.length, 2);
  activityChange.releases[0].offShelf = true;
  P.updatePublishedPlanStores(activityChange, winter.id, liveWinter.id, ['b'], stores, 'demo', ongoing);
  liveWinter = P.latestPlanReleases(activityChange).find(item => item.snapshot.id === winter.id);
  assert.equal(liveWinter.rules.starts, start);
  assert.equal(liveWinter.rules.ends, end);
  assert.equal(P.planAt(activityChange, 'a', 'kiosk', ongoing).active, undefined);
  assert.equal(P.planAt(activityChange, 'b', 'kiosk', ongoing).active.snapshot.id, winter.id);

  const demo = await import(pathToFileURL(join(dir, 'demo-data.mjs')));
  const now = Date.now();
  const demoScope = 'brand-demo/plan-flow';
  const fixtures = S.readData(demoScope, '甲品牌', storage, () => demo.createDecorationDemo('甲品牌', stores, now));
  assert.equal(fixtures.revision, 1);
  assert.equal(fixtures.homeTemplates.length, 2);
  const template = { ...fixtures.homeTemplates[0], id: crypto.randomUUID(), target: { channel: 'emenu', page: 'detail' } };
  const templateFixture = D.copy(fixtures);
  templateFixture.homeTemplates.push(template);
  const emenuTemplatePlan = templateFixture.schemes.find(scheme => scheme.channel === 'emenu');
  emenuTemplatePlan.styles.detail = { mode: 'custom', theme: 'jade', referenceTemplate: template };
  D.validateData(templateFixture);
  emenuTemplatePlan.styles.menu.referenceTemplate = template;
  assert.throws(() => D.validateData(templateFixture));
  delete emenuTemplatePlan.styles.menu.referenceTemplate;
  template.target.page = 'signature';
  assert.throws(() => D.validateData(templateFixture));
  for (const channel of ['kiosk', 'emenu']) {
    const prefix = 'sample-' + channel + '-';
    const scenarios = fixtures.schemes.filter(scheme => scheme.channel === channel);
    assert.equal(scenarios.length, 9);
    assert.ok(scenarios.every(scheme => Object.keys(scheme.styles).length === D.pages(channel).length));
    assert.equal(P.planPage(fixtures, 'a', channel, 'home', now).snapshot.id, prefix + 'active');
    assert.equal(P.planPage(fixtures, 'a', channel, 'detail', now).snapshot.id, prefix + 'house');
    assert.equal(P.planPage(fixtures, 'b', channel, 'detail', now).snapshot.id, prefix + 'regional');
    const upcoming = scenarios.find(scheme => scheme.id === prefix + 'upcoming');
    assert.equal(P.planPage(fixtures, 'a', channel, 'home', upcoming.rules.starts - 1).snapshot.id, prefix + 'house');
    assert.equal(P.planPage(fixtures, 'a', channel, 'home', upcoming.rules.starts).snapshot.id, upcoming.id);
    const offline = scenarios.find(scheme => scheme.id === prefix + 'offline');
    assert.equal(P.planPage(fixtures, 'a', channel, 'home', offline.rules.starts).snapshot.id, prefix + 'house');
  }
  fixtures.schemes.shift();
  const edited = S.writeData(demoScope, fixtures, fixtures.revision, storage);
  assert.deepEqual(S.readData(demoScope, '甲品牌', storage, () => { throw Error('must not reseed'); }), edited);
  assert.equal(demo.createDecorationDemo('甲品牌', []), undefined);
  console.log('PASS: demo initialization, channel and store scenarios, fallback and existing-data preservation.');

  const M = await import(pathToFileURL(join(dir, 'motion.mjs')));
  const kioskMotion = D.newScheme('kiosk', '动效方案', '甲品牌');
  assert.equal(M.resolvePageMotion(kioskMotion.motion, 'menu').enter, 'none');
  kioskMotion.motion = { preset: 'gentle', pages: {
    menu: { enter: 'none', speed: 'slow', elements: { motionProducts: 'rise' } },
    detail: { open: 'slide', close: 'fade' }
  } };
  D.validateScheme(kioskMotion);
  assert.equal(M.resolvePageMotion(kioskMotion.motion, 'menu').enter, 'none');
  assert.equal(M.resolvePageMotion(kioskMotion.motion, 'menu').elements.motionProducts, 'rise');
  assert.equal(M.resolvePageMotion(kioskMotion.motion, 'home').enter, 'fade');
  assert.equal(M.resolvePageMotion(kioskMotion.motion, 'payment').enter, 'none');
  assert.equal(M.validateMotion('emenu', { pages: { orderType: {} } }), false);
  assert.equal(M.validateMotion('kiosk', { pages: { menu: { elements: { unsupported: 'rise' } } } }), false);
  assert.equal(M.validateMotion('kiosk', { pages: { detail: { open: 'unknown' } } }), false);
  assert.ok(D.changes(undefined, kioskMotion).some(item => item.label === '方案动效' && item.after === '轻柔'));

  const motionData = { schema: 1, revision: 0, schemes: [kioskMotion], releases: [] };
  D.publish(motionData, kioskMotion.id, '测试', '测试门店');
  kioskMotion.motion.pages.menu.enter = 'fade';
  const motionScope = 'motion-snapshot-check';
  S.writeData(motionScope, motionData, 0, storage);
  const motionSaved = S.readData(motionScope, '甲品牌', storage);
  assert.equal(motionSaved.schemes[0].motion.pages.menu.enter, 'fade');
  assert.equal(motionSaved.releases[0].snapshot.motion.pages.menu.enter, 'none');
  assert.equal(M.resolvePageMotion(kioskMotion.motion, 'detail', 'dialog').dialogOpen, 'slide');
  const scenes = { preset: 'standard', scenes: { enter: 'slide', drawerOpen: 'fade' }, pages: {
    menu: { scenes: { enter: 'none' }, elements: { motionProducts: 'rise' } },
    finish: { scenes: { enter: 'slide', content: 'rise' } },
  } };
  for (const channel of ['kiosk', 'emenu']) {
    assert.ok(M.validateMotion(channel, scenes));
    assert.equal(M.resolvePageMotion(scenes, 'home').enter, 'slide');
    assert.equal(M.resolvePageMotion({ ...scenes, preset: 'crisp' }, 'home').enter, 'slide');
    assert.equal(M.resolvePageMotion(scenes, 'menu').enter, 'none');
    assert.equal(M.resolvePageMotion(scenes, 'menu').content, 'fade');
    assert.equal(M.resolvePageMotion(scenes, 'menu').elements.motionProducts, 'rise');
    assert.equal(M.resolvePageMotion(scenes, 'finish').content, 'none');
    assert.equal(M.resolveSchemeMotion(scenes).drawerOpen, 'fade');
    assert.equal(M.resolveSchemeMotion({ preset: 'standard' }).drawerOpen, 'edge');
    assert.equal(M.validateMotion(channel, { scenes: { drawerOpen: 'rise' } }), false);
    assert.equal(M.validateMotion(channel, { pages: { home: { scenes: { feedback: 'slide' } } } }), false);
    assert.equal(M.validateMotion(channel, { pages: { bogus: { scenes: { enter: 'fade' } } } }), false);
    assert.ok(M.pageMotionScenes(channel, 'detail', true).includes(channel === 'kiosk' ? 'dialog' : 'page'));
    const plan = D.newScheme(channel, '场景动效', '甲品牌');
    plan.motion = D.copy(scenes);
    const suite = D.pageSuites(channel)[0];
    D.applyPageSuite(plan, suite, false);
    assert.deepEqual(plan.motion, scenes, 'applying a suite preserves motion settings');
    D.applyPageSuite(plan, undefined, false);
    assert.deepEqual(plan.motion, scenes, 'applying system layout preserves motion settings');
    assert.ok(D.changes(undefined, plan).some(item => item.label === '场景动效 · 进入页面' && item.after === '横向滑动'));
  }
  console.log('PASS: selected motion preset, five scene types, legacy settings, page overrides, critical pages, suite independence and immutable releases.');
  const defaults = M.resolveMotionDurations(M.resolvePageMotion({ preset: 'standard' }, 'home'));
  assert.equal(defaults.enter, 185);
  assert.equal(defaults.dialogClose, 139);
  assert.equal(defaults.feedback, 115);
  const durationMs = { enter: 420, dialogClose: 260, feedback: 150 };
  const timed = { preset: 'standard', durationMs, pages: { menu: { speed: 'slow' } } };
  for (const channel of ['kiosk', 'emenu']) {
    assert.ok(M.validateMotion(channel, timed));
    const menuTiming = M.resolveMotionDurations(M.resolvePageMotion(timed, 'menu'));
    assert.equal(menuTiming.enter, 420);
    assert.equal(menuTiming.dialogClose, 260);
    assert.equal(menuTiming.feedback, 150);
    assert.equal(menuTiming.content, 245);
    assert.equal(M.resolvePageMotion(timed, 'finish').enter, 'none');
    for (const value of [49, 1001, 100.5, '300', null]) {
      assert.equal(M.validateMotion(channel, { durationMs: { enter: value } }), false);
    }
    assert.equal(M.validateMotion(channel, { durationMs: { unknown: 420 } }), false);
    assert.ok(M.validateMotion(channel, { durationMs: { enter: 50, back: 1000 } }));
    const plan = D.newScheme(channel, '按动作配置时长', '甲品牌');
    const previous = D.copy(plan);
    plan.motion = D.copy(timed);
    D.applyPageSuite(plan, D.pageSuites(channel)[0], false);
    assert.deepEqual(plan.motion.durationMs, durationMs);
    assert.ok(D.changes(previous, plan).some(change => change.label === '场景动效 · 进入页面时长' && change.after === '420 ms'));
    const scope = 'motion-duration-' + channel;
    const data = { schema: 1, revision: 0, schemes: [plan], releases: [] };
    D.publish(data, plan.id, '测试', '测试门店');
    delete plan.motion.durationMs.enter;
    S.writeData(scope, data, 0, storage);
    const saved = S.readData(scope, '甲品牌', storage);
    assert.equal(M.resolveMotionDurations(M.resolvePageMotion(saved.schemes[0].motion, 'menu')).enter, 245);
    assert.equal(saved.releases[0].snapshot.motion.durationMs.enter, 420);
  }
  console.log('PASS: per-action duration defaults, overrides, reset, validation and release snapshots.');

  const O = await import(pathToFileURL(join(dir, 'order-trial.mjs')));
  const tap = (order, action, options = {}, channel = 'kiosk') => {
    const next = O.advanceOrderTrial(order, channel, action, options);
    assert.ok(next, order.page + ' / ' + action);
    return next;
  };
  let order = tap(O.startOrderTrial('home'), 'start');
  assert.equal(order.page, 'orderType');
  order = tap(order, 'start', {value: '打包'});
  assert.equal(order.dining, '打包');
  const product = {name: '时蔬谷物碗', price: '¥28.00'};
  const detail = tap(order, 'detail', {product});
  assert.equal(tap(detail, 'back').page, 'menu');
  order = tap(tap(detail, 'add'), 'review');
  order = tap(order, 'quantity', {value: order.cart[0].id, group: 'more'});
  assert.equal(order.total, 56);
  assert.equal(order.cart[0].name, product.name);
  order = tap(order, 'continue');
  assert.equal(order.page, 'togoOption');
  order = tap(order, 'skip');
  assert.equal(order.page, 'enterName');
  order = tap(tap(order, 'skip'), 'method', {value: 'card'});
  assert.equal(order.page, 'tippingPanel');
  order = tap(tap(order, 'pick', {group: 'tip', value: '15%'}), 'continue');
  assert.equal(order.total, 64.4);
  assert.equal(tap(order, 'payment-failed').page, 'connectionError');
  order = tap(order, 'paid');
  assert.equal(order.page, 'signature');
  order = tap(tap(order, 'continue'), 'skip');
  assert.equal(tap(order, 'print').notice, '小票已打印（模拟）');
  assert.equal(tap(order, 'home').cart.length, 0);
  const entryActions = {
    screensaver:['start'], home:['start'], orderType:['start'], menu:['login'], detail:['add'], combo:['add'],
    review:['continue'], payment:['method',{value:'card-later'}], finish:['home'], waitList:['party'],
    tableService:['continue',{value:'送餐到桌'}], phoneInput:['skip'], reward:['skip'], enterName:['skip'],
    partySizeSelection:['skip'], togoOption:['skip'], chooseTable:['continue',{value:'A01'}], tippingPanel:['continue'],
    cardPayment:['paid'], afterCreditCardPay:['continue'], signature:['continue'], login:['skip'],
    paymentMember:['skip'], connectionError:['retry']
  };
  for (const [page] of D.pages('kiosk')) {
    const [action, options] = entryActions[page];
    assert.notEqual(tap(O.startOrderTrial(page), action, options).page, page);
  }
  let mobile = tap(O.startOrderTrial('home'), 'start', {}, 'emenu');
  mobile = tap(mobile, 'add', { product }, 'emenu');
  mobile = tap(tap(mobile, 'review', {}, 'emenu'), 'continue', {}, 'emenu');
  assert.equal(tap(mobile, 'method', {value:'scan'}, 'emenu').page, 'finish');
  console.log('PASS: 24 Kiosk entry routes, live cart, payment branches, receipt and eMenu checkout.');

  console.log('PASS: multi-store plans, partial pages, overlaps, timezone and latest fallback.');
  console.log('PASS: activity boundaries, overlap, fallback, channel isolation and time zones.');
  console.log('PASS: seed stability; 24 pages; persistence; brand/store/channel isolation; revision conflicts; immutable snapshots; independent versions; duplicate publish; validation; storage failure; corrupt data.');
}finally{await rm(dir,{recursive:true,force:true});}
