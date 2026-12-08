const {chromium}=require('C:/Users/27273/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});try{
 const p=await b.newPage({viewport:{width:1920,height:1080}});p.setDefaultTimeout(30000);
 const url='http://127.0.0.1:5323/#/operations/queue-call/buffet-rules';
 await p.goto(url);await p.waitForLoadState('networkidle');
 if(await p.locator('#login-email').count()){
  await p.getByRole('button',{name:'登录',exact:true}).click();await p.waitForLoadState('networkidle');await p.goto(url);
 }
 if(await p.locator('[data-onboarding-root]').count()){
  await p.getByRole('button',{name:'全功能/不确定',exact:true}).click();await p.locator('[data-ob-next]').click();
  await p.locator('[data-ob-pl="pos"]').click();await p.locator('[data-ob-next]').click();await p.locator('[data-ob-finish]').click();await p.goto(url);
 }
 await p.locator('[data-foh-buffet-rules-root]').waitFor();
 for(const width of [1440,1920,2560]){
  await p.setViewportSize({width,height:1080});
  const box=await p.evaluate(()=>{const r=document.querySelector('[data-foh-buffet-rules-root]'),m=r.closest('main'),s=getComputedStyle(m);return{root:r.getBoundingClientRect().width,available:m.clientWidth-parseFloat(s.paddingLeft)-parseFloat(s.paddingRight),page:document.documentElement.scrollWidth,viewport:innerWidth};});
  assert.ok(Math.abs(box.root-box.available)<3,JSON.stringify(box));assert.ok(box.page<=box.viewport);if(width===2560)assert.ok(box.root>1440,'not capped at 90rem');console.log(width,box);
 }
 await p.screenshot({path:'output/buffet-page-fluid.png'});console.log('PASS full navigation page fills host content beyond 1440px');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
