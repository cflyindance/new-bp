/* Presentation only. Parent sends a scoped draft; no order/payment APIs are available. */
(()=>{'use strict';const screen=document.querySelector('#screen');let width=540,height=960;
function fit(){const scale=Math.min(innerWidth/width,innerHeight/height);Object.assign(screen.style,{width:width+'px',height:height+'px',left:(innerWidth-width*scale)/2+'px',top:(innerHeight-height*scale)/2+'px',transform:'scale('+scale+')'});}
const esc=value=>KioskDemo.esc(String(value));
function mobile(s,page,palette,landscape,trial){const theme=s.styles[page].theme,colors={jade:['#f7f4eb','#204d40','#fff'],noir:['#191c1b','#d3b67a','#191c1b'],terra:['#fbf1e4','#9c4831','#fff']}[theme],style=palette ? `--paper:${palette.background};--ink:${palette.ink};--on:${palette.onPrimary};--primary:${palette.primary};--accent:${palette.accent};--surface:${palette.surface};--line:${palette.line}` : `--paper:${colors[0]};--ink:${s.primary};--on:${colors[2]}`;
let body='',action='开始点餐';const total = trial ? KioskDemo.money(trial.total) : '¥60.00';const meal=(i)=>`<div class="food"><div class="meal" style="background-position:${i%2?'100%':'0'} ${i>1?'100%':'0'}"></div><b>${['炙烤鸡腿饭','时蔬谷物碗','慢炖牛肉饭','南瓜浓汤'][i]}</b><div class="em-food-action"><small>¥${[32,28,42,18][i]}.00</small><button type="button" class="em-add" aria-label="加购" tabindex="-1">＋</button></div></div>`;
if(page==='home')body='<span class="eyebrow">GOOD FOOD, GOOD MOMENTS</span><h1>一餐一味，<br>认真款待。</h1><p>新鲜现做，把好味道带到你面前。</p><div class="hero"></div>';
if(page==='menu'){
  const category = trial && BdMotionPreview.category() || 'recommended';
  const tabs = [['recommended', '主厨推荐'], ['light', '当季轻食'], ['drink', '饮品']];
  const choices = category === 'light' ? [1,3] : category === 'drink' ? [] : [0,1,2,3];
  body='<div class="menu-tabs">'+tabs.map(([id,name]) => trial
    ? '<button type="button" data-motion-category="'+id+'" aria-pressed="'+(category === id)+'">'
      +(id === 'recommended' ? '<b>'+name+'</b>' : name)+'</button>'
    : (id===category?'<b>':'<span>')+name+(id===category?'</b>':'</span>')).join('')+'</div>'
    + '<div class="grid">'+(choices.length ? choices.map(meal).join('') : '<p>当前分类暂无商品</p>')+'</div>';
  action='查看购物车 · '+total;
}
if(page==='detail'){body='<div class="hero"></div><h1>'+esc(trial?.product?.name ?? '炙烤鸡腿饭')+'</h1><p data-emenu-copy="detail-note">鲜嫩鸡腿，搭配当季时蔬与热米饭。</p><div class="row"><b>口味</b><span>原味　微辣</span></div><div class="row"><b>份量</b><span>标准份</span></div>';action='加入购物车 · '+KioskDemo.money(trial?.product?.price ?? 32);}
if(page==='review'){
  const lines = trial ? trial.cart.map(item => '<div class="row"><b>'+esc(item.name)+'</b><div class="bd-trial-qty">'
    +'<button type="button" data-k="qty-minus" data-id="'+esc(item.id)+'" aria-label="减少数量">−</button><span>'+item.quantity+'</span>'
    +'<button type="button" data-k="qty-plus" data-id="'+esc(item.id)+'" aria-label="增加数量">+</button></div><span>'+KioskDemo.money(item.price*item.quantity)+'</span></div>').join('')
    : '<div class="row"><b>炙烤鸡腿饭 × 1</b><span>¥32.00</span></div><div class="row"><b>时蔬谷物碗 × 1</b><span>¥28.00</span></div>';
  body='<span class="eyebrow">YOUR ORDER</span><h1>确认这一餐</h1>'+(lines||'<p>购物车为空</p>')+'<div class="row"><b>合计</b><b>'+total+'</b></div>';action='确认订单';}
if(page==='payment'){
  const methodRow = (id, name) => '<div class="row" data-payment-method="'+id+'"><b>'+name+'</b>'
    +(trial?'<button type="button" data-trial-action="method" data-trial-value="'+id+'">模拟支付</button>':'<span>○</span>')+'</div>';
  body='<span class="eyebrow">CHECKOUT</span><h1>选择支付方式</h1><p>应付金额</p><h1>'+total+'</h1>'
    +methodRow('card','信用卡／借记卡')+methodRow('scan','扫码支付');action='模拟支付';
}
if(page==='finish'){body='<div class="success"><i>✓</i><p>THANK YOU FOR YOUR ORDER</p><h2>下单成功</h2><p>您的取餐号</p><h1>A038</h1><p>请留意取餐屏叫号</p></div>';action='返回菜单';}
if(page==='login'){body='<span class="eyebrow">MEMBERSHIP</span><h1>欢迎回来</h1><p>登录会员，享受专属礼遇。</p><input aria-label="演示手机号" placeholder="输入手机号码" readonly>';action='登录（演示）';}
return `<div class="em em-layout-${theme}${landscape ? ' em-landscape' : ''}" data-page="${esc(page)}" style="${style}"><header><strong>${esc(s.brandName)}</strong><span>电子菜单 · 演示</span></header><main>${body}</main><footer><button tabindex="-1">${page === 'menu' || page === 'detail'
    ? `<span data-emenu-copy>${action.split(' · ')[0]}</span> · ${action.split(' · ')[1]}`
    : action}</button></footer></div>`;
}
function applyNativePalette(frame, palette) {
  const doc = frame.contentDocument;
  if (!doc?.head) return;
  let theme = doc.getElementById('bd-native-palette');
  let rules = doc.getElementById('bd-native-palette-rules');
  if (!palette) {
    theme?.remove();
    rules?.remove();
    return;
  }
  if (!theme) {
    theme = doc.createElement('style');
    theme.id = 'bd-native-palette';
    doc.head.append(theme);
  }
  if (!rules) {
    rules = doc.createElement('link');
    rules.id = 'bd-native-palette-rules';
    rules.rel = 'stylesheet';
    rules.href = new URL('native-palette.css', location.href).href;
    doc.head.append(rules);
  }
  // The original screen stays light. Only change the colors its controls use.
  const tokens = {
    '--primary-color': palette.primary,
    '--primary-selected-color': palette.primary,
    '--primary-secondary-color': palette.selectedFill,
    '--primary-color-darker': palette.primary,
    '--background-crm-login': palette.labelFill,
    '--bd-native-on-primary': palette.onPrimary,
    '--bd-native-on-selected': palette.selectedText,
    '--bd-native-on-label': palette.labelText,
    '--bd-native-accent': palette.nativeAccent,
    '--bd-native-muted': '#30343a'
  };
  const colors = Object.entries(tokens)
    .filter(([, color]) => /^#[0-9a-f]{6}$/i.test(color))
    .map(([name, color]) => `${name}: ${color} !important;`)
    .join('\n');
  theme.textContent = ':root, .appContent___4gt1b { ' + colors + ' }';
}
const nativeContent = new WeakMap();
function updateNativeContent(doc, elements, reportDefaults, selection) {
  const previous = nativeContent.get(doc);
  previous?.observer.disconnect();
  previous?.restore();
  nativeContent.delete(doc);
  if (!selection && !reportDefaults && !elements.some(field => typeof field.value === 'string')) return;
  const applied = new Map();
  let marked = new Set();
  const click = event => selectPreviewField(event, selection?.request);
  const style = selection ? doc.createElement('style') : null;
  if (style) {
    style.textContent = `
      [data-bd-select-field] { cursor: pointer; }
      [data-bd-select-field]:hover, [data-bd-selection] { outline: 2px solid #1677ff; outline-offset: 2px; }
      [data-bd-selection="field"] { outline-width: 3px; }
    `;
    doc.head.append(style);
    doc.addEventListener('click', click, true);
  }
  const apply = () => {
    const defaults = {};
    const nextMarked = new Set();
    for (const {id, kind, group, selector, original: expectedOriginal, value} of elements) {
      if (kind !== 'text') continue;
      let text;
      for (const candidate of doc.querySelectorAll(selector)) {
        text = Array.from(candidate.childNodes).find(node => {
          if (node.nodeType !== 3) return false;
          const existing = applied.get(node);
          const original = existing && node.textContent === existing.value ? existing.original : node.textContent;
          return expectedOriginal ? original.trim() === expectedOriginal : original.trim().length > 0;
        });
        if (text) break;
      }
      if (!text) continue;
      const existing = applied.get(text);
      const original = existing && text.textContent === existing.value ? existing.original : text.textContent;
      defaults[id] = original.trim();
      if (selection && text.parentElement) {
        const target = text.parentElement;
        markPreviewField(target, { id, group }, selection);
        nextMarked.add(target);
      }
      if (typeof value !== 'string' || text.textContent === value) continue;
      applied.set(text, { original, value });
      text.textContent = value;
    }
    for (const target of marked) {
      if (!nextMarked.has(target)) clearPreviewField(target);
    }
    marked = nextMarked;
    reportDefaults?.(defaults);
  };
  const observer = new MutationObserver(apply);
  apply();
  observer.observe(doc.documentElement, { subtree: true, childList: true, characterData: true });
  nativeContent.set(doc, { observer, restore: () => {
    if (style) {
      doc.removeEventListener('click', click, true);
      style.remove();
    }
    for (const target of marked) clearPreviewField(target);
    for (const [node, entry] of applied) {
      if (node.textContent === entry.value) node.textContent = entry.original;
    }
  }});
}
function styleNativeHeader(doc, palette) {
  doc.getElementById('bd-native-header-style')?.remove();
  if (!palette || ![palette.primary, palette.onPrimary].every(color => /^#[0-9a-f]{6}$/i.test(color))) return;
  const style = doc.createElement('style');
  style.id = 'bd-native-header-style';
  style.textContent = `
    :is(.logoBox___sS0OZ,.logoBox___vs4kp,.header___BrXnk) {
      background-color: ${palette.primary};
      color: ${palette.onPrimary};
      box-shadow: ${palette.divider ? 'inset 0 -1px 0 ' + palette.onPrimary + '40' : 'none'};
    }
    :is(.logoBox___sS0OZ,.logoBox___vs4kp,.header___BrXnk) :is(img[class*="backPrePage"],img[class*="homeBtn"]) {
      filter: ${palette.onPrimary === '#ffffff' ? 'brightness(0) invert(1)' : 'brightness(0)'};
    }
  `;
  doc.head.append(style);
}
function applyIndustryPreview(root, industry, design, accent) {
  if (!design || !Number.isInteger(design.tile) || design.tile < 0 || design.tile > 13) return;
  root.dataset.industrySuite = industry;
  root.style.setProperty('--industry-accent', accent ?? design.accent);

  const set = (selector, value) => {
    const target = root.querySelector(selector);
    if (target) target.textContent = value;
  };
  const list = (selector, strings, suffix = '') => {
    root.querySelectorAll(selector).forEach((target, index) => {
      if (strings[index]) target.textContent = strings[index] + suffix;
    });
  };

  set('.pt-home-copy h1, .em[data-page=home] main h1', design.headline);
  set('.pt-home-copy p, .em[data-page=home] main p', design.description);
  set('.pt-menu-banner h2', design.categories[0]);
  set('.pt-menu-banner p, .pt-detail-copy > p, .em [data-emenu-copy=detail-note]', design.description);
  set('.pt-list-title h2', design.categories[0]);
  set('.pt-photo-caption', design.items[0]);
  set('.pt-detail-copy h1, .em[data-page=detail] main h1', design.items[0]);
  list('.pt-product h3, .em .food > b', design.items);
  list('.pt-order-row h3', design.items);
  list('.em[data-page=review] main > .row > b:first-child:not(:last-child)',
       [...design.items.slice(0, 2)], ' × 1');
  root.querySelectorAll('.pt-category').forEach((button, index) => {
    if (!design.categories[index]) return;
    const number = button.firstElementChild;
    button.replaceChildren(...(number ? [number] : []), design.categories[index]);
  });
  list('.em .menu-tabs > *', design.categories);
  root.querySelectorAll('.pt-combo-groups > section').forEach((group, index) => {
    const title = group.querySelector('.pt-combo-title h3');
    const options = group.querySelectorAll('.pt-combo-option > span');
    if (title) title.textContent = design.categories[index + 1];
    if (options[0]) options[0].textContent = design.items[index];
    if (options[1]) options[1].textContent = index === 0 ? design.items[3] : '无需加配';
  });
  root.querySelectorAll('.pt-product').forEach((card, index) => {
    const description = card.querySelector('.pt-product-copy p');
    if (description) description.textContent = index === 0 ? design.description : '';
    const add = card.querySelector('.pt-add');
    if (add && design.items[index]) add.setAttribute('aria-label', '加购' + design.items[index]);
  });

  const svg = '<svg viewBox="' + (design.tile % 4) + ' ' + Math.floor(design.tile / 4)
    + ' 1 1" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'
    + '<image href="assets/industry-food-atlas.png" width="4" height="4"/></svg>';
  root.querySelectorAll('.pt-home-image .pt-photo, .pt-menu-banner .pt-photo, .pt-detail-hero .pt-photo,'
    + ' .pt-product:first-child .pt-photo, .pt-order-row:first-child .pt-photo, .em .hero, .em .food:first-child .meal').forEach(target => {
    target.classList.add('bd-industry-photo');
    target.setAttribute('role', 'img');
    target.setAttribute('aria-label', design.items[0]);
    target.innerHTML = svg;
  });
  root.querySelectorAll('.pt-product:not(:first-child) .pt-photo, .pt-order-row:not(:first-child) .pt-photo,'
    + ' .em .food:not(:first-child) .meal, .pt-combo-option .pt-photo').forEach(target => target.classList.add('bd-industry-empty'));
}
function applyCustomContent(root, elements) {
  for (const { kind, selector, attribute, value } of elements) {
    const target = root.querySelector(selector);
    if (!target || !value) continue;
    if (kind === 'hidden') target.style.display = 'none';
    else if (kind === 'text') {
      if (attribute === 'placeholder') target.setAttribute(attribute, value);
      else target.textContent = value;
    }
    else if (/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) {
      const image = document.createElement('img');
      image.className = 'bd-content-image';
      image.src = value;
      image.alt = '';
      const original = target.firstElementChild;
      image.addEventListener('load', () => { if (original) original.style.display = 'none'; });
      image.addEventListener('error', () => image.remove());
      target.append(image);
    }
  }
}
let selectionRequest;
function selectPreviewField(event, request) {
  if (!Number.isInteger(request)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  const target = event.target.closest?.('[data-bd-select-field]');
  parent.postMessage({ type: 'bd-select-content', id: target?.dataset.bdSelectField ?? null, request }, location.origin);
}
document.querySelector('#stage').addEventListener('click', event => selectPreviewField(event, selectionRequest), true);

function markPreviewField(target, field, selection) {
  target.dataset.bdSelectField = field.id;
  if (field.group === selection.region) target.dataset.bdSelection = field.id === selection.field ? 'field' : 'region';
  else delete target.dataset.bdSelection;
}
function clearPreviewField(target) {
  delete target.dataset.bdSelectField;
  delete target.dataset.bdSelection;
}
function markMotionContent(root, targets, selection) {
  for (const target of root.querySelectorAll('[data-bd-motion-select]')) {
    clearPreviewField(target);
    delete target.dataset.bdMotionSelect;
  }
  for (const field of targets) {
    const matches = Array.from(root.querySelectorAll(field.selector));
    const nodes = field.original ? matches.filter(node => Array.from(node.childNodes).some(child =>
      child.nodeType === 3 && child.textContent.trim() === field.original)) : matches;
    for (const node of nodes) {
      node.dataset.bdMotionSelect = '';
      node.dataset.bdSelectField = field.id;
      if (selection.field === field.id) node.dataset.bdSelection = 'field';
    }
  }
}

function markSelectableContent(elements, selection) {
  if (!selection) return;
  const header = screen.querySelector('header');
  if (header) header.dataset.bdSelectField = 'top-navigation';
  for (const field of elements) {
    const target = screen.querySelector(field.selector);
    if (!target) continue;
    markPreviewField(target, field, selection);
    const hitArea = field.hitArea ? target.closest(field.hitArea) : null;
    if (hitArea) hitArea.dataset.bdSelectField = field.id;
  }
  for (const control of screen.querySelectorAll('a,button,input,select,textarea,[tabindex]')) control.tabIndex = -1;
}
let wheelPreviewPage;
const wheelDocuments = new WeakSet();
function preservePreviewScroll(event) {
  if (!wheelPreviewPage || event.ctrlKey || event.defaultPrevented ||
      !event.deltaY || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
  const direction = Math.sign(event.deltaY);
  const scrollable = event.composedPath().some(node => {
    const view = node.ownerDocument?.defaultView;
    if (!view || node.nodeType !== 1 || node.scrollHeight <= node.clientHeight + 1) return false;
    if (!/^(auto|scroll|overlay)$/.test(view.getComputedStyle(node).overflowY)) return false;
    return direction > 0
      ? node.scrollTop + node.clientHeight < node.scrollHeight - 1
      : node.scrollTop > 1;
  });
  if (scrollable) return;
  event.preventDefault();
  parent.postMessage({ type: 'bd-preview-wheel', page: wheelPreviewPage, direction }, location.origin);
}
document.addEventListener('wheel', preservePreviewScroll, { passive: false });

const menuCache = '[data-bd-trial-menu]';
const activeScreen = () => screen.querySelector(':scope > :not(' + menuCache + ')');

function replaceScreen(content) {
  for (const child of [...screen.children]) if (!child.matches(menuCache)) child.remove();
  if (typeof content === 'string') screen.insertAdjacentHTML('beforeend', content);
  else if (content && !screen.contains(content)) screen.append(content);
}

function preserveNativeMenu(page, orientation, trial) {
  const frame = screen.querySelector('iframe[data-native-preview]');
  const cached = screen.querySelector(menuCache);
  if (!trial || page === 'home') {
    cached?.remove();
    return;
  }
  if (page === 'menu' || cached || !frame) return;
  const params = new URL(frame.src).searchParams;
  if (params.get('page') !== 'menu' || params.get('orientation') !== orientation) return;
  delete frame.dataset.nativePreview;
  frame.dataset.bdTrialMenu = '';
  frame.inert = true;
  frame.setAttribute('aria-hidden', 'true');
}

// Render approved design properties on the original terminal controls, which retain their listeners.
const suiteNativeSelectors = {
  home: {
    brand: '[class*="mainName___"]', language: '[class*="languageBtn___"]', start: '[class*="orderingBtn___"]',
    logo: '[class*="logo___"] img', hero: '[class*="mainBg___"]'
  },
  menu: {
    category: '[class*="categoryBtn___"]', product: '[class*="itemName___"]', photo: '.itemCard___w7w8x img', price: '[class*="itemPrice___"]',
    availability: '[class*="soldOut"]', add: '[class*="addCart___"], [class*="addBtn___"]',
    cart: '[class*="footBtn___"], [class*="cartBtn___"], [class*="orderView___"], [data-trial-action="review"]'
  }
};

function applyNativeSuite(doc, page, landscape, template, assets) {
  const id = 'bd-kiosk-suite-style';
  let sheet = doc.getElementById(id);
  if (!template) {
    sheet?.remove();
    return;
  }
  const color = value => typeof value === 'string' && /^#[a-f0-9]{6}$/i.test(value);
  const limit = (value, min, max, fallback) => Number.isInteger(value)
    ? Math.max(min, Math.min(max, value)) : fallback;
  const { layout, components } = template;
  const root = page === 'home' ? '[class*="mainPageContainer___"]' : '[class*="orderPageBody___"]';
  const css = [root + '{box-sizing:border-box;padding:' + limit(layout?.padding, 0, 48, 0) +
    'px !important;gap:' + limit(layout?.gap, 0, 32, 0) + 'px !important}'];
  if (page === 'home' && layout?.heroPercent !== undefined) {
    const dimension = landscape ? 'width' : 'height';
    css.push('[class*="mainBg___"]{flex:none !important;' + dimension + ':' + limit(layout.heroPercent, 38, 78, 60) + '% !important}',
      '[class*="mainBox___"]{flex:1 !important;min-' + dimension + ':0 !important;' + dimension + ':auto !important}');
  }
  for (const [key, selector] of Object.entries(suiteNativeSelectors[page] || {})) {
    const component = components?.[key];
    if (!component) continue;
    const style = component.style || {};
    const declarations = [];
    if (color(style.color)) declarations.push('color:' + style.color);
    if (color(style.backgroundColor)) declarations.push('background-color:' + style.backgroundColor);
    if (Number.isInteger(style.fontSize)) declarations.push('font-size:' + limit(style.fontSize, 12, 64, 16) + 'px');
    if (Number.isInteger(style.radius)) declarations.push('border-radius:' + limit(style.radius, 0, 48, 0) + 'px');
    const value = assets?.[component.asset];
    if (typeof value === 'string' && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(value)) {
      if (key === 'hero') declarations.push('background-image:url("' + value + '")');
      if (key === 'logo') declarations.push('content:url("' + value + '")', 'object-fit:contain');
    }
    if (declarations.length) css.push(selector + '{' + declarations.join(' !important;') + ' !important}');
  }
  if (!sheet) {
    sheet = doc.createElement('style');
    sheet.id = id;
    doc.head.append(sheet);
  }
  sheet.textContent = css.join('');
}

function renderNative(page, landscape, palette, headerPalette, elements, reportDefaults, postPaymentScene, selection, motionContext, suite, brandName) {
  const direction = landscape ? 'landscape' : 'portrait';
  const device = landscape ? 'android-14-1' : 'android-24-1';
  const params = new URLSearchParams({ page, orientation: direction, device });
  if (suite) {
    params.set('suitePreview', '1');
    if (typeof brandName === 'string' && brandName) params.set('suiteBrand', brandName.slice(0, 20));
  }
  if (page === 'afterCreditCardPay') params.set('postPaymentScene', postPaymentScene);
  const order = motionContext.motion?.order;
  if (order) {
    if (page === 'menu') params.set('trial', '1');
    else if (!['home', 'screensaver', 'orderType'].includes(page)) {
      const { cart, product, dining, total, tip, paid } = order;
      params.set('trial', JSON.stringify({ cart, product, dining, total, tip, paid }));
    }
  }
  const src = `native-app/index.html?${params}`;
  let frame = screen.querySelector('iframe[data-native-preview]');
  const cached = screen.querySelector(menuCache);
  if (page === 'menu' && cached?.getAttribute('src') === src) {
    replaceScreen(cached);
    delete cached.dataset.bdTrialMenu;
    cached.dataset.nativePreview = '';
    cached.inert = false;
    cached.removeAttribute('aria-hidden');
    motionContext.restored = true;
    frame = cached;
  } else if (page === 'menu') cached?.remove();
  if (frame?.getAttribute('src') !== src) {
    frame = document.createElement('iframe');
    frame.dataset.nativePreview = '';
    frame.tabIndex = -1;
    frame.title = 'Kiosk 原生参考 f84dd529';
    frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
    Object.assign(frame.style, {
      width: width * 2 + 'px', height: height * 2 + 'px',
      transform: 'scale(.5)', pointerEvents: 'none'
    });
    frame.src = src;
    replaceScreen(frame);
  }
  frame.style.pointerEvents = selection || wheelPreviewPage || motionContext.motion?.trial ? 'auto' : 'none';
  const refresh = () => {
    applyNativePalette(frame, palette);
    const doc = frame.contentDocument;
    if (!doc?.head) return;
    applyNativeSuite(doc, page, landscape, suite?.pages?.[page + '.' + direction], suite?.assets);
    if (!motionContext.motion?.trial) BdOrderControls.clear(doc);
    if (wheelPreviewPage && !wheelDocuments.has(doc)) {
      wheelDocuments.add(doc);
      doc.addEventListener('wheel', preservePreviewScroll, { passive: false });
      doc.addEventListener('click', event => {
        if (!wheelPreviewPage || selectionRequest !== undefined) return;
        event.preventDefault();
        event.stopImmediatePropagation();
      }, { capture: true });
    }
    styleNativeHeader(doc, headerPalette);
    for (const target of doc.querySelectorAll('[data-bd-motion-select]')) {
      clearPreviewField(target);
      delete target.dataset.bdMotionSelect;
    }
    updateNativeContent(doc, elements, reportDefaults, selection);
    if (!motionContext.motion) return;
    const reactRoot = doc.getElementById('root');
    if (!reactRoot) return;
    const trialSelector = motionContext.motion.trial
      ? { menu: '.orderPageBody___QFzHy', detail: '.dialogPanelInner___m4piZ' }[page]
      : undefined;
    const ready = () => {
      const rendered = trialSelector ? reactRoot.querySelector(trialSelector) : reactRoot.firstElementChild;
      if (!rendered) return false;
      if (selection?.motion) markMotionContent(doc, motionContext.motion.targets, selection);
      BdMotionPreview.attach(doc, motionContext);
      return true;
    };
    if (!ready()) {
      const observer = new MutationObserver(() => { if (ready()) observer.disconnect(); });
      observer.observe(reactRoot, { childList: true, subtree: true });
      setTimeout(() => observer.disconnect(), 3000);
    }
  };
  frame.onload = refresh;
  if (frame.contentDocument?.URL !== 'about:blank') refresh();
}
function applySuiteHome(root, assets, orientation) {
  const visual = root.querySelector('.pt-home-image .pt-photo');
  const src = assets[orientation === 'landscape' ? 'landscape' : 'portrait'];
  if (visual && /^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(src ?? '')) {
    const image = document.createElement('img');
    image.src = src;
    image.alt = '首页主视觉';
    image.style.cssText = 'display:block;width:100%;height:100%;object-fit:cover';
    visual.removeAttribute('role');
    visual.removeAttribute('aria-label');
    visual.replaceChildren(image);
    root.querySelectorAll('.pt-home-image :is(.pt-photo-caption,.pt-image-stamp)').forEach(item => item.remove());
  }
  const button = root.querySelector('.pt-home-action .pt-primary');
  if (button && /^#[a-f0-9]{6}$/i.test(assets.actionColor ?? '')) {
    const [r,g,b] = assets.actionColor.slice(1).match(/../g).map(value => {
      const channel = parseInt(value,16)/255;
      return channel <= 0.04045 ? channel/12.92 : ((channel+0.055)/1.055)**2.4;
    });
    button.style.background = assets.actionColor;
    button.style.color = r*0.2126+g*0.7152+b*0.0722 > 0.179 ? '#000' : '#fff';
  }
}

function renderPreview(data) {
const {scheme:s,palette,page,orientation}=data;
const style=s?.styles?.[page];
if(!style)return;
const nativeSuite = s.channel === 'kiosk' && style.fromSuite ? s.pageSuite?.kioskPackage : undefined;
const nativeMode = s.channel === 'kiosk' && (style.mode === 'default' || !!nativeSuite);
const motionContext = BdMotionPreview.begin(screen, page, s.channel, data.motion, () => renderPreview(data));
preserveNativeMenu(page, orientation, data.motion?.trial);
screen.toggleAttribute('data-trial-active', !!data.motion?.trial);
const { headerPalette } = data;
wheelPreviewPage = data.wheelPageNavigation === true ? page : undefined;
const postPaymentScene = ['tip', 'signature'].includes(data.postPaymentScene) ? data.postPaymentScene : 'both';
const elements = Array.isArray(data.elements) ? data.elements : [];
const request = data.defaultCopyRequest;
let previousDefaults = '';
const reportDefaults = Number.isInteger(request) ? values => {
  const snapshot = JSON.stringify(values);
  if (snapshot === previousDefaults || !Object.keys(values).length) return;
  previousDefaults = snapshot;
  parent.postMessage({ type: 'bd-default-copy', request, values }, location.origin);
} : undefined;

const roleColors=palette?{
  'label-fill':palette.labelFill,'label-text':palette.labelText,
  'selected-fill':palette.selectedFill,'selected-text':palette.selectedText,'selected-muted':palette.selectedMuted,
  'secondary-fill':palette.secondaryFill,'secondary-text':palette.secondaryText,'control-line':palette.controlLine,
  'muted':palette.muted,
  'success-fill':palette.successFill,'success-text':palette.successText,
  'warning-fill':palette.warningFill,'warning-text':palette.warningText,
  'error-fill':palette.errorFill,'error-text':palette.errorText
}:undefined;
if(s.channel==='emenu'){const landscape=orientation==='landscape';width=landscape?844:390;height=landscape?390:844;replaceScreen(style.mode==='default'?'<div class="em-empty"><div><strong>项目默认页面</strong>eMenu 原生默认效果尚未接入。<br>切换自定义装修可查看移动端样式。</div></div>':mobile(s,page,palette,landscape,data.motion?.order));}
else{const landscape=orientation==='landscape';width=landscape?960:540;height=landscape?540:960;
if(nativeMode){renderNative(page,landscape,s.paletteId==='system'?undefined:palette,headerPalette,elements,reportDefaults,postPaymentScene,data.selection,motionContext,nativeSuite,s.brandName);}
else{const config=KioskPremium.demoConfig(style.theme);config.name=s.brandName;
const home = page === 'home' && style.fromSuite ? s.pageSuite?.kioskHome : undefined;
if (/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(home?.logo ?? '')) config.logo = home.logo;const rgb=s.primary.match(/[a-f0-9]{2}/gi).map(x=>parseInt(x,16));const on=(rgb[0]*299+rgb[1]*587+rgb[2]*114)/1000>150?'#17221d':'#ffffff';config.templateBrandOverrides={...config.templateBrandOverrides,primary:s.primary,onPrimary:on};const session = KioskPremium.demoSession(page);
const order = data.motion?.order;
if (order) {
  Object.assign(session, {
    order, dining: order.dining ?? '堂食', category: BdMotionPreview.category() ?? '推荐',
    picks: order.picks, inputs: order.inputs, orderTotal: order.total, paymentMethod: order.method ?? 'card'
  });
}
replaceScreen(KioskPremium.render(config,session,{orientation,postPaymentScene}));
if(palette){const item=activeScreen();const tokens={paper:palette.background,surface:palette.surface,ink:palette.ink,muted:palette.muted,line:palette.line,accent:palette.accent,primary:palette.primary,on:palette.onPrimary};
for(const [name,color] of Object.entries(tokens))item.style.setProperty('--pt-'+name,color);}}}
if (!nativeMode && style.mode === 'custom' && style.preset && activeScreen()) {
  activeScreen().dataset.layoutPreset = style.preset;
  if (style.industry) applyIndustryPreview(activeScreen(), style.industry, data.industryDesign, data.usingTemplateColors ? palette?.primary : undefined);
}
if(!nativeMode && roleColors && style.mode==='custom' && activeScreen()){
  activeScreen().classList.add('has-scheme-palette');
  for(const [role,color] of Object.entries(roleColors))activeScreen().style.setProperty('--bd-role-'+role,color);
}
if (!nativeMode && style.mode === 'custom' && activeScreen()) {
  const layout = data.referenceLayout ?? data.homeLayout;
  if (layout) {
    const root = activeScreen();
    const kioskHome = s.channel === 'kiosk' && page === 'home';
    root.classList.add(kioskHome ? 'pt-reference-home' : 'bd-reference-layout');
    root.dataset.imageFirst = layout.imageFirst === true ? 'true' : 'false';
    root.dataset.referenceAlign = layout.align === 'center' ? 'center' : 'start';
    const bounded = (value, min, max, fallback) => Number.isFinite(value) ? Math.max(min, Math.min(max, value)) : fallback;
    root.style.setProperty('--pt-ref-image', bounded(layout.imageShare, 42, 62, 50) + '%');
    root.style.setProperty('--pt-ref-radius', bounded(layout.radius, 4, 36, 24) + 'px');
  }
  if (reportDefaults) {
    const defaults = {};
    for (const {id, kind, selector, attribute} of elements) {
      if (kind !== 'text') continue;
      const target = activeScreen().querySelector(selector);
      if (target) defaults[id] = (attribute === 'placeholder' ? target.getAttribute(attribute) ?? '' : target.innerText).trim();
    }
    reportDefaults(defaults);
  }
  applyCustomContent(activeScreen(), elements);
  if (s.channel === 'kiosk' && page === 'home' && style.fromSuite && s.pageSuite?.kioskHome) {
    applySuiteHome(activeScreen(), s.pageSuite.kioskHome, orientation);
  }
  const header = activeScreen().querySelector('header');
  if (header && headerPalette) {
    header.classList.add('bd-themed-header');
    header.style.backgroundColor = headerPalette.primary;
    header.style.color = headerPalette.onPrimary;
    header.style.boxShadow = headerPalette.divider ? 'inset 0 -1px 0 ' + headerPalette.onPrimary + '40' : 'none';
  }
}
selectionRequest = data.selection?.request;
screen.style.pointerEvents = data.selection || wheelPreviewPage || data.motion?.trial ? 'auto' : 'none';
markSelectableContent(elements, style.mode === 'custom' ? data.selection : undefined);
if (style.mode === 'custom' && data.selection?.motion) markMotionContent(screen, data.motion.targets, data.selection);
fit();
if (!nativeMode) BdMotionPreview.attach(screen, motionContext);
}
window.addEventListener('message', event => {
  if (event.origin === location.origin && event.source === parent && event.data?.type === 'bd-render') renderPreview(event.data);
});
addEventListener('resize',fit);
parent.postMessage({type:'bd-ready'},location.origin);
})();
