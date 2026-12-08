import JSZip from 'jszip';
import contract from './kiosk-suite-contract.json';

const KIB = 1024;
const MAX_PACKAGE = 512 * KIB;
const MAX_ASSET = 160 * KIB;
const MAX_ASSETS = 320 * KIB;

type PageId = keyof typeof contract;
type Orientation = 'portrait' | 'landscape';

interface ComponentStyle {
    color?: string;
    backgroundColor?: string;
    fontSize?: number;
    radius?: number;
}

interface TemplateComponent {
    binding: string;
    style: ComponentStyle;
    asset?: string;
}

interface TemplatePage {
    page: PageId;
    orientation: Orientation;
    layout: { gap: number; padding: number; heroPercent?: number };
    components: Record<string, TemplateComponent>;
}

export interface KioskSuitePackage {
    schemaVersion: 1;
    name: string;
    pages: Partial<Record<`${PageId}.${Orientation}`, TemplatePage>>;
    assets: Record<string, string>;
}

export function supportsKioskSuitePage(page: string): page is PageId {
    return Object.prototype.hasOwnProperty.call(contract, page);
}

export function mergeKioskSuitePage(current: KioskSuitePackage | undefined, imported: KioskSuitePackage, page: string) {
    const incoming = Object.entries(imported.pages);
    if (incoming.some(([, entry]) => entry.page !== page)) throw Error('页面包须只包含当前选中的页面');
    const assets = { ...current?.assets };
    const pages: KioskSuitePackage['pages'] = { ...current?.pages };
    const remappedAssets = new Map<string, string>();
    for (const [path, data] of Object.entries(imported.assets)) {
        let key = path;
        let counter = 1;
        while (assets[key] && assets[key] !== data) key = 'assets/' + counter++ + '-' + path.slice('assets/'.length);
        assets[key] = data;
        remappedAssets.set(path, key);
    }
    for (const [key, entry] of incoming) {
        const components = Object.fromEntries(Object.entries(entry.components).map(([slot, component]) => [slot,
            component.asset ? { ...component, asset: remappedAssets.get(component.asset) } : component,
        ]));
        pages[key as keyof typeof pages] = { ...entry, components };
    }
    const referencedAssets = new Set(Object.values(pages).flatMap(entry =>
        Object.values(entry.components).flatMap(component => component.asset ? [component.asset] : [])));
    return { ...imported, name: current?.name ?? imported.name, pages, assets: Object.fromEntries(
        Object.entries(assets).filter(([path]) => referencedAssets.has(path)),
    ) };
}

function record(value: unknown, label: string): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error(label + '须为 JSON 对象');
    return value as Record<string, unknown>;
}

function bounded(value: unknown, minimum: number, maximum: number, label: string): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < minimum || value > maximum) {
        throw Error(label + '须为 ' + minimum + '–' + maximum + ' 的整数');
    }
    return value;
}

