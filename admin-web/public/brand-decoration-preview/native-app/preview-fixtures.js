/* 原生组件预览的数据适配；不定义或覆盖页面样式。金额为美元演示数据。 */
function addMenuSamples(state, goods) {
  const menu = state.menuGroup[0];
  const rice = menu.menuCategories[0];
  const samples = [
    [rice.id, rice.name, [['香菇卤肉饭', 26], ['咖喱鸡肉饭', 29], ['照烧鸡肉饭', 28], ['番茄牛腩饭', 32]]],
    ['noodles', '面食', [['红烧牛肉面', 30], ['葱油拌面', 18], ['菌菇鸡汤面', 24], ['麻酱凉面', 20]]],
    ['sides', '小食', [['香酥鸡块', 14], ['清爽蔬菜沙拉', 18], ['脆皮春卷', 12], ['椒盐薯条', 10]]],
    ['soups', '汤品', [['紫菜蛋花汤', 9], ['玉米鸡汤', 12], ['番茄豆腐汤', 10], ['菌菇清汤', 11]]],
    ['drinks', '饮品', [['冰柠檬茶', 8], ['桂花乌龙', 9], ['鲜榨橙汁', 12], ['无糖气泡水', 6]]],
    ['desserts', '甜品', [['椰奶布丁', 10], ['红豆小丸子', 12], ['芝麻麻薯', 9], ['芒果西米露', 13]]],
  ];

  for (const [key, name, dishes] of samples) {
    const category = key === rice.id ? rice : { id: 'preview-' + key, name, saleItems: [] };
    if (category !== rice) menu.menuCategories.push(category);
    for (const [itemName, price] of dishes) {
      const sequence = category.saleItems.length + 1;
      category.saleItems.push({
        ...goods[0],
        id: category.id + '-' + sequence,
        name: itemName,
        displayName: itemName,
        categoryId: category.id,
        menuCategoryId: category.id,
        price,
        basePrice: price,
        sequence,
      });
    }
  }
  state.currentCategoryList = menu.menuCategories;
  state.currentSaleItems = menu.menuCategories.flatMap(category => category.saleItems);
}

const previewParams = new URLSearchParams(location.search);
const suitePreview = previewParams.get('suitePreview') === '1';
const suiteLocaleKey = 'bd-kiosk-suite-preview-locale';
const suiteLanguages = [['zh_cn', '简体中文'], ['en', 'English']];
function suiteLocale() {
  const remembered = suitePreview ? sessionStorage.getItem(suiteLocaleKey) : undefined;
  return suiteLanguages.some(([id]) => id === remembered) ? remembered : 'zh_cn';
}
if (suitePreview) {
  // The isolated native page mounts the home component without the application shell's language modal.
  document.addEventListener('click', event => {
    if (!event.target.closest?.('[class*="languageBtn___"]')) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (document.querySelector('[data-suite-language-picker]')) return;
    const dialog = document.createElement('dialog');
    dialog.dataset.suiteLanguagePicker = '';
    dialog.setAttribute('aria-label', '选择语言');
    dialog.style.cssText = 'margin:auto;max-width:90%;padding:24px;border:0;border-radius:12px;color:#162032;background:white;box-shadow:0 12px 38px #0004';
    const title = document.createElement('h2');
    title.textContent = '选择语言';
    dialog.append(title);
    for (const [id, label] of suiteLanguages) {
      const choice = document.createElement('button');
      choice.type = 'button';
      choice.textContent = label;
      choice.style.cssText = 'padding:12px;margin:4px;font:inherit;cursor:pointer';
      choice.onclick = () => {
        sessionStorage.setItem(suiteLocaleKey, id);
        location.reload();
      };
      dialog.append(choice);
    }
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
  }, { capture: true });
}

const trialParam = new URLSearchParams(location.search).get('trial');
let trial;
if (trialParam && trialParam !== '1') {
  try { trial = JSON.parse(trialParam); } catch {}
}

function trialItem(sample, item, id) {
  return {...sample, id, name: item.name, displayName: item.name, price: item.price, basePrice: item.price,
    quantity: item.quantity || 1, isCombo: item.combo === true};
}

