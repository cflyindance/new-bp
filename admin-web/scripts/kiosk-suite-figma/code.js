/* KIOSK_SUITE_CONTRACT is supplied by build.mjs. */
figma.showUI(__html__, { width: 380, height: 250, themeColors: true });

const bounded = (value, min, max) => Number.isFinite(value) ? Math.max(min, Math.min(max, Math.round(value))) : min;
const colorOf = node => {
    if (!Array.isArray(node?.fills)) return undefined;
    const fill = node.fills.find(item => item.type === 'SOLID' && item.visible !== false && (item.opacity ?? 1) === 1);
    if (!fill) return undefined;
    return '#' + [fill.color.r, fill.color.g, fill.color.b].map(channel =>
        bounded(channel * 255, 0, 255).toString(16).padStart(2, '0')).join('');
};
function componentStyle(node) {
    const text = node.type === 'TEXT' ? node : node.findOne?.(child => child.type === 'TEXT' && child.visible);
    const style = {};
    const color = colorOf(text);
    const background = node.type !== 'TEXT' && colorOf(node);
    if (color) style.color = color;
    if (background) style.backgroundColor = background;
    if (typeof text?.fontSize === 'number') style.fontSize = bounded(text.fontSize, 12, 64);
    if (typeof node.cornerRadius === 'number') style.radius = bounded(node.cornerRadius, 0, 48);
    return style;
}

async function buildPackage(name) {
    if (typeof name !== 'string' || !name.trim() || name.trim().length > 40) throw Error('套件名称须为 1–40 字');
    const selection = figma.currentPage.selection;
    if (!selection.length || selection.length > 4) throw Error('请选择 1–4 个首页或菜单页 Frame');
    const manifest = { schemaVersion: 1, channel: 'kiosk', name: name.trim(), pages: [] };
    const files = [];
    const seen = new Set();
    let assetBytes = 0;
    for (const frame of selection) {
        const match = /^(home|menu)\.(portrait|landscape)$/.exec(frame.name);
        if (frame.type !== 'FRAME' || !match) throw Error('Frame 命名须使用 home.portrait、home.landscape、menu.portrait 或 menu.landscape');
        const [, page, orientation] = match;
        if (seen.has(frame.name)) throw Error('重复的页面：' + frame.name);
        if ((frame.width > frame.height) !== (orientation === 'landscape') || frame.width === frame.height)
            throw Error(frame.name + ' 的方向与 Frame 尺寸不符');
        seen.add(frame.name);
        const { required, optional } = KIOSK_SUITE_CONTRACT[page];
        const components = {};
        const layout = { padding: bounded(frame.paddingLeft, 0, 48), gap: bounded(frame.itemSpacing, 0, 32) };
        const marked = new Map();
        for (const node of frame.findAll(child => child.visible && /^@[a-z]+(?:\s|$)/i.test(child.name))) {
            const key = /^@([a-z]+)/i.exec(node.name)[1];
            if (marked.has(key)) throw Error(frame.name + ' 重复标记 @' + key);
            marked.set(key, node);
        }
        for (const [slot, binding] of Object.entries({ ...required, ...optional })) {
            const node = marked.get(slot);
            if (!node) {
                if (Object.hasOwn(required, slot)) throw Error(frame.name + ' 缺少 @' + slot);
                continue;
            }
            const component = { binding, style: componentStyle(node) };
            if (slot === 'logo' || slot === 'hero') {
                const limit = slot === 'logo' ? 512 : 1600;
                const width = Math.max(1, node.width);
                const height = Math.max(1, node.height);
                const bytes = await node.exportAsync({ format: 'PNG', constraint: { type: 'SCALE', value: Math.min(1, limit / Math.max(width, height)) } });
                assetBytes += bytes.length;
                if (bytes.length > 160 * 1024 || assetBytes > 320 * 1024) throw Error(frame.name + ' 的素材超过大小限制，请压缩 @' + slot);
                component.asset = 'assets/' + frame.name + '-' + slot + '.png';
                files.push({ path: component.asset, bytes });
                if (slot === 'hero') layout.heroPercent = bounded((orientation === 'landscape' ? width / frame.width : height / frame.height) * 100, 38, 78);
            }
            components[slot] = component;
            marked.delete(slot);
        }
        if (marked.size) throw Error(frame.name + ' 有未识别的组件 @' + marked.keys().next().value);
        manifest.pages.push({ page, orientation });
        files.push({ path: 'pages/' + frame.name + '.json', text: JSON.stringify({ layout, components }, null, 2) });
    }
    return [{ path: 'manifest.json', text: JSON.stringify(manifest, null, 2) }, ...files];
}

figma.ui.onmessage = async message => {
    if (message?.type !== 'export') return;
    try {
        const files = await buildPackage(message.name);
        figma.ui.postMessage({ type: 'package', files });
    } catch (failure) {
        figma.ui.postMessage({ type: 'error', message: failure instanceof Error ? failure.message : String(failure) });
    }
};