function componentStyle(value: unknown, label: string): ComponentStyle {
    if (value === undefined) return {};
    const style = record(value, label);
    const result: ComponentStyle = {};
    for (const key of ['color', 'backgroundColor'] as const) {
        const color = style[key];
        if (color === undefined) continue;
        if (typeof color !== 'string' || !/^#[\da-f]{6}$/i.test(color)) throw Error(label + ' 的颜色须使用 #RRGGBB');
        result[key] = color;
    }
    if (style.fontSize !== undefined) result.fontSize = bounded(style.fontSize, 12, 64, label + ' 的字号');
    if (style.radius !== undefined) result.radius = bounded(style.radius, 0, 48, label + ' 的圆角');
    return result;
}

interface ZipEntryStream {
    on(event: 'data', listener: (chunk: Uint8Array) => void): void;
    on(event: 'error', listener: (error: Error) => void): void;
    on(event: 'end', listener: () => void): void;
    resume(): void;
    pause(): void;
}

function readEntry(zip: JSZip, path: string, limit: number): Promise<Uint8Array> {
    const entry = zip.file(path);
    if (!entry) throw Error('套件包缺少 ' + path);
    return new Promise((resolve, reject) => {
        const stream = (entry as typeof entry & { internalStream(type: 'uint8array'): ZipEntryStream }).internalStream('uint8array');
        const chunks: Uint8Array[] = [];
        let size = 0;
        stream.on('data', chunk => {
            size += chunk.byteLength;
            if (size > limit) {
                stream.pause();
                reject(Error(path + ' 解压后超过大小限制'));
                return;
            }
            chunks.push(chunk);
        });
        stream.on('error', reject);
        stream.on('end', () => {
            const bytes = new Uint8Array(size);
            let offset = 0;
            for (const chunk of chunks) {
                bytes.set(chunk, offset);
                offset += chunk.byteLength;
            }
            resolve(bytes);
        });
        stream.resume();
    });
}

async function readJson(zip: JSZip, path: string) {
    const bytes = await readEntry(zip, path, 32 * KIB);
    try {
        return record(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)), path);
    } catch {
        throw Error(path + ' 须为有效的 UTF-8 JSON 对象');
    }
}

const assetPath = /^assets\/[a-z0-9][a-z0-9._-]{0,80}\.(png|jpe?g|webp)$/i;

function readPage(value: Record<string, unknown>, page: PageId, orientation: Orientation) {
    const label = page + ' / ' + orientation;
    const layout = value.layout === undefined ? {} : record(value.layout, label + ' 布局');
    const components = record(value.components, label + ' 组件');
    const bindings: Record<string, string> = contract[page].required;
    const optional: Record<string, string> = contract[page].optional;
    const normalized: TemplatePage = {
        page, orientation,
        layout: {
            padding: bounded(layout.padding ?? 0, 0, 48, label + ' 边距'),
            gap: bounded(layout.gap ?? 0, 0, 32, label + ' 间距'),
        },
        components: {},
    };
    if (page === 'home' && layout.heroPercent !== undefined) {
        normalized.layout.heroPercent = bounded(layout.heroPercent, 38, 78, label + ' 主视觉占比');
    }
    for (const [slot, binding] of Object.entries(bindings)) {
        if (!Object.hasOwn(components, slot)) throw Error(label + ' 缺少必需组件 ' + slot);
        if (record(components[slot], slot).binding !== binding) throw Error(label + ' 的 ' + slot + ' 须绑定 ' + binding);
    }
    for (const [slot, entry] of Object.entries(components)) {
        const binding = Object.hasOwn(bindings, slot) ? bindings[slot] : Object.hasOwn(optional, slot) ? optional[slot] : undefined;
        const component = record(entry, slot);
        if (!binding || component.binding !== binding) throw Error(label + ' 包含不支持的组件或绑定：' + slot);
        const asset = component.asset;
        if (asset !== undefined && (!['logo', 'hero'].includes(slot) || typeof asset !== 'string' || !assetPath.test(asset))) {
            throw Error(label + ' 的 ' + slot + ' 素材引用无效');
        }
        normalized.components[slot] = { binding, style: componentStyle(component.style, slot), ...(typeof asset === 'string' ? { asset } : {}) };
    }
    return normalized;
}

function assetMime(path: string, bytes: Uint8Array) {
    const png = bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((value, index) => bytes[index] === value);
    const jpeg = bytes.length >= 3 && bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    const webp = bytes.length >= 12 && [82, 73, 70, 70, 87, 69, 66, 80].every((value, index) => bytes[index < 4 ? index : index + 4] === value);
    if (/\.png$/i.test(path) && png) return 'image/png';
    if (/\.jpe?g$/i.test(path) && jpeg) return 'image/jpeg';
    if (/\.webp$/i.test(path) && webp) return 'image/webp';
    throw Error(path + ' 的图片内容与扩展名不匹配');
}

