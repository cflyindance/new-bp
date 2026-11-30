// Run in an isolated local browser context; never writes production data.
async(page)=>{
 const assert=(ok,message)=>{if(!ok)throw Error(message)};
 page.setDefaultTimeout(20000);
 const base=new URL('/',page.url()).href;
 await page.setViewportSize({width:1440,height:1000});await page.goto(base);
 const login=page.getByRole('button',{name:'登录',exact:true}),next=page.getByRole('button',{name:'下一步',exact:true}),navigation=page.locator('[aria-label="主导航树"]:visible');
 await login.or(next).or(navigation).first().waitFor();
 if(await login.isVisible()){await login.click();await next.or(navigation).first().waitFor();}
 if(await next.isVisible()){await next.click();await next.click();await page.getByRole('button',{name:'进入系统',exact:true}).click();}
 await navigation.waitFor();
 await page.goto(base+'#/operations/queue-call/menu-order-limits/other/interval');
 const host=page.locator('[data-order-settings-cards]');await host.waitFor();
 const feature=host.locator('[data-order-feature="0"]');
 await feature.locator('[data-order-card-toggle="0"][data-line="pos"]').setChecked(false);
 const short=feature.locator('[data-order-setting-row="order-cart"] [data-order-line="pos"] [data-authorization-help]');
 const tip=button=>button.locator('..').locator('[role="tooltip"]');
 const verify=async button=>{
  await button.hover();await tip(button).waitFor({state:'visible'});
  const metrics=await button.evaluate(el=>{
   const t=el.parentElement.querySelector('[role="tooltip"]'),r=t.getBoundingClientRect(),a=el.getBoundingClientRect(),style=getComputedStyle(t,'::after');
   return {width:r.width,fit:r.left>=16&&r.right<=innerWidth-16&&r.top>=0&&r.bottom<=innerHeight,gap:r.bottom<a.top||r.top>a.bottom,arrow:style.width==='8px'&&style.content!=='none',aligned:Math.abs(r.left+parseFloat(t.style.getPropertyValue('--order-tooltip-arrow-x'))-(a.left+a.width/2))<1,placement:t.dataset.placement,anchorTop:a.top,height:r.height,contrast:getComputedStyle(t).color!==getComputedStyle(t).backgroundColor,uncovered:t.contains(document.elementFromPoint(r.left+r.width/2,r.top+Math.min(r.height/2,24)))};
  });
  assert(metrics.fit&&metrics.gap&&metrics.arrow&&metrics.aligned&&metrics.contrast&&metrics.uncovered,'Bubble fits viewport, stays above headers, has contrasting text and arrow points to trigger');
  await button.focus();assert(await tip(button).isVisible(),'Keyboard focus opens bubble');
  await button.press('Escape');assert(!await tip(button).isVisible(),'Escape dismisses bubble');
  await button.blur();await page.mouse.move(0,0);await button.focus();
  return metrics;
 };
 const dest='docs/项目文档/assets/order-tooltip-bubble-20261130/';
 const shortMetrics=await verify(short);assert(shortMetrics.width<280,'Short reason shrinks to content');
 await page.waitForTimeout(250);await page.screenshot({path:dest+'short.png',fullPage:true});const region=await feature.boundingBox();await page.screenshot({path:dest+'detail.png',clip:{x:region.x-12,y:region.y,width:700,height:region.height+16}});await short.press('Escape');
 const help=feature.locator('tbody th [data-authorization-help]').first();
 await verify(help);assert(await tip(help).locator('.order-tooltip-content').innerText()!=='','Long help remains complete');
 await page.waitForTimeout(250);await page.screenshot({path:dest+'long.png',fullPage:true});await help.press('Escape');
 await page.setViewportSize({width:1000,height:720});await page.getByRole('link',{name:'订单下单间隔',exact:true}).click();
 const scroller=feature.locator('.order-feature-table-scroll');await scroller.evaluate(el=>el.scrollLeft=el.scrollWidth);
 await feature.locator('[data-order-card-toggle="0"][data-line="sdi"]').setChecked(false);
 const edge=feature.locator('[data-order-setting-row="order-cart"] [data-order-line="sdi"] [data-authorization-help]');
 await verify(edge);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'No page overflow at 1000px');
 await page.screenshot({path:dest+'narrow.png',fullPage:true});await edge.press('Escape');
 await scroller.evaluate(el=>el.scrollLeft=0);
 // A long field explanation flips below near the top of the scrolling viewport.
 await page.getByRole('link',{name:'订单下单间隔',exact:true}).click();await page.waitForTimeout(400);
 const flip=help;
 const scrollHost=host.locator('[data-settings-category-scroll]');
 // Stress the placement and inner scrolling with longer copy, then restore the exact product copy.
 const content=tip(flip).locator('.order-tooltip-content'),original=await content.textContent();
 await content.evaluate((el,text)=>el.textContent=text.repeat(8),original);
 await scrollHost.evaluate((el,y)=>el.scrollTop+=y-270,await flip.evaluate(el=>el.getBoundingClientRect().top));
 await page.waitForTimeout(250);
 const bottom=await verify(flip);assert(bottom.placement==='bottom','Long bubble flips below when space above is limited');
 assert(await content.evaluate(el=>el.scrollHeight>el.clientHeight),'Extra long copy scrolls inside bubble');
 await content.evaluate((el,text)=>el.textContent=text,original);await flip.press('Escape');
 await page.setViewportSize({width:1440,height:1000});await page.getByRole('link',{name:'订单下单间隔',exact:true}).click();
 await page.evaluate(()=>document.documentElement.classList.add('dark'));
 await verify(short);await page.waitForTimeout(250);await page.screenshot({path:dest+'dark.png',fullPage:true});
 return 'PASS: compact bubble, arrow alignment, hover/focus/Escape, long copy, above/below, 1000px edge and dark theme';
}