window.KioskNativeFixtures = {
  locale: suiteLocale,
  prepare(state, page, goods) {
    if (page === 'menu') {
      addMenuSamples(state, goods);
      if (trialParam === '1') {
        const combo = {...goods[0], id: 'preview-combo', name: '招牌双拼套餐', displayName: '招牌双拼套餐',
          price: 42, basePrice: 42, isCombo: true, quantity: 1};
        state.menuGroup[0].menuCategories[0].saleItems.push(combo);
        state.currentSaleItems.push(combo);
      }
    }
    if (suitePreview) {
      const brand = previewParams.get('suiteBrand')?.trim().slice(0, 20);
      if (brand && state.merchantProfile) state.merchantProfile.name = brand;
      if (state.language) state.language.currentLanguage = suiteLocale();
    }
    const cfg = state.selfConfig;
    if (suitePreview && page === 'menu') {
      const unavailable = state.menuGroup[0].menuCategories[0].saleItems[1];
      if (unavailable) {
        unavailable.outOfStock = true;
        cfg.soldOut = [...(cfg.soldOut ?? []), unavailable.id];
      }
    }
    const set = (id, value) => { cfg.configList.find(c => c.id === id).value = value; cfg.configMap['id_' + id] = value; };
    set(4, [0, 1]); set(8, 1); state.menuGroup.forEach(group => group.menuCategories.forEach(category => { category.groupId = group.id; }));
    if (page === 'afterCreditCardPay') {
      const scene = new URLSearchParams(location.search).get('postPaymentScene') || 'both';
      set(5, scene !== 'signature');
      set(23, scene !== 'tip');
      set(24, 1);
    }
    if (page === 'screensaver') set(35, {...cfg.configMap.id_35, dataSource: 'local', delayTime: 0});
    cfg.charge = [{id: 2, select: {id: -1, rate: 0}}, {id: 3, select: {id: -1, rate: 0}}];
    const previewItems = page === 'menu' ? state.currentSaleItems : goods;
    previewItems.forEach(item => Object.assign(item, {hiddenItem: false, remark: {optionName: '', optionType: 'NOTE', price: 0, quantity: 1}, selectedOptionList: [], sectionDetail: [], taxIds: [], printerIds: [], fieldDisplayNameGroups: [], comboSections: []}));
    if (!['home', 'screensaver', 'orderType', 'menu', 'detail', 'combo', 'login'].includes(page)) state.currentOrder.itemList = goods;
    state.currentItem = {...goods[0], ...(page === 'combo' ? {isCombo: true, comboType: 'CHOICE_SELECTION', name: '招牌双拼套餐', comboSections: [{id: 101,name:'选择配菜',min:1,max:1,minNumOfSelectionAllowed:1,maxNumOfSelectionAllowed:1,numOfItemAllowed:1,comboSectionSaleItems:[{saleItemId:goods[1].id,addPrice:0}]}]} : {})};
    state.currentOrder.originalItemList = goods;
    Object.assign(state.currentOrder.saveOrderResult, {id: 38038, status: 'PAID', orderStatus: 'PAID', totalPrice: 60, subTotal: 60, tax: 0, totalTax: 0, totalTips: 0, remainingAmount: 0, customer: {phone: []}, discountList: []});
    if (trial) {
      const lines = Array.isArray(trial.cart) ? trial.cart.map(item => trialItem(goods[0], item, 'trial-' + item.id)) : [];
      if (trial.dining === '打包') {
        state.currentOrder.orderType = 'TO_GO';
        state.systemConfig.IS_EXEMPT_TAX_ON_TAKEOUT_ORDER = {booleanValue: false};
        if (page !== 'togoOption') cfg.charge = cfg.charge.map(charge => ({...charge, select: {id: 0, rate: 0}}));
      }
      state.currentOrder.tipAmount = Number(trial.tip) || 0;
      state.currentOrder.itemList = lines;
      state.currentOrder.originalItemList = lines;
      if (trial.product && ['detail','combo'].includes(page)) {
        state.currentItem = {...trialItem(state.currentItem, trial.product, state.currentItem.id),
          comboSections: state.currentItem.comboSections};
      }
      if (Number.isFinite(trial.total)) {
        const total = trial.total;
        Object.assign(state.currentOrder.saveOrderResult, {
          total, amount: total, totalPrice: total, subTotal: total,
          paidAmount: trial.paid ? total : 0, remainingAmount: trial.paid ? 0 : total,
          totalTips: state.currentOrder.tipAmount, itemList: lines
        });
      }
    }
    state.togoList = cfg.charge.map(c => ({...c, select: {}}));
    state.allSysConfig = {...state.allSysConfig, RECEIPT_PRINT: 'true', ...(page === 'paymentMember' ? {CRM_INTEGRATION_SERVICE_ENABLED: 'true'} : {})};
    if (page === 'reward') state.crm = {...state.crm,memberCRMInfo: {_id: 'preview-member',id:'preview-member',pointBalance:200,phone:'2125550100'}};
    if (page === 'paymentMember') {
      state.currentOrder.paymentMemberCardRecord = {paymentRecordId: 'preview-card', orderId: 38038, orderStatus: 'PAID', isFullCreditPayment: true, guideSettings: {enabled: true, terminalRegistrationGuide: {enabled: true}}};
      state.currentOrder.paymentTypeTrail = ['CREDIT_CARD'];
    }
    window.__nativeFixtureResponse = url => {
      if (url.includes('marginapp/fetchConfig')) return {result: {successful: true}, marginAppConfigTypes: [{product: 'KIOSKLITE', data: JSON.stringify(cfg)}]};
      if (url.includes('payment-member/query')) return {code: 0, data: {resultType: 'NO_STRONG', isPrimaryCardPayment: true, results: []}};
      return {result: {successful: false}, data: [], msg: '原生预览：未连接业务服务'};
    };
    return state;
  },
  pageState(page) {
    if (page === 'reward') return {crmType:1};
    if (page === 'cardPayment') return {tipsLoading: false};
    if (page === 'waitList') return {manualRefresh: false};
    if (page === 'detail') return {totalPrice: (trial?.product?.price ?? 28).toFixed(2)};
    if (trial && page === 'payment') return {cardSubtotal: trial.total, cashSubtotal: trial.total};
    if (page === 'chooseTable') return {
      tabIndex: 1, tableLayout: {width: 900, height: 1050},
      areaList: [{id: 1, name: '大厅', tables: [1, 2, 3, 4].map((id, i) => ({id, name: 'A0' + id, number: 'A0' + id, guestNumber: 4, orders: [], x: .12 + Math.floor(i / 2) * .3, y: .18 + i % 2 * .35, width: .16, height: .16, shape: 'SQUARE'}))}]
    };
    return {};
  },
  note(page) {
    return page === 'waitList' ? '原项目排队页为外部 ePager iframe；当前无门店连接，仅展示原生容器，不包含外部系统页面。' : '';
  }
};
