const {chromium}=require('C:/Users/27273/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{const browser=await chromium.launch({channel:'chrome',headless:true});try{
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto('http://127.0.0.1:5320/Configuration%20center/buffet-rule.html');await page.locator('.rules-table').first().waitFor();
 for(const width of [1920,1440,1024,768,390]){await page.setViewportSize({width,height:1000});
  const r=await page.evaluate(()=>({page:document.documentElement.scrollWidth,viewport:innerWidth,card:getComputedStyle(document.querySelector('.card')).borderWidth,border:getComputedStyle(document.querySelector('.table-scroll')).borderWidth,fixed:document.querySelectorAll('.rules-table[style],.rules-table th[style]').length,table:document.querySelector('.rules-table').getBoundingClientRect().width,host:document.querySelector('.table-scroll').clientWidth}));
  assert.equal(r.card,'0px');assert.equal(r.border,'0px');assert.equal(r.fixed,0);assert.ok(r.page<=r.viewport,'page overflow');if(width>=1024)assert.ok(r.table<=r.host+1,'desktop overflow');console.log(width,r);
 }
 await page.setViewportSize({width:1440,height:1000});await page.screenshot({path:'output/buffet-fluid.png'});assert.deepEqual(errors,[]);
 await page.goto('http://127.0.0.1:5321/Configuration%20center/buffet-rule.html');
 const hostClass=await page.evaluate(async()=>{const ui=await import('/src/config/foh-buffet-rules-ui.ts');const wrap=document.createElement('div');wrap.innerHTML=ui.renderFohBuffetRulesPanel('./Configuration%20center/buffet-rule.html');return wrap.firstElementChild.className;});
 assert.ok(!/(^|\s)border(\s|$)|rounded-xl|shadow-sm/.test(hostClass),'host wrapper border is removed');
 console.log('PASS responsive and borderless buffet list; Vite host component compiles and renders without outer frame');
}finally{await browser.close()}})().catch(e=>{console.error(e);process.exit(1)});
