// Task-owned isolated browser. CLI: playwright-cli run-code --filename scripts/verify-m-role-editor.browser.js
async (page) => {
  const check=(value,message)=>{if(!value)throw Error(message);};
  const root=page.locator('#m-permission-center');
  const grant=key=>root.locator('[data-role-tree-grant="'+key+'"]');
  const toggle=key=>root.locator('[data-role-tree-toggle="'+key+'"]');
  const save=root.getByRole('button',{name:'保存更改',exact:true});
  const comparison=page.getByRole('dialog',{name:'确认保存更改',exact:true});
  const previous=await page.evaluate(async()=>{
    const store=await import('/src/permissions/m-platform-store.ts');
    return {raw:localStorage.getItem(store.M_PERMISSION_STORAGE),revision:store.readMState().revision,
      merchant:localStorage.getItem('menusifu:provider-merchant-access:v1')};
  });
  await page.evaluate(()=>{location.hash='/m-platform/permissions/roles/edit/m-demo-merchant'});
  await root.locator('[data-role-tree-category="m:module:merchants"]').click();
  await toggle('m:page:stores').click();
  await grant('m:page:stores').selectOption('edit');
  const status=grant('m:action:stores:status');
  const enter=grant('m:action:stores:impersonate');
  await status.selectOption('edit');
  await grant('m:page:stores').selectOption('read');
  check(await status.locator('option[value=edit]').isDisabled(),'readonly page blocks write');
  check(!(await enter.locator('option[value=edit]').isDisabled()),'readonly page permits independent non-write operation');
  await grant('m:module:merchants').selectOption('hidden');
  check(await grant('m:page:stores').locator('option[value=read]').isDisabled(),'hidden parent gates child');
  await grant('m:module:merchants').selectOption('read');
  await grant('m:page:stores').selectOption('edit');
  check(await status.inputValue()==='edit','configured action retained after restoring the parent');
  const search=root.getByRole('textbox',{name:'搜索菜单或操作'});
  await search.fill('不存在的菜单xyz');
  await root.getByText('没有匹配的权限项',{exact:true}).waitFor();
  await search.fill('');
  await root.getByRole('button',{name:'查看菜单效果',exact:true}).click();
  await root.locator('.pc-editor').waitFor();
  check(await root.locator('[data-role-tree-grant]').count()===0,'preview is readonly');
  await root.getByRole('button',{name:'返回编辑',exact:true}).click();
  await save.click();
  await comparison.getByRole('button',{name:'关闭'}).click();
  check(await save.isEnabled(),'cancel preserves draft');
  await page.evaluate(()=>{
    window.__mRoleOriginalSet=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(key==='menusifu:m-platform-permissions:v1')throw Error('受控验证：存储写入失败');
      return window.__mRoleOriginalSet.call(this,key,value);
    };
  });
  try {
    await save.click();
    await comparison.getByRole('button',{name:'确认保存'}).click();
    await comparison.getByRole('alert').getByText('受控验证：存储写入失败').waitFor();
    await comparison.getByRole('button',{name:'关闭'}).click();
  } finally {
    await page.evaluate(()=>{Storage.prototype.setItem=window.__mRoleOriginalSet;delete window.__mRoleOriginalSet;});
  }
  await save.click();
  await comparison.getByRole('button',{name:'确认保存'}).click();
  await root.getByText('保存成功',{exact:true}).waitFor();
  try {
    const current=await page.evaluate(async()=>{
      const store=await import('/src/permissions/m-platform-store.ts');
      return {state:store.readMState(),merchant:localStorage.getItem('menusifu:provider-merchant-access:v1')};
    });
    check(current.state.revision===previous.revision+1,'exactly one revision written');
    check(current.state.roles.find(role=>role.id==='m-demo-merchant').grants['m:action:stores:status']==='edit','write persisted');
    check(current.merchant===previous.merchant,'provider data isolated');
    await grant('m:page:stores').selectOption('read');
    page.once('dialog',dialog=>dialog.dismiss());
    await root.getByRole('button',{name:'返回',exact:true}).click();
    check(page.url().includes('/roles/edit/'),'leave cancel stays in editor');
    page.once('dialog',dialog=>dialog.accept());
    await root.getByRole('button',{name:'返回',exact:true}).click();
    await root.getByRole('heading',{name:'平台管理角色与权限',exact:true}).waitFor();
  } finally {
    await page.evaluate(async raw=>{
      const store=await import('/src/permissions/m-platform-store.ts');
      if(raw===null)localStorage.removeItem(store.M_PERMISSION_STORAGE);else localStorage.setItem(store.M_PERMISSION_STORAGE,raw);
    },previous.raw);
  }
  return 'PASS checkbox editor, hierarchy gates, readonly actions, search, preview, failed write, draft protection and isolation';
}