export async function readKioskSuitePackage(file: File): Promise<KioskSuitePackage> {
    if (!/\.zip$/i.test(file.name) || file.size > MAX_PACKAGE) throw Error('请选择不超过 512 KB 的 ZIP 套件包');
    let zip: JSZip;
    try {
        zip = await JSZip.loadAsync(await file.arrayBuffer());
    } catch {
        throw Error('无法打开 ZIP 套件包');
    }
    const entries = Object.values(zip.files).filter(entry => !entry.dir);
    if (entries.length > 16 || entries.some(entry =>
        (entry.unsafeOriginalName && entry.unsafeOriginalName !== entry.name) ||
        (entry.name !== 'manifest.json' && !/^pages\/(home|menu)\.(portrait|landscape)\.json$/.test(entry.name) && !assetPath.test(entry.name)))) {
        throw Error('套件包包含不支持的文件或路径');
    }
    const manifest = await readJson(zip, 'manifest.json');
    if (manifest.schemaVersion !== 1 || manifest.channel !== 'kiosk') throw Error('仅支持第 1 版 Kiosk 套件包');
    const name = typeof manifest.name === 'string' ? manifest.name.trim() : '';
    if (!name || name.length > 40) throw Error('套件名称须为 1–40 字');
    if (!Array.isArray(manifest.pages) || !manifest.pages.length || manifest.pages.length > 4) {
        throw Error('套件包须声明首页或菜单页的横竖版');
    }
    const result: KioskSuitePackage = { schemaVersion: 1, name, pages: {}, assets: {} };
    for (const item of manifest.pages) {
        const entry = record(item, '页面声明');
        const { page, orientation } = entry;
        if ((page !== 'home' && page !== 'menu') || (orientation !== 'portrait' && orientation !== 'landscape')) {
            throw Error('套件包仅支持 Kiosk 首页和菜单页的横版、竖版');
        }
        const key = `${page}.${orientation}` as const;
        if (result.pages[key]) throw Error('重复声明页面 ' + key);
        result.pages[key] = readPage(await readJson(zip, 'pages/' + key + '.json'), page, orientation);
    }
    const assets = new Set(Object.values(result.pages).flatMap(page =>
        Object.values(page.components).flatMap(component => component.asset ? [component.asset] : [])));
    let total = 0;
    for (const path of assets) {
        const bytes = await readEntry(zip, path, MAX_ASSET);
        total += bytes.byteLength;
        if (total > MAX_ASSETS) throw Error('套件包引用的图片合计不能超过 320 KB');
        const mime = assetMime(path, bytes);
        const data = 'data:' + mime + ';base64,' + btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
        const image = new Image();
        image.src = data;
        try {
            await image.decode();
        } catch {
            throw Error('无法解码素材 ' + path);
        }
        if (image.naturalWidth > 4096 || image.naturalHeight > 4096) throw Error(path + ' 的尺寸不能超过 4096 px');
        result.assets[path] = data;
    }
    return result;
}

export async function exampleKioskSuitePackage() {
    const zip = new JSZip();
    const pages = (['home', 'menu'] as const).flatMap(page =>
        (['portrait', 'landscape'] as const).map(orientation => ({ page, orientation })));
    zip.file('manifest.json', JSON.stringify({ schemaVersion: 1, channel: 'kiosk', name: 'Kiosk 页面套件', pages }, null, 2));
    for (const { page, orientation } of pages) {
        const components = Object.fromEntries(Object.entries(contract[page].required).map(([id, binding]) => [id, {
            binding, ...(['start', 'add', 'cart'].includes(id) ? { style: { backgroundColor: '#205447', color: '#ffffff', radius: 12 } } : {}),
        }]));
        zip.file('pages/' + page + '.' + orientation + '.json', JSON.stringify({
            layout: { padding: 16, gap: 12, ...(page === 'home' ? { heroPercent: 60 } : {}) },
            components,
        }, null, 2));
    }
    return zip.generateAsync({ type: 'blob', mimeType: 'application/zip' });
}
