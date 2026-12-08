import { mkdir, readFile, writeFile } from 'node:fs/promises';

const id = process.argv[2];
if (!/^\d{10,24}$/.test(id ?? '')) throw Error('请提供 Figma 为本地插件生成的 ID');
const out = new URL('../../.cache/kiosk-suite-figma/', import.meta.url);
const contract = JSON.parse(await readFile(new URL('../../src/brand-decoration/kiosk-suite-contract.json', import.meta.url), 'utf8'));
const code = await readFile(new URL('./code.js', import.meta.url), 'utf8');
const html = await readFile(new URL('./ui.html', import.meta.url), 'utf8');
const zip = await readFile(new URL('../../node_modules/jszip/dist/jszip.min.js', import.meta.url), 'utf8');
await mkdir(out, { recursive: true });
await Promise.all([
    writeFile(new URL('manifest.json', out), JSON.stringify({
        name: '导出 Kiosk 套件', id, api: '1.0.0', editorType: ['figma'], main: 'code.js', ui: 'ui.html',
        documentAccess: 'dynamic-page', networkAccess: { allowedDomains: ['none'] },
    }, null, 2)),
    writeFile(new URL('code.js', out), 'const KIOSK_SUITE_CONTRACT = ' + JSON.stringify(contract) + ';\n' + code),
    writeFile(new URL('ui.html', out), html.replace('/* JSZIP */', () => zip.replace(/<\/script/gi, '<\\/script'))),
]);
console.log('Figma plugin manifest: ' + new URL('manifest.json', out).href);
