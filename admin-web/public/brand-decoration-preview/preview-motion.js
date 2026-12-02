(() => {
  'use strict';
  let current;
  let renderedStep;
  let renderedPage;
  let menuScroll = [];
  let category;
  const documents = new WeakSet();
  const menuObservers = new WeakMap();
  const running = new WeakMap();
  const nativeCard = '.itemCard___w7w8x';
  const cards = '.pt-product, .em .food, ' + nativeCard;
  const nativeCategory = '.categoryBtn___xsofI';
  const speeds = { fast: 130, normal: 185, slow: 245 };
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function animate(node, effect, speed, delay = 0, reverse = false) {
    if (!node || !effect || effect === 'none' || reducedMotion.matches || !node.animate) return;
    const keyframes = {
      fade: [{ opacity: 0.52 }, { opacity: 1 }],
      rise: [{ opacity: 0.6, translate: '0 12px' }, { opacity: 1, translate: '0 0' }],
      slide: [{ opacity: 0.68, translate: (reverse ? '-18px' : '18px') + ' 0' }, { opacity: 1, translate: '0 0' }],
      press: [{ scale: '1' }, { scale: '0.98', offset: .4 }, { scale: '1' }]
    }[effect];
    if (!keyframes) return;
    running.get(node)?.cancel();
    const action = node.animate(reverse ? [...keyframes].reverse() : keyframes, {
      duration: effect === 'press' ? 115 : speeds[speed],
      delay,
      easing: 'ease-out',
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

  function markAndPlay(root, ctx) {
    const { motion, page } = ctx;
    if (!motion) return;
    const scope = root.querySelector('.appContent___4gt1b, #root') ?? root.firstElementChild;
    if (motion.trial) prepareTrial(root, ctx);
    if (!motion.event || (motion.trial && renderedStep === motion.step && renderedPage === page)) return;
    renderedStep = motion.step;
    renderedPage = page;
    const settings = motion.settings;
    const targets = motion.target ? motion.targets.filter(target => target.id === motion.target) : motion.targets;
    if (!motion.target) {
      const panel = page === 'detail' ? detailPanel(root) : scope;
      if (motion.event === 'feedback') {
        animate(root.querySelector(cards), settings.feedback, settings.speed);
        return;
      }
      animate(panel || scope, settings[motion.event], settings.speed, 0, motion.event === 'close');
    }
    if (motion.event !== 'enter' && motion.event !== 'open') return;

    let index = 0;
    for (const target of targets) {
      const effect = settings.elements[target.id];
      if (!effect || effect === 'none') continue;
      const nodes = motionNodes(root, target);
      const visible = target.id === 'motionProducts' ? nodes.filter(node => {
        const rect = node.getBoundingClientRect();
        const scroller = scrollParent(node);
        const area = scroller?.getBoundingClientRect();
        return rect.bottom > (area?.top ?? 0) && rect.top < (area?.bottom ?? node.ownerDocument.defaultView.innerHeight);
      }).slice(0, 8) : nodes.slice(0, 1);
      for (const node of visible) {
        animate(node, effect, settings.speed, settings.order === 'stagger' ? Math.min(index * 22, 88) : 0);
        index++;
      }
    }
  }

  function detailPanel(root) {
    return root.querySelector('.pt-modal-card, .em, .dialogPanelInner___m4piZ, [role=dialog]');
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
    if (page === 'detail') {
      const nativeBack = root.querySelector('.backPrePage___sgnph');
      if (nativeBack) {
        nativeBack.tabIndex = 0;
        nativeBack.dataset.motionBack = '';
        nativeBack.setAttribute('role', 'button');
        nativeBack.setAttribute('aria-label', '返回菜单');
      }
      const em = root.querySelector('.em');
      if (em && !em.querySelector('[data-motion-back]')) {
        const back = document.createElement('button');
        back.type = 'button';
        back.className = 'bd-motion-back';
        back.dataset.motionBack = '';
        back.setAttribute('aria-label', '返回菜单');
        back.textContent = '‹';
        em.querySelector('header')?.prepend(back);
      }
      if (motion.product) {
        const name = root.querySelector('.pt-detail-copy h1, .em main h1, .header___WjzV9 .text___Sww5B');
        const price = root.querySelector('.pt-detail-copy > strong, .addCart___96Sp9 .price___uHDwh');
        if (name) name.textContent = motion.product.name || name.textContent;
        if (price) price.textContent = motion.product.price || price.textContent;
        const mobilePrice = em?.querySelector('footer [data-emenu-copy]')?.nextSibling;
        if (mobilePrice && motion.product.price) mobilePrice.textContent = ' · ' + motion.product.price;
      }
    }
    for (const button of root.querySelectorAll('.em button')) button.removeAttribute('tabindex');
  }

  function productInfo(card) {
    const name = card.querySelector('.pt-product-copy h3, .em .food > b, .itemName___VVByi')?.textContent.trim();
    const price = card.querySelector('.pt-product-copy strong, .em .food small, .itemPrice___SLg7A')?.textContent.trim();
    return { name: name ?? '', price: price ?? '' };
  }

  function toast(root) {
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
    status.textContent = '已加入购物车';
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
  }

  function dispatch(ctx, action, data) {
    if (ctx !== current || ctx.sent) return;
    ctx.sent = true;
    parent.postMessage({ type: 'bd-motion-action', page: ctx.page, action, ...data }, location.origin);
  }

  function click(event) {
    const ctx = current;
    if (!ctx?.motion?.trial) return;
    const { page, motion, channel } = ctx;
    const target = event.target;
    if (!target.closest) return;
    const doc = target.ownerDocument;
    const root = doc === document ? ctx.screen : doc;
    const nativeChoice = page === 'menu' && target.closest(nativeCategory);
    if (nativeChoice) {
      category = { index: [...root.querySelectorAll(nativeCategory)].indexOf(nativeChoice), label: nativeChoice.textContent.trim() };
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    if (ctx.sent) return;
    const control = target.closest('[data-k]');
    const command = control?.dataset.k;
    if (['home', 'orderType'].includes(page)) {
      if (page === 'home' && (command === 'start' || target.closest('.orderingBtn___jUzMM, .em footer button')))
        dispatch(ctx, 'start');
      else if (page === 'orderType' && (command === 'to-menu' || target.closest('.orderTypeBtnList___JrfF7 .card___06Eu-')))
        dispatch(ctx, 'start');
      else if (page === 'orderType' && command === 'home') dispatch(ctx, 'home');
      return;
    }
    if (page === 'menu') {
      if (command === 'home') return dispatch(ctx, 'home');
      const filter = target.closest('[data-k=category], [data-motion-category]');
      if (filter) {
        category = { value: filter.dataset.value ?? filter.dataset.motionCategory };
        ctx.rerender();
        return;
      }
      const card = target.closest(cards);
      if (!card) return;
      const add = target.closest('.pt-add, .em-add');
      animate(add || card, motion.settings.feedback, motion.settings.speed);
      if (add) {
        if (!add.disabled) toast(root);
        return;
      }
      const nativeChoices = [...root.querySelectorAll(nativeCategory)];
      const active = nativeChoices.find(choice => choice.matches('.selectedCtg___Wjl57, .selectedNoGroupCtg___VSgVy'));
      if (active) category = { index: nativeChoices.indexOf(active), label: active.textContent.trim() };
      menuScroll = scrollers(root).map(node => node.scrollTop);
      dispatch(ctx, 'detail', { product: productInfo(card) });
      return;
    }
    if (page !== 'detail') return;
    const back = target.closest('[data-motion-back], [data-k=to-menu], [class*="backBtn___"], [class*="closeBtn___"], [aria-label="关闭"]');
    const add = command === 'native-detail-add' || (channel === 'emenu' && target.closest('.em footer button')) ||
      (doc !== document && target.closest('.addCart___96Sp9'));
    if (add) toast(root);
    if (back || add || command === 'home' || target.matches('.dialogPanelOuter___IhQE0')) close(ctx, root);
  }

  function close(ctx, root) {
    if (ctx.closing) return;
    ctx.closing = true;
    const { settings } = ctx.motion;
    const action = animate(detailPanel(root) ?? root.querySelector('#root'), settings.close, settings.speed, 0, true);
    if (action) action.finished.then(() => dispatch(ctx, 'back')).catch(() => {});
    else dispatch(ctx, 'back');
  }

  function keydown(event) {
    if (!current?.motion?.trial) return;
    if (event.key === 'Escape' && current.page === 'detail') {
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
