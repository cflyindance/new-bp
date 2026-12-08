const {chromium}=require('C:/Users/27273/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert=require('node:assert/strict'),fs=require('node:fs');
(async()=>{const b=await chromium.launch({channel:'chrome',headless:true});try{
 const p=await b.newPage({viewport:{width:1600,height:1000}}),errors=[];p.on('pageerror',e=>errors.push(e.message));
 const url='http://127.0.0.1:5324/#/operations/queue-call/menu-order-limits/operation-log';
 await p.goto(url);await p.waitForLoadState('networkidle');
 if(await p.locator('#login-email').count()){await p.getByRole('button',{name:'登录',exact:true}).click();await p.waitForLoadState('networkidle');await p.goto(url);}
 if(await p.locator('[data-onboarding-root]').count()){await p.getByRole('button',{name:'全功能/不确定',exact:true}).click();await p.locator('[data-ob-next]').click();await p.locator('[data-ob-pl="pos"]').click();await p.locator('[data-ob-next]').click();await p.locator('[data-ob-finish]').click();await p.goto(url);}
 const select=p.getByLabel('变更类型',{exact:true});await select.waitFor();
 assert.deepEqual(await select.locator('option').evaluateAll(opts=>opts.map(o=>[o.value,o.textContent])),[['','变更类型'],['0','自助餐限购'],['2','菜品搭配'],['3','下单设置']]);
 await p.evaluate(()=>{const store=document.querySelector('select[name="store"] option[value]:not([value=""])').value;localStorage.setItem('menusifu:foh-order-audit:v1:category-compat',JSON.stringify({id:'category-compat',at:new Date().toISOString(),actor:'测试操作人',category:1,action:'编辑',name:'旧分类回归',stores:[store],fields:[{label:'数量',before:'2',after:'3'}]}));});
 await p.reload();await p.getByLabel('变更类型',{exact:true}).selectOption('0');
 const row=p.locator('tbody tr').filter({hasText:'旧分类回归'});await row.waitFor();assert.equal(await row.locator('[data-column-label="变更类型"]').innerText(),'自助餐限购');
 assert.ok(!(await p.locator('body').innerText()).includes('菜单下单限制'));await row.getByRole('button',{name:'查看详情'}).click();await p.locator('dialog[open]').waitFor();await p.getByRole('button',{name:'关闭详情'}).click();
 await p.getByLabel('变更类型',{exact:true}).selectOption('2');assert.equal(await p.locator('tbody tr').filter({hasText:'旧分类回归'}).count(),0);
 await p.getByLabel('变更类型',{exact:true}).selectOption('0');fs.mkdirSync('output',{recursive:true});await p.screenshot({path:'output/order-audit-category.png'});assert.deepEqual(errors,[]);console.log('PASS three categories, legacy ID 1 visible/filterable as buffet, details and category separation');
}finally{await b.close()}})().catch(e=>{console.error(e);process.exit(1)});
