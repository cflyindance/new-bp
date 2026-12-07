// Isolated storage: this runner never reads or rewrites the browser's saved permissions.
import {buildSync} from 'esbuild';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const output=fileURLToPath(new URL('../.cache/employee-preview/test.cjs',import.meta.url));
buildSync({entryPoints:[fileURLToPath(new URL('./verify-employee-merchant-preview.ts',import.meta.url))],bundle:true,platform:'node',format:'cjs',outfile:output,loader:{'.css':'empty','.jpg':'empty'},logLevel:'silent'});
globalThis.window=new EventTarget();
window.location={hostname:'127.0.0.1',hash:'',pathname:'/'};
globalThis.location=window.location;
for(const kind of ['localStorage','sessionStorage']){
  const values=new Map();
  globalThis[kind]={getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,String(value)),removeItem:key=>values.delete(key)};
}
sessionStorage.setItem('menusifu-admin-auth-email','demo.menusifu.cn');
globalThis.document={documentElement:{lang:'zh-CN'},querySelector:()=>null};
createRequire(import.meta.url)(output);
