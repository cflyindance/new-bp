(() => {
  'use strict';
  const internal = new WeakSet();
  const nativePass = '.categoryBtn___xsofI, .searchIcon___DImCX, .LangSwitchItem___aXq1b, .languageBtn___tHvAV, input, textarea, canvas';
  const fields = {
    phoneInput: '.showPhone___HQ8g5',
    login: '.showPhone___HQ8g5'
  };
  const nativeActions = {
    screensaver: [['.screenSaver___SYhfC', 'start']],
    home: [['.orderingBtn___jUzMM', 'start']],
    orderType: [['.card___06Eu-', 'start', ['堂食', '打包']]],
    menu: [['.footBtn___m6PQj, [class*="cartBtn___"], [class*="orderView___"]', 'review']],
    review: [['.footContent___zTbaJ', 'continue']],
    tableService: [['.serviceType___2Mqyy', 'continue', ['柜台自取', '送餐到桌']]],
    chooseTable: [['.table___CuEQe', 'continue', 'text'], ['.skipBtn___eqrsV', 'skip']],
    togoOption: [['.never___vAk1R', 'skip'], ['.noActived___4D8mZ, [class*="actived___"]', 'continue']],
    phoneInput: [['.never___cxSDJ', 'skip'], ['[class*="btnNoConfirm___"], [class*="btnConfirm___"]', 'continue', 'input']],
    enterName: [['.never___vP-xG', 'skip'], ['.confirmCusTip___OnT-S, [class*="confirmCus___"]', 'continue', 'input']],
    login: [['.never___a10Py', 'skip'], ['.confirmBtn___bbIGb', 'continue', 'input']],
    reward: [['.skipBtn___Cz-ty', 'skip'], ['.btnNotConfirm___nzxTe, [class*="btnConfirm___"]', 'continue']],
    partySizeSelection: [['.never___ElcYN', 'skip'], ['.btnConfirm___buD-5', 'continue']],
    payment: [['.paymentType___ixjpM', 'method', ['card', 'cash']]],
    tippingPanel: [['.confirmBtnContainer___i5mLL', 'continue']],
    cardPayment: [['.dividerArrow___svDKD', 'back']],
    signature: [['.editBtn___Uwo6j', 'continue']],
    afterCreditCardPay: [['.editBtn___Uwo6j', 'continue']],
    paymentMember: [['.secondaryButton___Xilnw', 'skip'], ['.primaryButton___4Uuok', 'continue', 'input']],
    finish: [['.close___mL5p5', 'home']],
    waitList: [['.back___bGiVv', 'back']],
    connectionError: [['.tryAgainBtn___n5542', 'retry'], ['.failureActionBtn___5p-2o', 'home'], ['.bottomBtn___Ca5CN', 'cash']]
  };
  const customActions = {
    start: 'start', wake: 'start', print: 'print', 'to-review': 'back', 'to-payment': 'continue',
    'flow-next': 'skip', 'pt-confirm': 'continue', 'pt-card-success': 'paid',
    'native-detail-add': 'add', cart: 'review', 'pay-now': 'continue', home: 'home', 'trial-wait': 'wait', 'trial-login': 'login'
  };

  function readField(root, page) {
    const input = root.querySelector('.pt-input, .em main input, #root input[type=tel], .searchIpt___598h-, #root input[placeholder]');
    return input?.value || (fields[page] && root.querySelector(fields[page])?.textContent.trim()) || '';
  }

  function makePanel(root, className) {
    const doc = root.ownerDocument ?? root;
    const panel = doc.createElement('div');
    panel.dataset.trialPanel = '';
    panel.className = className;
    return panel;
  }

  function button(panel, label, action, value) {
    const node = panel.ownerDocument.createElement('button');
    node.type = 'button';
    node.dataset.trialAction = action;
    if (value) node.dataset.trialValue = value;
    node.textContent = label;
    panel.append(node);
  }

  function styleNative(root) {
    if (root.getElementById('bd-preview-order-theme')) return;
    const link = root.createElement('link');
    link.id = 'bd-preview-order-theme';
    link.rel = 'stylesheet';
    link.href = new URL('preview-order.css', location.href).href;
    root.head.append(link);
  }

  function clear(root) {
    for (const panel of root.querySelectorAll('[data-trial-panel]')) panel.remove();
    root.body?.removeAttribute('data-bd-trial-scan');
    for (const picked of root.querySelectorAll('.bd-trial-picked')) picked.classList.remove('bd-trial-picked');
  }

  function nativeOrderBar(root, count, total) {
    // Keep the native menu alive while re-rendering its order footer from the trial cart.
    const footer = root.createElement('footer');
    footer.className = 'footBtnBox___56UJ9 bd-trial-order-bar';
    footer.dataset.trialPanel = '';
    footer.setAttribute('aria-label', '当前订单');

    const badge = root.createElement('div');
    badge.className = 'cartIcon___bQToJ';
    badge.setAttribute('aria-label', '已选 ' + count + ' 份餐品');
    const icon = root.createElement('img');
    icon.className = 'cart___vQfr4';
    icon.src = new URL('assets/native/cart-bag.png', location.href).href;
    icon.alt = '';
    const quantity = root.createElement('span');
    quantity.className = 'count___p40h4';
    quantity.textContent = String(count);
    badge.append(icon, quantity);

    const actions = root.createElement('div');
    actions.className = 'rightBtns___0siV6';
    const review = root.createElement('button');
    review.type = 'button';
    review.className = 'footContent___8EC3U actived___C4Qjl';
    review.dataset.trialAction = 'review';
    const label = root.createElement('span');
    label.className = 'text___7DjJ9';
    label.textContent = '查看订单';
    const amount = root.createElement('span');
    amount.className = 'total___AKAyR';
    amount.textContent = '$' + total.toFixed(2);
    review.append(label, amount);
    actions.append(review);
    footer.append(badge, actions);
    return footer;
  }

  function setup(root, ctx) {
    const order = ctx.motion.order;
    if (!order) return;
    const native = root.nodeType === 9;
    if (native) styleNative(root);
    const host = native ? root.body : root;
    clear(root);
    if (native && (ctx.page === 'tippingPanel' || ctx.page === 'afterCreditCardPay')) {
      for (const tip of root.querySelectorAll('.tipBtn___d5iv1')) {
        const value = tip.textContent.trim();
        tip.classList.toggle('bd-trial-picked', value === order.picks.tip ||
          (value === '自定义' && /^\$[0-9.]+$/.test(order.picks.tip ?? '')));
      }
    }

    if (ctx.page === 'partySizeSelection' && native) {
      for (const key of root.querySelectorAll('.btnWrapper___Nxk5Q'))
        key.classList.toggle('bd-trial-picked', key.textContent.trim() === order.picks.party);
    }
    if (ctx.page === 'menu' && native) {
      const count = order.cart.reduce((sum, item) => sum + item.quantity, 0);
      if (count > 0) host.append(nativeOrderBar(root, count, order.total));
      else {
        const panel = makePanel(root, 'bd-trial-footer');
        button(panel, '会员登录', 'login');
        host.append(panel);
      }
    }
    if (ctx.page === 'cardPayment') {
      const scan = order.method === 'scan';
      const panel = makePanel(root, scan ? 'bd-trial-wait' : 'bd-trial-footer');
      if (scan) {
        if (native) root.body.dataset.bdTrialScan = '';
        const title = panel.ownerDocument.createElement('strong');
        title.textContent = '等待扫码支付';
        panel.append(title);
      }
      if (native || order.method === 'scan') button(panel, '模拟支付成功', 'paid');
      button(panel, '模拟支付失败', 'payment-failed');
      if (native || order.method === 'scan') button(panel, '取消支付', 'back');
      host.append(panel);
    }
    if (ctx.page === 'waitList' && native) {
      const panel = makePanel(root, 'bd-trial-wait');
      const label = panel.ownerDocument.createElement('label');
      label.textContent = '联系电话';
      const input = panel.ownerDocument.createElement('input');
      input.type = 'tel';
      input.placeholder = '请输入手机号码';
      input.autocomplete = 'off';
      input.value = order.inputs.waitList ?? '';
      input.dataset.trialWaitPhone = '';
      label.append(input);
      panel.append(label);
      button(panel, '用餐人数 · ' + (order.picks.party || '2') + ' 位', 'party');
      button(panel, '登记', 'continue');
      button(panel, '返回首页', 'home');
      host.append(panel);
    }
    if (ctx.page === 'home' && native) {
      const panel = makePanel(root, 'bd-trial-footer');
      button(panel, '等位登记', 'wait');
      host.append(panel);
    }
    if (ctx.page === 'payment' && ctx.channel === 'kiosk') {
      const panel = makePanel(root, 'bd-trial-footer bd-trial-secondary');
      if (native) button(panel, '扫码支付', 'method', 'scan');
      button(panel, '刷卡后选择小费', 'method', 'card-later');
      host.append(panel);
    }
    if (ctx.page === 'chooseTable' && !native && !order.picks.table) {
      for (const node of root.querySelectorAll('.pt-table[aria-pressed=true]')) {
        node.setAttribute('aria-pressed', 'false');
        node.classList.remove('is-selected');
      }
    }
    if (ctx.page === 'finish' && native) {
      const receipts = Array.from(root.querySelectorAll('.finishBtn___Sb0cg > div'));
      const paper = receipts.at(-2);
      const skip = receipts.at(-1);
      if (paper) paper.dataset.trialAction = 'print';
      if (skip) skip.dataset.trialAction = 'home';
    }
    if (!native) {
      root.querySelector('.em[data-page=login] input')?.removeAttribute('readonly');
      const hasDetail = ['detail', 'combo'].includes(ctx.page);
      if (hasDetail || ctx.page === 'signature' || ctx.page === 'afterCreditCardPay')
        for (const canvas of root.querySelectorAll('canvas.pt-signature')) wireSignature(canvas);
    }
  }

  function wireSignature(canvas) {
    if (internal.has(canvas)) return;
    internal.add(canvas);
    const pen = canvas.getContext('2d');
    if (!pen) return;
    canvas.style.touchAction = 'none';
    pen.strokeStyle = '#242424';
    pen.lineWidth = 4;
    pen.lineCap = 'round';
    let drawing = false;
    const point = event => {
      const rect = canvas.getBoundingClientRect();
      return [(event.clientX - rect.x) * canvas.width / rect.width, (event.clientY - rect.y) * canvas.height / rect.height];
    };
    canvas.addEventListener('pointerdown', event => {
      drawing = true;
      canvas.setPointerCapture(event.pointerId);
      pen.beginPath();
      pen.moveTo(...point(event));
    });
    canvas.addEventListener('pointermove', event => {
      if (!drawing) return;
      pen.lineTo(...point(event));
      pen.stroke();
    });
    for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
      canvas.addEventListener(event, () => { drawing = false; });
  }

  function editLocal(root, target) {
    if (target.closest('[data-k=pt-key]')) {
      const key = target.closest('[data-k=pt-key]').dataset.value;
      const input = root.querySelector('.pt-input');
      if (input) input.value = key === '清空' ? '' : key === '⌫' ? input.value.slice(0, -1) : (input.value + key).slice(0, 15);
      return true;
    }
    if (target.closest('[data-k=native-clear]')) {
      const canvas = root.querySelector('canvas.pt-signature');
      canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
      return true;
    }
    if (target.closest('[data-k=pt-custom-tip]') || target.closest('.tipBtn___d5iv1')?.textContent.trim() === '自定义') {
      const panel = makePanel(root, 'bd-trial-wait');
      const label = panel.ownerDocument.createElement('label');
      label.textContent = '自定义小费';
      const input = panel.ownerDocument.createElement('input');
      input.type = 'number'; input.min = '0'; input.max = '100'; input.step = '0.01';
      input.dataset.trialTipAmount = '';
      label.append(input); panel.append(label);
      button(panel, '确定', 'custom-tip');
      (root.body ?? root).append(panel); input.focus();
      return true;
    }
    return false;
  }

  function customAction(root, control, ctx) {
    const { page, channel } = ctx;
    const key = control.dataset.k;
    if (key === 'pt-select') {
      const { group, value } = control.dataset;
      if (group === 'method') return { action: 'method', value };
      if (group === 'dining' && page === 'orderType') return { action: 'start', value };
      return { action: 'pick', group, value };
    }
    if (key === 'to-menu') return { action: page === 'orderType' ? 'start' : page === 'login' ? 'skip' : 'back' };
    if (key === 'qty-plus' || key === 'qty-minus')
      return { action: 'quantity', group: key === 'qty-plus' ? 'more' : 'less', value: control.dataset.id };
    if (key === 'native-feedback' && page === 'reward') return { action: 'continue' };
    if (key === 'native-feedback' && page === 'paymentMember') return { action: 'continue' };
    if (key === 'home' && page === 'connectionError' && control.matches('.pt-primary')) return { action: 'retry' };
    const action = customActions[key];
    if (action) return { action, ...(action === 'continue' ? { value: readField(root, page) } : {}) };
    if (channel === 'emenu' && control.matches('.em footer button')) {
      const routes = { home: 'start', menu: 'review', detail: 'add', review: 'continue', payment: 'continue', finish: 'home', login: 'continue' };
      return { action: routes[page], value: readField(root, page) };
    }
  }

  function actionFor(root, target, ctx) {
    const synthetic = target.closest('[data-trial-action]');
    if (synthetic) {
      if (synthetic.dataset.trialAction === 'custom-tip') {
        const amount = Number(root.querySelector('[data-trial-tip-amount]')?.value);
        if (!Number.isFinite(amount) || amount < 0 || amount > 100) return;
        return { action: 'pick', group: 'tip', value: '$' + amount.toFixed(2) };
      }
      return { action: synthetic.dataset.trialAction, value: synthetic.dataset.trialValue ??
        root.querySelector('[data-trial-wait-phone]')?.value ?? readField(root, ctx.page) };
    }
    if (target.closest('[data-motion-back]')) return { action: 'back' };
    if (root.nodeType !== 9) {
      const method = target.closest('.em [data-payment-method]');
      if (method) return { action: 'method', value: method.dataset.paymentMethod };
      const control = target.closest('[data-k], .em footer button');
      return control && customAction(root, control, ctx);
    }
    if (target.closest('.indicatorWrapper___HcSs9, .logoBox___sS0OZ')) return { action: ctx.page === 'menu' ? 'home' : 'back' };
    if (target.closest('.backPrePage___sgnph, .backPrePage___ysViH')) return { action: 'back' };
    if (target.closest('.addCart___96Sp9, .orderView___gOi2k') && ['detail', 'combo'].includes(ctx.page))
      return { action: 'add', quantity: Number(root.querySelector('.count___riSe7')?.textContent || '1') };
    if (ctx.page === 'review') {
      const button = target.closest('button[aria-label=Add], button[aria-label=Remove]');
      const row = target.closest('.orderItemInfoBx___JkGs9');
      if (button && row) {
        const index = [...root.querySelectorAll('.orderItemInfoBx___JkGs9')].indexOf(row);
        return { action: 'quantity', group: button.getAttribute('aria-label') === 'Add' ? 'more' : 'less',
          value: ctx.motion.order.cart[index]?.id };
      }
    }
    const party = ctx.page === 'partySizeSelection' && target.closest('.btnWrapper___Nxk5Q');
    if (party && /^\d+$/.test(party.textContent.trim()))
      return { action: 'pick', group: 'party', value: party.textContent.trim() };
    const tip = target.closest('.tipBtn___d5iv1');
    if (tip && tip.textContent.trim() !== '自定义') return { action: 'pick', group: 'tip', value: tip.textContent.trim() };
    for (const [selector, action, field] of nativeActions[ctx.page] ?? []) {
      const control = target.closest(selector);
      if (!control) continue;
      const value = Array.isArray(field) ? field[[...root.querySelectorAll(selector)].indexOf(control)]
        : field === 'input' ? readField(root, ctx.page) : field === 'text' ? control.textContent.trim() : undefined;
      return { action, value };
    }
    if (target.closest(nativePass + ', .btnWrapper___Nxk5Q, .backBtn___si-yA, .togoItem___N0wr6, .tableTab___6TtV1, [aria-label=Add], [aria-label=Remove]'))
      return { pass: true };
  }

  window.BdOrderControls = { setup, clear, actionFor, editLocal };
})();
