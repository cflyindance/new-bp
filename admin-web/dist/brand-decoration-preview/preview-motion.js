(() => {
  'use strict';
  let current;
  let renderedStep;
  let renderedPage;
  let menuScroll = [];
  let category;
  const documents = new WeakSet();
  const menuObservers = new WeakMap();
  const surfaceObservers = new WeakMap();
  const surfaceSelectors = {
    drawer: '[data-bd-motion-surface="drawer"], .ant-drawer-content',
    dialog: '[data-bd-motion-surface="dialog"], .pt-modal-card, .dialogPanelInner___m4piZ, .ant-modal-content, [role="dialog"]'
  };
  const running = new WeakMap();
  const nativeCard = '.itemCard___w7w8x';
  const cards = '.pt-product, .em .food, ' + nativeCard;
  const nativeCategory = '.categoryBtn___xsofI';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function animate(node, effect, duration, delay = 0, exiting = false, edge = 'bottom') {
    if (!node || !effect || effect === 'none' || reducedMotion.matches || !node.animate) return;
    const travel = { left: '-100% 0', right: '100% 0', top: '0 -100%', bottom: '0 100%' };
    const keyframes = {
      fade: [{ opacity: 0 }, { opacity: 1 }],
      rise: [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }],
      slide: [{ opacity: 0, translate: edge === 'left' ? '-18px 0' : '18px 0' }, { opacity: 1, translate: '0 0' }],
      edge: [{ translate: travel[edge] ?? travel.bottom }, { translate: '0 0' }],
      press: [{ scale: '1' }, { scale: '0.98', offset: .4 }, { scale: '1' }]
    }[effect];
    if (!keyframes) return;
    running.get(node)?.cancel();
    const action = node.animate(exiting ? [...keyframes].reverse() : keyframes, {
      duration,
      delay,
      easing: exiting ? 'ease-in' : 'ease-out',
      fill: delay ? 'backwards' : 'none'
    });
    running.set(node, action);
    return action;
  }

  function motionNodes(root, target) {
    const found = Array.from(root.querySelectorAll(target.selector));
    const targets = target.original ? found.filter(node => Array.from(node.childNodes).some(child =>
      child.nodeType === 3 && child.textContent.trim() === target.original)) : found;
    return targets.filter(node => node.getClientRects().length);
  }

  function visible(node) {
    return node.getClientRects().length && node.ownerDocument.defaultView.getComputedStyle(node).visibility !== 'hidden';
  }

  function surfaceType(node) {
    return node.matches(surfaceSelectors.drawer) || node.closest('.ant-drawer') ? 'drawer' : 'dialog';
  }

  function surfaceEdge(node) {
    if (node.dataset.motionEdge) return node.dataset.motionEdge;
    const drawer = node.closest('.ant-drawer');
    return ['left', 'right', 'top', 'bottom'].find(edge => drawer?.classList.contains('ant-drawer-' + edge)) ?? 'bottom';
  }

  function visibleSurfaces(root) {
    return [...root.querySelectorAll(Object.values(surfaceSelectors).join(', '))].filter(node => visible(node) &&
      !node.closest('[data-bd-motion-example], [data-bd-motion-leaving]') &&
      (!node.matches('[role="dialog"]') || node.matches('.pt-modal-card, .ant-drawer-content, .ant-modal-content, [data-bd-motion-surface]') ||
        !node.querySelector(Object.values(surfaceSelectors).join(', '))));
  }

  function playSurface(panel, kind, closing, settings) {
    if (!panel) return;
    const layer = panel.closest('.pt-modal-scene, .dialogPanelOuter___IhQE0, .ant-modal-root, .ant-drawer, [data-bd-motion-example]');
    const mask = layer?.querySelector('.pt-scene-background, .ant-modal-mask, .ant-drawer-mask, .bd-motion-example-mask');
    const action = kind + (closing ? 'Close' : 'Open');
    const effect = settings[action];
    const duration = settings.durationMs[action];
    if (mask) animate(mask, effect === 'none' ? 'none' : 'fade', duration, 0, closing);
    return animate(panel, effect, duration, 0, closing, surfaceEdge(panel));
  }

  function playContent(root, ctx, targetOnly) {
    const { motion } = ctx;
    let index = 0;
    for (const target of motion.targets) {
      if (targetOnly && target.id !== motion.target) continue;
      const effect = motion.settings.elements[target.id] ?? (target.entry ? motion.settings.content : 'none');
      if (effect === 'none') continue;
      const nodes = motionNodes(root, target);
      const candidates = target.id === 'motionProducts' ? nodes.filter(node => {
        const rect = node.getBoundingClientRect();
        const area = scrollParent(node)?.getBoundingClientRect();
        return rect.bottom > (area?.top ?? 0) && rect.top < (area?.bottom ?? node.ownerDocument.defaultView.innerHeight);
      }).slice(0, 8) : nodes.slice(0, 1);
      for (const node of candidates) {
        // Default content groups enter together. Delays apply only to explicitly arranged elements.
        const stagger = motion.settings.order === 'stagger' && motion.settings.elements[target.id] !== undefined;
        animate(node, effect, motion.settings.durationMs.content, stagger ? Math.min(index++ * 22, 88) : 0);
      }
    }
  }

  function playExample(ctx, kind, closing) {
    const host = document.createElement('div');
    host.dataset.bdMotionExample = kind;
    host.className = 'bd-motion-example';
    const isDrawer = kind === 'drawer';
    const panelClass = isDrawer ? ' bd-motion-example-drawer' : '';
    host.innerHTML = '<div class="bd-motion-example-mask"></div><section class="bd-motion-example-panel' + panelClass
      + '" data-motion-edge="bottom" role="dialog" aria-label="' + (isDrawer ? '购物车' : '订单确认') + '">'
      + '<h2>' + (isDrawer ? '购物车' : '订单确认') + '</h2>'
      + '<p>' + (isDrawer ? '炙烤鸡腿饭 × 1' : '请核对订单后继续') + '</p>'
      + '<button type="button">关闭</button></section>';
    ctx.screen.append(host);
    const panel = host.querySelector('section');
    const finish = () => {
      host.querySelector('button').disabled = true;
      const action = playSurface(panel, kind, true, ctx.motion.settings);
      if (action) action.finished.then(() => host.remove(), () => host.remove());
      else host.remove();
    };
    host.querySelector('button').addEventListener('click', finish, { once: true });
    if (closing) requestAnimationFrame(() => { if (host.isConnected) finish(); });
    else playSurface(panel, kind, false, ctx.motion.settings);
  }

  function markAndPlay(root, ctx) {
    const { motion, page } = ctx;
    if (!motion) return;
    const scope = root.querySelector('.kiosk > main, .em > main, .appContent___4gt1b, #root') ?? root.firstElementChild;
    if (motion.trial) {
      prepareTrial(root, ctx);
      BdOrderControls.setup(root, ctx);
      if (motion.order?.notice) toast(root, motion.order.notice);
    }
    const event = motion.event;
    if (!event || (!motion.replay && renderedStep === motion.step && renderedPage === page)) return;
    renderedStep = motion.step;
    renderedPage = page;
    const settings = motion.settings;
    const surface = visibleSurfaces(root).find(node => node.matches('[data-bd-motion-surface]') ||
      (motion.surface && surfaceType(node) === motion.surface));
    if (event === 'feedback') {
      animate(root.querySelector(cards) ?? scope?.querySelector('button:not(:disabled)') ?? root.querySelector('main button:not(:disabled), footer button:not(:disabled)'),
        settings.feedback, settings.durationMs.feedback);
    } else if (event === 'element' || event === 'content') {
      playContent(root, ctx, event === 'element');
    } else if (event.startsWith('dialog') || event.startsWith('drawer')) {
      const kind = event.startsWith('dialog') ? 'dialog' : 'drawer';
      const panel = visibleSurfaces(root).find(node => surfaceType(node) === kind);
      const closing = event.endsWith('Close');
      if (panel) playSurface(panel, kind, closing, settings);
      else playExample(ctx, kind, closing);
    } else {
      if (surface && !motion.replay) playSurface(surface, surfaceType(surface), false, settings);
      else animate(scope, settings[event], settings.durationMs[event], 0, false, event === 'back' ? 'left' : 'right');
      if (!motion.replay && event === 'enter') playContent(root, ctx, false);
    }
  }

  function observeNativeSurfaces(doc, ctx) {
    surfaceObservers.get(doc)?.disconnect();
    if (!ctx.motion?.trial || reducedMotion.matches) return;
    const { dialogOpen, dialogClose, drawerOpen, drawerClose } = ctx.motion.settings;
    if ([dialogOpen, dialogClose, drawerOpen, drawerClose].every(effect => effect === 'none')) return;
    const snapshot = () => new Map(visibleSurfaces(doc).map(node => [node, node.getBoundingClientRect()]));
    let previous = snapshot();
    const observer = new MutationObserver(() => {
      if (ctx !== current) {
        observer.disconnect();
        return;
      }
      const next = snapshot();
      for (const node of next.keys()) {
        if (!previous.has(node)) playSurface(node, surfaceType(node), false, ctx.motion.settings);
      }
      for (const [node, rect] of previous) {
        if (next.has(node) || reducedMotion.matches) continue;
        const kind = surfaceType(node);
        const action = kind + 'Close';
        const effect = ctx.motion.settings[action];
        if (!effect || effect === 'none' || !rect.width || !rect.height) continue;
        const visual = node.cloneNode(true);
        visual.dataset.bdMotionLeaving = '';
        visual.inert = true;
        visual.setAttribute('aria-hidden', 'true');
        visual.removeAttribute('id');
        visual.querySelectorAll('[id]').forEach(child => child.removeAttribute('id'));
        Object.assign(visual.style, {
          position: 'fixed', inset: 'auto', top: rect.top + 'px', left: rect.left + 'px',
          width: rect.width + 'px', height: rect.height + 'px', margin: '0', zIndex: '2000', pointerEvents: 'none'
        });
        doc.body.append(visual);
        const animation = animate(visual, effect, ctx.motion.settings.durationMs[action], 0, true, surfaceEdge(node));
        if (animation) animation.finished.then(() => visual.remove(), () => visual.remove());
        else visual.remove();
      }
      previous = next;
    });
    observer.observe(doc.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'aria-hidden'] });
    surfaceObservers.set(doc, observer);
  }

  function scrollParent(node) {
    for (let current = node.parentElement; current; current = current.parentElement) {
      if (current.scrollHeight > current.clientHeight + 1 &&
          /^(auto|scroll|overlay)$/.test(current.ownerDocument.defaultView.getComputedStyle(current).overflowY)) return current;
    }
  }

  function scrollers(root) {
    return [...new Set(Array.from(root.querySelectorAll(cards), scrollParent).filter(Boolean))];
  }

  function prepareTrial(root, ctx) {
    const { motion, page } = ctx;
    if (page === 'menu') {
      if (motion.event === 'back' && !ctx.restored) {
        ctx.restored = true;
        const selected = root.querySelectorAll(nativeCategory)[category?.index];
        if (selected && selected.textContent.trim() === category?.label &&
            !selected.matches('.selectedCtg___Wjl57, .selectedNoGroupCtg___VSgVy')) selected.click();
        const restore = () => scrollers(root).forEach((node, index) => { node.scrollTop = menuScroll[index] ?? 0; });
        restore();
        const view = root.ownerDocument?.defaultView ?? root.defaultView;
        view.requestAnimationFrame(() => {
          if (ctx === current) restore();
        });
      }
      const prepareCards = () => {
        for (const card of root.querySelectorAll(cards)) {
          if (card.getAttribute('role') === 'button') continue;
          card.tabIndex = 0;
          card.setAttribute('role', 'button');
          card.setAttribute('aria-label', productInfo(card).name || '查看商品详情');
        }
      };
      prepareCards();
      if (root.nodeType === 9 && !menuObservers.has(root)) {
        const observer = new MutationObserver(() => {
          if (current?.motion?.trial && current.page === 'menu') prepareCards();
        });
        observer.observe(root.querySelector('#root'), { childList: true, subtree: true });
        menuObservers.set(root, observer);
      }
    }
    if (['detail', 'combo'].includes(page)) {
      const nativeBack = root.querySelector('.backPrePage___sgnph');
      if (nativeBack) {
        nativeBack.tabIndex = 0;
        nativeBack.dataset.motionBack = '';
        nativeBack.setAttribute('role', 'button');
        nativeBack.setAttribute('aria-label', '返回菜单');
      }
      const product = motion.order?.product;
      if (product) {
        const name = root.querySelector('.pt-detail-copy h1, .em main h1, .header___WjzV9 .text___Sww5B');
        const price = root.querySelector('.pt-detail-copy > strong, .addCart___96Sp9 .price___uHDwh');
        if (name) name.textContent = product.name;
        if (price) price.textContent = (root.nodeType === 9 ? '$' : '¥') + product.price.toFixed(2);
      }
    }
    const em = root.querySelector('.em');
    if (em && page !== 'home') {
      const back = document.createElement('button');
      back.type = 'button';
      back.className = 'bd-motion-back';
      back.dataset.motionBack = '';
      back.setAttribute('aria-label', page === 'detail' ? '返回菜单' : '返回');
      back.textContent = '‹';
      em.querySelector('header')?.prepend(back);
    }
    for (const button of root.querySelectorAll('.em button')) button.removeAttribute('tabindex');
  }

  function productInfo(card) {
    const name = card.querySelector('.pt-product-copy h3, .em .food > b, .itemName___VVByi')?.textContent.trim();
    const price = card.querySelector('.pt-product-copy strong, .em .food small, .itemPrice___SLg7A')?.textContent.trim();
    return { name: name ?? '', price: price ?? '', combo: card.dataset.combo === 'true' || name === '招牌双拼套餐' };
  }

  function toast(root, message) {
    let status = root.querySelector('[data-motion-toast]');
    if (!status) {
      const doc = root.ownerDocument ?? root;
      status = doc.createElement('div');
      status.dataset.motionToast = '';
      status.setAttribute('role', 'status');
      Object.assign(status.style, {
        position: 'fixed', zIndex: '10000', left: '50%', bottom: '12%', transform: 'translateX(-50%)',
        padding: '8px 16px', color: '#fff', background: '#252d29', borderRadius: '10px',
        pointerEvents: 'none', whiteSpace: 'nowrap'
      });
      (root.body ?? root).append(status);
    }
    status.textContent = message;
    const displayed = status;
    setTimeout(() => displayed.remove(), 1300);
  }

  function attach(root, ctx) {
    if (ctx !== current) return;
    if (root.nodeType === 9 && !documents.has(root)) {
      documents.add(root);
      root.addEventListener('click', click, true);
      root.addEventListener('keydown', keydown, true);
    }
    markAndPlay(root, ctx);
    if (root.nodeType === 9 && root.body) observeNativeSurfaces(root, ctx);
  }

  function dispatch(ctx, action, data) {
    if (ctx !== current || ctx.sent) return;
    ctx.sent = true;
    setTimeout(() => {
      if (current === ctx) {
        ctx.sent = false;
        ctx.closing = false;
      }
    }, 250);
    parent.postMessage({ type: 'bd-motion-action', page: ctx.page, step: ctx.motion.step, action, ...data }, location.origin);
  }

  function click(event) {
    const ctx = current;
    if (!ctx?.motion?.trial) return;
    const { page, motion } = ctx;
    const target = event.target;
    if (!target.closest || target.closest('[data-bd-motion-example], [data-suite-language-picker], .special_items_drawer')) return;
    const doc = target.ownerDocument;
    const root = doc === document ? ctx.screen : doc;
    const nativeChoice = page === 'menu' && target.closest(nativeCategory);
    if (nativeChoice) {
      category = { index: [...root.querySelectorAll(nativeCategory)].indexOf(nativeChoice), label: nativeChoice.textContent.trim() };
      return;
    }
    const control = BdOrderControls.actionFor(root, target, ctx);
    if (control?.pass || (!control && target.closest('input, label, textarea, canvas'))) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (ctx.sent || BdOrderControls.editLocal(root, target, ctx)) return;
    if (page === 'menu') {
      const filter = target.closest('[data-k=category], [data-motion-category]');
      if (filter) {
        category = { value: filter.dataset.value ?? filter.dataset.motionCategory };
        ctx.rerender();
        return;
      }
      const card = target.closest(cards);
      if (card) {
        if (root.nodeType === 9 && new URLSearchParams(doc.location.search).has('suitePreview') &&
            card.querySelector('[class*="soldOut___"]')) return;
        const add = target.closest('.pt-add, .em-add, [data-k=add]');
        animate(add || card, motion.settings.feedback, motion.settings.durationMs.feedback);
        if (add) {
          if (!add.disabled) dispatch(ctx, 'add', { product: productInfo(card) });
          return;
        }
        const nativeChoices = [...root.querySelectorAll(nativeCategory)];
        const active = nativeChoices.find(choice => choice.matches('.selectedCtg___Wjl57, .selectedNoGroupCtg___VSgVy'));
        if (active) category = { index: nativeChoices.indexOf(active), label: active.textContent.trim() };
        menuScroll = scrollers(root).map(node => node.scrollTop);
        dispatch(ctx, 'detail', { product: productInfo(card) });
        return;
      }
    }
    if (['detail', 'combo'].includes(page) && target.matches('.dialogPanelOuter___IhQE0')) return close(ctx, root);
    if (!control?.action) return;
    animate(target.closest('button:not(:disabled), [role="button"]'), motion.settings.feedback, motion.settings.durationMs.feedback);
    if (page === 'menu' && control.action === 'review')
      menuScroll = scrollers(root).map(node => node.scrollTop);
    if (motion.surface && control.action === 'back') close(ctx, root, control);
    else dispatch(ctx, control.action, control);
  }

  function close(ctx, root, command = { action: 'back' }) {
    if (ctx.closing) return;
    ctx.closing = true;
    const { settings, surface } = ctx.motion;
    const panel = surface && visibleSurfaces(root).find(node => surfaceType(node) === surface);
    const action = playSurface(panel, surface, true, settings);
    const finish = () => dispatch(ctx, command.action, command);
    if (action) action.finished.then(finish, finish);
    else finish();
  }

  function keydown(event) {
    const example = current?.screen.querySelector('[data-bd-motion-example] button:not(:disabled)');
    if (event.key === 'Escape' && example) {
      event.preventDefault();
      example.click();
      return;
    }
    if (!current?.motion?.trial) return;
    if (event.key === 'Escape' && (current.motion.surface || current.page === 'detail')) {
      event.preventDefault();
      event.stopImmediatePropagation();
      close(current, event.target.ownerDocument === document ? current.screen : event.target.ownerDocument);
    } else if (['Enter', ' '].includes(event.key) && event.target.matches?.(cards + ', .backPrePage___sgnph')) {
      event.preventDefault();
      event.target.click();
    }
  }

  document.querySelector('#stage').addEventListener('click', click, true);
  document.addEventListener('keydown', keydown, true);
  window.BdMotionPreview = {
    begin(screen, page, channel, motion, rerender) {
      current?.screen.querySelector('[data-bd-motion-example]')?.remove();
      if (current?.page === 'menu' && (!motion?.trial || page !== 'menu')) {
        const doc = current.screen.querySelector('[data-native-preview]')?.contentDocument;
        const observer = doc && menuObservers.get(doc);
        observer?.disconnect();
        if (doc) menuObservers.delete(doc);
      }
      if (!motion?.trial || !current?.motion?.trial || page === 'home') {
        menuScroll = [];
        category = undefined;
      }
      if (!motion?.trial) {
        renderedStep = undefined;
        renderedPage = undefined;
      }
      current = { screen, page, channel, motion, rerender };
      return current;
    },
    attach,
    category: () => category?.value
  };
})();
