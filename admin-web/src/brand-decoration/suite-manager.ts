import { bindBrandMoreActions, renderBrandMoreActions } from '../config/brand-more-actions';
import { exampleKioskSuitePackage, mergeKioskSuitePage, readKioskSuitePackage, supportsKioskSuitePage, type KioskSuitePackage } from './kiosk-suite-package';
import { advanceOrderTrial, startOrderTrial, type OrderTrial } from './order-trial';
import { resolveMotionDurations, resolvePageMotion } from './motion';
import { renderStandalonePageHeader } from '../ui/standalone-page-header';
import { suitePrices, suitePriceLabel, validateSuitePrices, type SuitePrice } from './suite-pricing';
import { PAGE_STAGES, pageCard, revealPageCard } from './preview-page-cards';

import { applyPageSuite, newScheme, pages, pageSuites, LAYOUT_PRESETS, type Channel, type CatalogPageSuite, type DecorationData, type KioskSuiteHome, type SuitePageStyleImages } from './domain';
import { SUITE_INDUSTRIES } from './industry-suites';
import { decorationScope } from './scope';
import { getAuthenticatedEmail } from '../auth/login';

import { openConfirmDialog } from '../ui/app-confirm-dialog';
import { initializePlatformSuiteScenarios, readSuiteOperations, readSuites, SUITE_OPERATIONS, writeSuites, type SuiteLogSnapshot, type SuiteOperation, type SuiteOperationRecord, type SuiteRow } from './suite-registry';
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' }[c]!));
const opt = (value: string, label: string, selected = '') => '<option value="' + esc(value) + '"' + (value === selected ? ' selected' : '') + '>' + esc(label) + '</option>';
const price = (n = 0) => n ? 'US$' + (n / 100).toFixed(2) : '免费';
const themes = { jade: '松石绿', noir: '石墨灰', terra: '陶土红' } as const;
const suiteImageTypes = ['image/png', 'image/jpeg', 'image/webp'];
async function readSuiteImage(file: File): Promise<string> {
    const uri = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
    const image = new Image();
    image.src = uri;
    await image.decode();
    return uri;
}

const industries = ['', ...SUITE_INDUSTRIES.map(item => item.id)];
type SuiteManagerAccess = {
    platform: boolean;
    historyPage?: boolean;
    brand?: string;
    brandName: string;
    canWrite: () => boolean;
    canPrice?: () => boolean;
};

function platformSuiteScenarios(): SuiteRow[] {
    const updated = new Date().toISOString();
    return (['kiosk', 'emenu'] as const).flatMap(channel => {
        const [first, second, third] = pageSuites(channel);
        const draft = { ...first, id: 'list-draft-' + channel, name: '清晨简约', version: 1, pricing: undefined, priceUsdCents: undefined };
        const active = { ...second, id: 'list-revision-' + channel, name: '暖色食集', version: 2 };
        const offline = { ...third, id: 'list-offline-' + channel, name: '街角食堂', version: 1 };
        return [
            { id: draft.id, channel, draft, updated },
            { id: active.id, channel, active, draft: { ...active, version: 3 }, updated },
            { id: offline.id, channel, active: offline, offline: true, updated },
        ];
    });
}

export function bindMerchantSuiteManager(root: HTMLElement) {
    const scope = decorationScope();
    if (!scope.key || !scope.suiteBrand) { root.innerHTML = '<p role="alert">请先选择有权访问的品牌</p>'; return; }
    return bindSuiteManager(root, {
        platform: false, brand: scope.suiteBrand, brandName: scope.brandName,
        canWrite: () => {
            const current = decorationScope();
            return location.hash.split('?')[0] === '#/brand-decoration/suites' &&
                current.suiteBrand === scope.suiteBrand && current.canWrite;
        },
    });
}

export function bindSuiteManager(root: HTMLElement, { platform, historyPage = false, brand, brandName, canWrite, canPrice = () => false }: SuiteManagerAccess) {
    let channel: Channel = 'kiosk';
    let activePreview: AbortController | undefined;
    let query = '', industry = '*', filter = '', message = '';
    const industryName = (id: string) => SUITE_INDUSTRIES.find(item => item.id === id)?.label ?? '通用';
    const suite = (row: SuiteRow) => (row.active ?? row.draft)!;
    const status = (row: SuiteRow) => !row.active ? '草稿' : row.offline ? '已下架' : '已上架';
    const describe = (row: SuiteRow): SuiteLogSnapshot => {
        const value = suite(row);
        return {
            name: value.name, status: status(row), industry: industryName(value.industry ?? ''),
            version: row.active ? 'v' + row.active.version + (row.draft ? ' · 草稿 v' + row.draft.version : '') : '待发布 v' + value.version,
            price: !row.active && value.priceUsdCents == null && !value.pricing?.length ? '未定价' : priceSummary(value),
        };
    };
    function save(row: SuiteRow, operation: SuiteOperation, previous?: SuiteRow) {
        if (!(operation === '定价' ? canPrice() : canWrite())) throw Error('暂无套件管理权限');
        const saved = readSuites(brand);
        const current = saved.find(item => item.channel === row.channel && item.id === row.id) ?? previous;
        const next = saved.filter(item => item.channel !== row.channel || item.id !== row.id);
        const at = new Date().toISOString();
        const removed = operation === '删除';
        if (!removed) next.push({ ...row, updated: at });
        writeSuites(next, brand, platform ? {
            id: crypto.randomUUID(), at, actor: getAuthenticatedEmail() ?? '', suiteId: row.id, channel: row.channel, operation,
            before: current && describe(current), after: removed ? undefined : describe(row),
        } : undefined);
    }
    function merchantSuiteReferences(row: SuiteRow) {
        const schemeIds = new Set<string>();
        for (const key of Object.keys(localStorage)) {
            if (!key.startsWith('menusifu:brand-decoration:v1:')) continue;
            const data = JSON.parse(localStorage.getItem(key) ?? '{}') as Pick<DecorationData, 'schemes' | 'releases'>;
            const seen = new Set<string>();
            const currentReleases = (data.releases ?? []).flatMap(release => {
                if (!release.snapshot || seen.has(release.snapshot.id)) return [];
                seen.add(release.snapshot.id);
                return release.offShelf ? [] : [release.snapshot];
            });
            for (const scheme of [...(data.schemes ?? []), ...currentReleases]) {
                if (scheme.channel === row.channel && scheme.pageSuite?.id === row.id) schemeIds.add(scheme.id);
            }
        }
        return schemeIds.size;
    }
    function dialog(title: string, content: string) {
        const node = document.createElement('dialog');
        node.className = 'bd-card bd-suite-manager-dialog';
        node.innerHTML = '<header><h2>' + esc(title) + '</h2><button aria-label="关闭" type="button">×</button></header>' + content;
        node.querySelector('button')!.onclick = () => node.close();
        node.addEventListener('close', () => node.remove(), { once: true });
        root.append(node);
        node.showModal();
        return node;
    }
    function preview(value?: CatalogPageSuite, line = channel) {
        const catalog = pages(line);
        let page = 'home', orientation = 'portrait';
        const node = dialog(value?.name ?? '系统布局', '<section class="bd-preview bd-suite-preview">' +
            '<div class="bd-suite-pages"><strong>预览页面</strong><div class="bd-page-cards" role="group" aria-label="预览页面">' +
            catalog.map(([id, name]) => pageCard(id, name, page, 'data-managed-preview-page')).join('') + '</div></div>' +
            '<div class="bd-suite-effect"><div class="bd-preview-toolbar"><fieldset class="bd-preview-direction" aria-label="预览方向"><div>' +
            '<label><input type="radio" name="suite-direction" value="portrait" checked><span>竖版</span></label>' +
            '<label><input type="radio" name="suite-direction" value="landscape"><span>横版</span></label>' +
            '</div></fieldset></div><div class="bd-suite-frame" data-orientation="portrait">' +
            '<iframe title="套件效果预览" sandbox="allow-scripts allow-same-origin"></iframe></div></div></section>');
        node.classList.add('bd-suite-management-preview');
        const frame = node.querySelector('iframe')!;
        const grid = node.querySelector<HTMLElement>('.bd-page-cards')!;
        const cards = Array.from(grid.querySelectorAll<HTMLButtonElement>('[data-managed-preview-page]'));
        const scheme = newScheme(line, value?.name ?? '系统布局', brandName);
        if (value) applyPageSuite(scheme, value, true);
        const show = () => {
            frame.parentElement!.dataset.orientation = orientation;
            frame.contentWindow?.postMessage({ type:'bd-render', scheme, page, orientation, wheelPageNavigation: true }, location.origin);
        };
        const selectPage = (card: HTMLButtonElement) => {
            if (card.dataset.value === page) return;
            page = card.dataset.value!;
            cards.forEach(item => item.setAttribute('aria-pressed', String(item === card)));
            revealPageCard(card, grid);
            show();
        };
        cards.forEach(card => card.onclick = () => selectPage(card));
        activePreview?.abort();
        const lifetime = activePreview = new AbortController();
        let lastWheel = -Infinity;
        window.addEventListener('message', event => {
            if (event.origin !== location.origin || event.source !== frame.contentWindow || !node.open ||
                event.data?.type !== 'bd-preview-wheel' || event.data.page !== page) return;
            const direction = event.data.direction;
            if ((direction !== 1 && direction !== -1) || performance.now() - lastWheel < 220) return;
            const index = cards.findIndex(item => item.dataset.value === page);
            lastWheel = performance.now();
            selectPage(cards[(index + direction + cards.length) % cards.length]);
        }, { signal: lifetime.signal });
        node.addEventListener('close', () => lifetime.abort(), { once: true });
        frame.onload = show;
        node.onchange = event => {
            const control = event.target as HTMLInputElement;
            if (control.name !== 'suite-direction') return;
            orientation = control.value;
            show();
        };
        frame.src = import.meta.env.BASE_URL + 'brand-decoration-preview/index.html';
    }
    function editor(row: SuiteRow) {
        const old = row.draft ?? row.active;
        const platformFlow = platform && !old;

        const stepTitles = ['基本信息', '页面布局'];
        let cover = old?.cover, loading = false, importing = false;
        let kioskHome: KioskSuiteHome = { ...old?.kioskHome };
        let kioskPackage = old?.kioskPackage;
        let pageStyleImages: SuitePageStyleImages = structuredClone(old?.pageStyleImages ?? {});
        const homeConfig = () => row.channel === 'kiosk' && Object.keys(kioskHome).length ? kioskHome : undefined;
        const coverInput = '<input name="cover" type="file" accept="image/png,image/jpeg,image/webp">';
        const node = dialog(old ? '编辑套件' : '基本信息', '<form>' +
            '<div class="bd-suite-basics"><label>套件名称<input name="name" maxlength="40" required value="' + esc(old?.name ?? '') +
            '"></label><label>产线' + (old ? '<input readonly value="' + (row.channel === 'kiosk' ? 'Kiosk' : 'eMenu') + '">' :
            '<select name="line" required><option value="">请选择产线</option>' +
            opt('kiosk','Kiosk') + opt('emenu','eMenu') + '</select>') + '</label><label>业态<select name="industry">' + industries.map(id => opt(id,industryName(id),old?.industry)).join('') +
            '</select></label>' + (old ? '<label>封面' + coverInput + '</label>' :
                '<fieldset class="bd-suite-cover-field"><legend>封面 <small>选填</small></legend><div>' +
                '<img data-suite-cover-preview alt="套件封面" hidden><label class="bd-link bd-suite-cover-picker">' +
                '<span data-suite-cover-action>上传封面</span>' + coverInput + '</label></div>' +
                '<small>PNG、JPEG、WebP，最大 300 KB</small></fieldset>') + '</div>' +
            '<p role="alert"></p><div class="bd-suite-workspace' + (platform ? ' bd-suite-inline-art' : '') + '">' +
            '<aside>' + (platformFlow ? '<select name="preset" hidden></select>' : '<label>默认布局<select name="preset"></select></label>') + '<div data-pages class="bd-suite-page-scroll" aria-label="装修页面"></div></aside>' +
            '<section class="bd-suite-editor-preview"><div class="bd-preview-toolbar"><strong>效果预览</strong><div class="bd-suite-preview-tools"><fieldset class="bd-preview-direction" aria-label="预览方向"><div>' +
            '<label><input type="radio" name="orientation" value="portrait" checked><span>竖版</span></label>' +
            '<label><input type="radio" name="orientation" value="landscape"><span>横版</span></label></div></fieldset>' +
            '</div></div>' +
            (platform ? '<div class="bd-suite-preview-pair"><section aria-label="系统默认样式"><h3>系统默认样式</h3>' +
                '<div class="bd-suite-frame" data-orientation="portrait"><iframe title="系统默认样式" data-suite-system-frame sandbox="allow-scripts allow-same-origin"></iframe></div></section>' +
                '<section aria-labelledby="bd-suite-page-style-title"><div class="bd-suite-style-heading"><h3 id="bd-suite-page-style-title">套件页面样式</h3>' +
                '<div class="bd-suite-style-controls"><div class="bd-suite-style-actions" data-suite-style-actions hidden><label class="bd-link bd-suite-cover-picker"><span>更换</span>' +
                '<input aria-label="更换整页图" type="file" data-page-style-upload accept="image/png,image/jpeg,image/webp"></label>' +
                '<button type="button" class="bd-link" data-page-style-remove aria-label="删除整页图">删除</button></div>' +
                '<label class="bd-link bd-suite-import bd-suite-page-zip" data-suite-page-zip hidden><span>导入页面套件包</span><input aria-label="导入页面套件包" type="file" accept=".zip,application/zip"></label></div></div>' +
                '<div class="bd-suite-frame bd-suite-style-content"><iframe title="可交互套件页面" data-suite-package-frame hidden sandbox="allow-scripts allow-same-origin"></iframe><div class="bd-suite-style-empty" data-suite-style-empty>' +
                '<p class="bd-help" data-suite-zip-hint hidden>此页面暂不支持导入套件包。</p>' +
                '<label class="bd-link bd-suite-cover-picker" data-suite-legacy-art><span>上传整页图</span><input aria-label="上传整页图" type="file" data-page-style-upload accept="image/png,image/jpeg,image/webp"></label>' +
                '<p class="bd-help" data-suite-legacy-art>整页图须包含左侧系统默认样式中的字段和操作入口。PNG、JPEG、WebP，最大 300 KB</p></div>' +
                '<img class="bd-suite-style-image" data-suite-style-image alt="当前页面的套件样式图" hidden></div></section></div>' :
                '<div class="bd-suite-frame" data-orientation="portrait"><iframe title="套件页面样式" data-suite-style-frame sandbox="allow-scripts allow-same-origin"></iframe></div>') +
            '</section>' +
            (platform ? '' : '<aside data-current-layout></aside>') + '</div></form>');
        node.classList.add('bd-suite-editor');
        const nextAction = '<button type="button" class="bd-primary" data-suite-next>下一步：页面布局</button>';
        const configPicker = '<label class="bd-link bd-suite-import">选择 JSON 文件<input form="bd-suite-editor-form" name="suite-file" type="file" accept=".json,application/json"></label>';
        const configExample = '<button class="bd-link" type="button" data-suite-config-example>下载配置示例</button>';
        const layoutActions = (platform ? renderBrandMoreActions('更多操作', '<button type="button" data-suite-config-open>导入布局配置</button>') :
            configPicker.replace('选择 JSON 文件', '导入配置') + configExample) +
            '<button form="bd-suite-editor-form" class="bd-primary">保存草稿</button>';
        const packageActions = platform ?
            '<button type="button" class="bd-link" data-suite-zip-action data-suite-zip-open aria-haspopup="dialog">导入整套套件</button>' : '';
        if (platform) {
            const importDialog = (kind: string, title: string, actions: string) =>
                '<dialog class="bd-suite-import-dialog" data-suite-import-dialog="' + kind + '" aria-label="' + title + '">' +
                '<header><h2>' + title + '</h2><button type="button" class="bd-link" data-import-close>关闭</button></header>' +
                '<div class="bd-toolbar">' + actions + '</div><p role="alert" data-import-error></p></dialog>';
            node.insertAdjacentHTML('beforeend', importDialog('zip', '导入整套套件',
                '<label class="bd-link bd-suite-import">选择 ZIP 文件<input name="suite-zip" type="file" accept=".zip,application/zip"></label>' +
                '<button type="button" class="bd-link" data-suite-zip-example>下载示例套件包</button>' +
                '<button type="button" class="bd-link" data-suite-zip-clear hidden>移除套件包</button>') +
                importDialog('config', '导入布局配置', configPicker + configExample));
        }
        const heading = node.querySelector('header')!;
        if (platformFlow) {
            heading.outerHTML = renderStandalonePageHeader({
                level: 2,
                titleHtml: stepTitles[0],
                backHtml: '<button type="button">返回套件列表</button>',
                className: 'bd-flow-header bd-suite-flow-header',
                progressHtml: '<div class="bd-flow-meter" aria-hidden="true"><i data-suite-progress></i></div>',
                actionsHtml: nextAction + packageActions + layoutActions,
            });
        } else {
            const button = heading.querySelector('button')!;
            button.textContent = '←';
            heading.prepend(button);
            heading.insertAdjacentHTML('beforeend', '<div class="bd-toolbar">' + (old ? '' : nextAction) + packageActions + layoutActions + '</div>');
        }
        node.setAttribute('aria-labelledby', 'bd-suite-editor-title');
        const title = node.querySelector('h2')!;
        title.id = 'bd-suite-editor-title';
        const back = node.querySelector<HTMLButtonElement>('header button')!;
        const progress = node.querySelector<HTMLElement>('[data-suite-progress]');
        const form = node.querySelector('form')!;
        form.id = 'bd-suite-editor-form';
        const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;
        const error = (failure: unknown) => {
            const alert = node.querySelector('[data-suite-import-dialog][open] [data-import-error]') ?? form.querySelector('p')!;
            alert.textContent = (failure as Error).message;
        };
        const zipDialog = node.querySelector<HTMLDialogElement>('[data-suite-import-dialog="zip"]');
        const configDialog = node.querySelector<HTMLDialogElement>('[data-suite-import-dialog="config"]');
        const zipOpen = node.querySelector<HTMLButtonElement>('[data-suite-zip-open]');
        const configOpen = node.querySelector<HTMLButtonElement>('[data-suite-config-open]');
        bindBrandMoreActions(node);
        for (const [panel, trigger] of [[zipDialog, zipOpen], [configDialog, configOpen]] as const) {
            if (!panel || !trigger) continue;
            trigger.onclick = () => {
                if (loading || importing) return;
                panel.querySelector('[data-import-error]')!.textContent = '';
                panel.showModal();
            };
            panel.querySelector<HTMLButtonElement>('[data-import-close]')!.onclick = () => {
                if (!importing) panel.close();
            };
            panel.addEventListener('cancel', event => {
                event.stopPropagation();
                if (importing) event.preventDefault();
            });
        }
        const templates = () => pageSuites(row.channel, (field('industry').value || undefined) as CatalogPageSuite['industry']);
        let catalog = pages(row.channel);
        let page = 'home';
        let orientation: 'portrait' | 'landscape' = 'portrait';
        const overrides: CatalogPageSuite['layouts'] = Object.create(null);
        const template = () => templates().find(item => item.preset === field('preset').value)!;
        const systemFrame = node.querySelector<HTMLIFrameElement>('[data-suite-system-frame]');
        const frame = systemFrame ?? node.querySelector<HTMLIFrameElement>('[data-suite-style-frame]')!;
        const styleImage = node.querySelector<HTMLImageElement>('[data-suite-style-image]');
        const styleEmpty = node.querySelector<HTMLElement>('[data-suite-style-empty]');
        const styleActions = node.querySelector<HTMLElement>('[data-suite-style-actions]');
        const packageFrame = node.querySelector<HTMLIFrameElement>('[data-suite-package-frame]');
        const zipHint = node.querySelector<HTMLElement>('[data-suite-zip-hint]');
        const pageZipControl = node.querySelector<HTMLLabelElement>('[data-suite-page-zip]');
        const pageZipInput = pageZipControl?.querySelector('input');
        const pageZipHeader = pageZipControl?.parentElement;
        const zipControls = node.querySelectorAll<HTMLElement>('[data-suite-zip-action]');
        const clearZip = node.querySelector<HTMLButtonElement>('[data-suite-zip-clear]');
        let orderTrial: OrderTrial | undefined;
        let trialStep = 0;
        let followingTrial = false;
        const currentImage = () => pageStyleImages[page]?.[orientation];
        const canImportPackage = () => platform && row.channel === 'kiosk';
        const showLegacyArt = () => !canImportPackage() || (!!old?.pageStyleImages && !hasPackagePage());
        const canImportPage = () => canImportPackage() && supportsKioskSuitePage(page);
        const hasPackagePage = () => supportsKioskSuitePage(page) &&
            !!kioskPackage?.pages[`${page}.${orientation}` as keyof KioskSuitePackage['pages']];
        const canShowPackage = () => hasPackagePage() || (!!kioskPackage && followingTrial);
        const visibleImageInput = () => canImportPage() ? pageZipInput : showLegacyArt()
            ? (currentImage() ? styleActions : styleEmpty)?.querySelector<HTMLInputElement>('[data-page-style-upload]')
            : node.querySelector<HTMLInputElement>('[name="suite-zip"]');
        const layouts = () => ({ ...template().layouts, ...overrides });
        const buildSample = (useSuite: boolean) => {
            const selected = template();
            const name = field('name').value.trim() || selected.name;
            const sample = newScheme(row.channel, name, brandName);
            if (useSuite) {
                applyPageSuite(sample, { ...selected, name, layouts: layouts(), kioskHome: homeConfig(), kioskPackage }, true);
            } else if (row.channel === 'emenu') {
                applyPageSuite(sample, pageSuites('emenu')[0], true);
            }
            return sample;
        };
        const initializeFrame = (target: HTMLIFrameElement) => {
            target.parentElement!.dataset.orientation = orientation;
            if (target.hasAttribute('src')) return true;
            target.src = import.meta.env.BASE_URL + 'brand-decoration-preview/index.html';
            return false;
        };
        const showPackage = () => {
            if (!packageFrame || !canShowPackage() || node.dataset.step !== 'layout' || !initializeFrame(packageFrame)) return;
            if (!orderTrial || orderTrial.page !== page) {
                orderTrial = startOrderTrial(page);
                trialStep++;
            }
            const settings = resolvePageMotion(undefined, page);
            packageFrame.contentWindow?.postMessage({
                type: 'bd-render', scheme: buildSample(true), page, orientation,
                motion: { trial: true, step: trialStep, order: orderTrial, targets: [],
                    settings: { ...settings, durationMs: resolveMotionDurations(settings) } },
            }, location.origin);
        };
        const show = () => {
            // Start the native frames only when the active step has a visible viewport.
            if (node.dataset.step !== 'layout') return;
            zipControls.forEach(control => { control.hidden = !canImportPackage(); });
            if (clearZip) clearZip.hidden = !kioskPackage;
            const hasStyle = canShowPackage();
            if (styleImage && styleEmpty && styleActions) {
                const image = showLegacyArt() && !hasStyle ? currentImage() : undefined;
                if (image) styleImage.src = image;
                else styleImage.removeAttribute('src');
                styleImage.hidden = !image;
                styleEmpty.hidden = !!image || hasStyle;
                styleActions.hidden = !image;
                if (pageZipControl && pageZipHeader) {
                    const centered = !styleEmpty.hidden && canImportPage();
                    const container = centered ? styleEmpty : pageZipHeader;
                    if (pageZipControl.parentElement !== container) container.append(pageZipControl);
                    const label = hasPackagePage() ? '更换当前页面包' : '导入页面套件包';
                    pageZipControl.querySelector('span')!.textContent = label;
                    pageZipControl.classList.toggle('bd-link', !centered);
                    pageZipControl.classList.toggle('bd-button', centered);
                    pageZipControl.classList.toggle('bd-primary', centered);
                    pageZipControl.hidden = !canImportPage();
                    pageZipInput?.setAttribute('aria-label', label);
                }
                styleImage.parentElement!.dataset.orientation = orientation;
                styleEmpty.querySelectorAll<HTMLElement>('[data-suite-legacy-art]').forEach(item => { item.hidden = !showLegacyArt(); });
                if (zipHint) zipHint.hidden = showLegacyArt() || canImportPage();
            }
            if (packageFrame) packageFrame.hidden = !hasStyle;
            showPackage();
            if (!initializeFrame(frame)) return;
            frame.contentWindow?.postMessage({ type:'bd-render', scheme:buildSample(!systemFrame), page, orientation, wheelPageNavigation: true }, location.origin);
        };
        const drawPages = () => {
            const list = form.querySelector<HTMLElement>('[data-pages]')!;
            const top = list.scrollTop;
            const cardsFor = (entries: typeof catalog) => entries.map(([id,name]) =>
                pageCard(id, name + (Object.hasOwn(overrides,id) ? ' · 已自定义' : ''), page, 'data-suite-editor-page')).join('');
            const grouped = new Set<string>(PAGE_STAGES.flatMap(stage => [...stage.pages]));
            list.innerHTML = PAGE_STAGES.map(stage => {
                const entries = catalog.filter(([id]) => (stage.pages as readonly string[]).includes(id));
                return entries.length ? '<section><h3>' + stage.label + '</h3><div class="bd-page-cards">' + cardsFor(entries) + '</div></section>' : '';
            }).join('');
            const remaining = catalog.filter(([id]) => !grouped.has(id));
            if (remaining.length) list.insertAdjacentHTML('beforeend', '<section><h3>其他页面</h3><div class="bd-page-cards">' + cardsFor(remaining) + '</div></section>');
            list.scrollTop = top;
            const panel = form.querySelector('[data-current-layout]');
            const custom = Object.hasOwn(overrides,page);
            if (panel) panel.innerHTML = '<h3>' + esc(catalog.find(([id]) => id === page)![1]) + '布局</h3>' +
                '<label>页面布局<select data-layout-mode>' + opt('default', '跟随套件', custom ? 'custom' : 'default') +
                opt('custom','自定义布局',custom ? 'custom' : 'default') + '</select></label>' +
                (custom ? '<label>布局样式<select data-page-layout>' + Object.entries(themes)
                    .map(([id,name]) => opt(id,name,overrides[page])).join('') + '</select></label>' : '');
            show();
        };
        const layoutFields = (initial = false) => {
            const selected = initial ? old?.preset : field('preset').value;
            field('preset').innerHTML = templates().map(item => opt(item.preset!, LAYOUT_PRESETS[item.preset!].name, selected)).join('');
            if (initial && old) {
                for (const [id] of catalog) {
                    const saved = old.layouts[id];
                    if (saved && (old.layoutOverrides?.includes(id) ?? saved !== template().layouts[id])) overrides[id] = saved;
                }
            }
            drawPages();
        };
        form.addEventListener('click', event => {
            if ((event.target as HTMLElement).closest('[data-page-style-remove]') && !loading) {
                delete pageStyleImages[page]?.[orientation];
                if (!Object.keys(pageStyleImages[page] ?? {}).length) delete pageStyleImages[page];
                drawPages();
                visibleImageInput()?.focus();
                return;
            }
            const card = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-suite-editor-page]');
            if (!card) return;
            followingTrial = false;
            orderTrial = undefined;
            page = card.dataset.value!;
            drawPages();
            form.querySelector<HTMLButtonElement>('[data-suite-editor-page][aria-pressed=true]')?.focus({ preventScroll:true });
        });
        frame.onload = show;
        if (packageFrame) packageFrame.onload = showPackage;
        activePreview?.abort();
        const lifetime = activePreview = new AbortController();
        const pageList = form.querySelector<HTMLElement>('[data-pages]')!;
        let lastWheel = -Infinity;
        const stepPreviewPage = (direction: number) => {
            if ((direction !== 1 && direction !== -1) || performance.now() - lastWheel < 220) return;
            const cards = Array.from(pageList.querySelectorAll<HTMLButtonElement>('[data-suite-editor-page]'));
            const index = cards.findIndex(card => card.dataset.value === page);
            if (index < 0 || cards.length < 2) return;
            lastWheel = performance.now();
            followingTrial = false;
            orderTrial = undefined;
            page = cards[(index + direction + cards.length) % cards.length].dataset.value!;
            drawPages();
            revealPageCard(pageList.querySelector<HTMLButtonElement>('[aria-pressed=true]')!, pageList);
        };
        window.addEventListener('message', event => {
            if (event.origin !== location.origin || !node.open || node.dataset.step !== 'layout') return;
            if (packageFrame && event.source === packageFrame.contentWindow && kioskPackage && orderTrial &&
                event.data?.type === 'bd-motion-action' && event.data.page === orderTrial.page && event.data.step === trialStep) {
                const nextOrder = advanceOrderTrial(orderTrial, 'kiosk', event.data.action, event.data);
                if (!nextOrder) return;
                followingTrial = true;
                orderTrial = nextOrder;
                if (page !== nextOrder.page) {
                    page = nextOrder.page;
                    trialStep++;
                    drawPages();
                    revealPageCard(pageList.querySelector<HTMLButtonElement>('[aria-pressed=true]')!, pageList);
                } else showPackage();
                return;
            }
            if (event.source === frame.contentWindow && event.data?.type === 'bd-preview-wheel' && event.data.page === page)
                stepPreviewPage(event.data.direction);
        }, { signal: lifetime.signal });
        styleImage?.parentElement?.addEventListener('wheel', event => {
            if (kioskPackage || event.ctrlKey || Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;
            event.preventDefault();
            stepPreviewPage(Math.sign(event.deltaY));
        }, { passive: false });
        node.addEventListener('close', () => lifetime.abort(), { once: true });
        const next = node.querySelector<HTMLButtonElement>('[data-suite-next]');
        const setStep = (step: 'basics' | 'layout') => {
            node.dataset.step = step;
            const index = step === 'basics' ? 0 : 1;
            if (!old) title.textContent = stepTitles[index];
            if (progress) progress.style.width = (index + 1) / stepTitles.length * 100 + '%';
            const backLabel = step === 'layout' && !old ? '返回基本信息' : '返回套件列表';
            back.setAttribute('aria-label', backLabel);
            back.title = backLabel;
        };
        setStep(old ? 'layout' : 'basics');
        layoutFields(true);
        if (next) next.onclick = () => {
            const line = field('line');
            if (!field('name').reportValidity() || !line.reportValidity()) return;
            if (!field('name').value.trim()) { error(Error('请输入套件名称')); field('name').focus(); return; }
            if (loading || importing) { error(Error('文件正在读取')); return; }
            if (line.value !== 'kiosk' && line.value !== 'emenu') return;
            if (line.value !== row.channel) {
                row.channel = line.value;
                catalog = pages(row.channel);
                page = 'home';
                kioskHome = {};
                kioskPackage = undefined;
                orderTrial = undefined;
                pageStyleImages = {};

                for (const id of Object.keys(overrides)) delete overrides[id];
                field('preset').value = '';
            }
            form.querySelector('p')!.textContent = '';
            setStep('layout');
            layoutFields();
            if (platformFlow) visibleImageInput()?.focus();
            else field('preset').focus();
        };
        node.querySelector<HTMLButtonElement>('[data-suite-config-example]')!.onclick = () => {
            const template = templates().find(item => item.preset === field('preset').value)!;
            const example = { channel: row.channel, name: template.name, industry: template.industry, preset: template.preset, layouts: template.layouts };
            const url = URL.createObjectURL(new Blob([JSON.stringify(example, null, 2)], { type: 'application/json' }));
            const link = document.createElement('a');
            link.href = url;
            link.download = row.channel + '-suite.json';
            link.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
        };
        const zipInput = node.querySelector<HTMLInputElement>('[name="suite-zip"]');
        const importZip = async (input: HTMLInputElement, targetPage?: string) => {
            const file = input.files?.[0];
            if (!file || !canImportPackage() || importing || loading) return;
            importing = true;
            if (zipInput) zipInput.disabled = true;
            if (pageZipInput) pageZipInput.disabled = true;
            try {
                const imported = await readKioskSuitePackage(file);
                kioskPackage = targetPage ? mergeKioskSuitePage(kioskPackage, imported, targetPage) : imported;
                followingTrial = false;
                orderTrial = undefined;
                if (targetPage && page !== targetPage) {
                    drawPages();
                    return;
                }
                const initial = Object.values(imported.pages).find(entry => entry.page === page && entry.orientation === orientation)
                    ?? Object.values(imported.pages)[0];
                page = initial.page;
                orientation = initial.orientation;
                form.querySelector<HTMLInputElement>('[name="orientation"][value="' + orientation + '"]')!.checked = true;
                form.querySelector('p')!.textContent = '';
                drawPages();
                if (!targetPage) zipDialog?.close();
            } catch (failure) {
                error(failure);
            } finally {
                importing = false;
                if (zipInput) zipInput.disabled = false;
                if (pageZipInput) pageZipInput.disabled = false;
                input.value = '';
            }
        };
        if (zipInput) zipInput.onchange = () => void importZip(zipInput);
        if (pageZipInput) pageZipInput.onchange = () => {
            if (canImportPage()) void importZip(pageZipInput, page);
        };
        const exampleZip = node.querySelector<HTMLButtonElement>('[data-suite-zip-example]');
        if (exampleZip) exampleZip.onclick = async () => {
            try {
                const url = URL.createObjectURL(await exampleKioskSuitePackage());
                const link = document.createElement('a');
                link.href = url;
                link.download = 'kiosk-suite-v1.zip';
                link.click();
                setTimeout(() => URL.revokeObjectURL(url), 1000);
            } catch (failure) { error(failure); }
        };
        if (clearZip) clearZip.onclick = () => {
            if (importing) return;
            kioskPackage = undefined;
            followingTrial = false;
            orderTrial = undefined;
            drawPages();
            zipDialog?.close();
        };
        form.onchange = async event => {
            const input = event.target as HTMLInputElement;
            if (input.name === 'industry' || input.name === 'preset') layoutFields();
            if (input.matches('[data-layout-mode]')) {
                if (input.value === 'custom') overrides[page] = template().layouts[page];
                else delete overrides[page];
                drawPages();
                form.querySelector<HTMLSelectElement>('[data-layout-mode]')?.focus();
            }
            if (input.matches('[data-page-layout]')) { overrides[page] = input.value as keyof typeof themes; show(); }
            if (input.name === 'orientation') {
                orientation = input.value === 'landscape' ? 'landscape' : 'portrait';
                drawPages();
            }
            if (input.name === 'name') show();
            const config = input.name === 'suite-file' && input.files?.[0];
            if (config) {
                if (loading || importing) { input.value = ''; return; }
                importing = true;
                try {
                    if (config.size > 64 * 1024) throw Error('套件配置不能超过 64 KB');
                    const value = JSON.parse(await config.text());
                    if (!value || value.channel !== row.channel || typeof value.name !== 'string' ||
                        !value.name.trim() || value.name.trim().length > 40 ||
                        typeof value.preset !== 'string' || !industries.includes(value.industry ?? '') ||
                        !value.layouts || !pages(row.channel).every(([id]) => Object.hasOwn(themes, value.layouts[id])))
                        throw Error('请上传与当前渠道一致、包含名称和完整页面布局的套件配置');
                    const industry = (value.industry || '') as CatalogPageSuite['industry'];
                    if (!pageSuites(row.channel, industry || undefined).some(item => item.preset === value.preset))
                        throw Error('当前业态不支持该套件布局');
                    field('name').value = value.name.trim();
                    field('industry').value = industry ?? '';
                    layoutFields();
                    field('preset').value = value.preset;
                    layoutFields();
                    for (const [id] of catalog) {
                        delete overrides[id];
                        if (value.layouts[id] !== template().layouts[id]) overrides[id] = value.layouts[id];
                    }

                    drawPages();
                    configDialog?.close();
                    form.querySelector('p')!.textContent = '';
                } catch (failure) {
                    error(failure instanceof SyntaxError ? Error('无法读取 JSON 套件配置') : failure);
                } finally { importing = false; input.value = ''; }
                return;
            }
            const pageUpload = input.matches('[data-page-style-upload]');
            const uploadPage = page;
            const uploadOrientation = orientation;
            const image = (pageUpload || input.name === 'cover') && input.files?.[0];
            if (!image || loading) return;
            if (!suiteImageTypes.includes(image.type) || image.size > 300 * 1024) {
                error(Error('请选择不超过 300 KB 的 PNG、JPEG 或 WebP 图片'));
                input.value = '';
                return;
            }
            loading = true;
            try {
                const uri = await readSuiteImage(image);
                if (pageUpload) {
                    (pageStyleImages[uploadPage] ??= {})[uploadOrientation] = uri;
                    drawPages();
                    if (page === uploadPage && orientation === uploadOrientation)
                        visibleImageInput()?.focus();
                } else {
                    cover = uri;
                    const preview = form.querySelector<HTMLImageElement>('[data-suite-cover-preview]');
                    if (preview) {
                        preview.src = uri;
                        preview.hidden = false;
                        form.querySelector('[data-suite-cover-action]')!.textContent = '更换封面';
                    }
                }
                form.querySelector('p')!.textContent = '';
            } catch { error(Error(pageUpload ? '无法读取页面样式图' : '无法读取封面图片')); }
            finally { loading = false; input.value = ''; }
        };
        const draft = (): CatalogPageSuite => {
            if (loading || importing) throw Error('文件正在读取');
            if (!field('name').value.trim()) throw Error('请输入套件名称');
            const template = templates().find(item => item.preset === field('preset').value)!;
            return { ...template, id: row.id, name: field('name').value.trim(), cover, priceUsdCents: platform ? old?.priceUsdCents : undefined, pricing: platform ? old?.pricing : undefined,
                version: (row.active?.version ?? 0) + 1,
                layouts: layouts(), layoutOverrides: Object.keys(overrides), kioskHome: homeConfig(), kioskPackage,
                pageStyleImages: Object.keys(pageStyleImages).length ? pageStyleImages : undefined };
        };
        form.onsubmit = event => { event.preventDefault(); if (node.dataset.step === "basics") { next?.click(); return; } try { save({ ...row, draft:draft() }, old ? '保存草稿' : '新增草稿', old ? row : undefined); channel = row.channel; node.close(); draw(); } catch (failure) { error(failure); } };
        node.querySelector<HTMLInputElement>('[name="suite-file"]')!.onchange = form.onchange;
        const original = JSON.stringify(draftState());
        function draftState() { return [field('name').value,field('industry').value,field('preset').value, form.elements.namedItem('line') && field('line').value, cover, overrides, kioskHome, pageStyleImages, kioskPackage]; }
        const leave = () => !loading && !importing && (original === JSON.stringify(draftState()) || confirm('放弃未保存的套件修改？'));
        back.onclick = () => {
            if (!old && node.dataset.step === 'layout') {
                if (importing) return;
                setStep('basics');
                field('name').focus();
                return;
            }
            if (leave()) node.close();
        };
        node.addEventListener('cancel', event => { if (!leave()) event.preventDefault(); });
    }
    const priceSummary = (value: CatalogPageSuite) => suitePrices(value).filter(item => item.enabled).map(suitePriceLabel).join('、');
    function pricing(row: SuiteRow) {
        const suiteValue = suite(row);
        const prices = suitePrices(suiteValue);
        const paymentInput = (value?: SuitePrice) => '<label>价格（USD）<input type="number" data-cents min="0.01" max="99999" step="0.01" value="' +
            (value?.cents ? (value.cents / 100).toFixed(2) : '') + '"></label>';
        const setting = (type: 'free' | 'buyout', label: string) => {
            const current = prices.find(item => item.type === type);
            return '<fieldset class="bd-suite-price-row" data-price-type="' + type + '"><legend>' + label + '</legend>' +
                '<label class="bd-radio"><input type="checkbox" data-enabled ' + (current?.enabled ? 'checked' : '') + '>启用</label>' +
                (type === 'buyout' ? paymentInput(current) : '') + '</fieldset>';
        };
        const termRow = (current?: SuitePrice) => '<div class="bd-suite-term-row" data-term-row>' +
            '<label class="bd-radio"><input type="checkbox" data-enabled ' + (current?.enabled ?? true ? 'checked' : '') + '>启用</label>' +
            '<label>期限<input type="number" data-term-count min="1" step="1" value="' + (current?.months ?? current?.days ?? 30) + '"></label>' +
            '<label>单位<select data-term-unit>' + opt('days','天',current?.months !== undefined ? 'months' : 'days') +
            opt('months','自然月',current?.months !== undefined ? 'months' : 'days') + '</select></label>' +
            paymentInput(current) + '<button type="button" class="bd-link" data-remove-term>移除</button></div>';
        const node = dialog('定价 · ' + suiteValue.name, '<form><p role="alert"></p>' + setting('free','免费') + setting('buyout','买断') +
            '<fieldset class="bd-suite-price-row bd-suite-term-pricing"><legend>限期使用</legend><div data-terms>' +
            prices.filter(item => item.type === 'term').map(termRow).join('') +
            '</div><button type="button" data-add-term>添加期限</button></fieldset><button class="bd-primary">保存定价</button></form>');
        const form = node.querySelector('form')!;
        const termList = form.querySelector<HTMLElement>('[data-terms]')!;
        const priceRows = () => [...form.querySelectorAll<HTMLElement>('[data-price-type], [data-term-row]')];
        const sync = () => priceRows().forEach(panel => {
            const enabled = panel.querySelector<HTMLInputElement>('[data-enabled]')!.checked;
            panel.querySelectorAll<HTMLInputElement>('input[type=number]').forEach(input => { input.disabled = !enabled; input.required = enabled; });
            const units = panel.querySelector<HTMLSelectElement>('[data-term-unit]');
            const count = panel.querySelector<HTMLInputElement>('[data-term-count]');
            if (units && count) {
                units.disabled = !enabled;
                count.max = units.value === 'months' ? '120' : '3650';
            }
        });
        form.onchange = sync;
        form.onclick = event => {
            const target = event.target as HTMLElement;
            if (target.closest('[data-add-term]')) {
                termList.insertAdjacentHTML('beforeend', termRow());
                termList.lastElementChild?.querySelector<HTMLInputElement>('[data-term-count]')?.focus();
                sync();
            }
            target.closest('[data-remove-term]')?.closest('[data-term-row]')?.remove();
        };
        sync();
        form.onsubmit = event => {
            event.preventDefault();
            try {
                const configured: SuitePrice[] = priceRows().map(panel => {
                    const type = panel.dataset.priceType === 'free' ? 'free' : panel.dataset.priceType === 'buyout' ? 'buyout' : 'term';
                    const price = {
                        type, enabled: panel.querySelector<HTMLInputElement>('[data-enabled]')!.checked,
                        cents: Math.round(Number(panel.querySelector<HTMLInputElement>('[data-cents]')?.value ?? 0) * 100),
                    } satisfies SuitePrice;
                    if (type !== 'term') return price;
                    const count = Number(panel.querySelector<HTMLInputElement>('[data-term-count]')!.value);
                    return panel.querySelector<HTMLSelectElement>('[data-term-unit]')!.value === 'months'
                        ? { ...price, months: count } : { ...price, days: count };
                });
                validateSuitePrices(configured);
                const enabled = configured.filter(item => item.enabled);
                const cents = Math.min(...enabled.map(item => item.cents));
                const updated = { ...suiteValue, pricing: configured, priceUsdCents: cents };
                if (JSON.stringify(prices) !== JSON.stringify(configured)) save({ ...row,
                    active: row.active && { ...row.active, pricing:configured, priceUsdCents:cents },
                    draft: row.draft && { ...row.draft, pricing:configured, priceUsdCents:cents },
                    history: [...(row.history ?? []), { from:suiteValue.priceUsdCents ?? 0, to:cents,
                        before:priceSummary(suiteValue), after:priceSummary(updated), at:new Date().toISOString(), actor:getAuthenticatedEmail() ?? '' }],
                }, '定价', row);
                node.close();
                draw();
            } catch (failure) { node.querySelector('p')!.textContent = (failure as Error).message; }
        };
    }
    function operationHistory(): void {
        let records: SuiteOperationRecord[];
        try { records = readSuiteOperations(); }
        catch {
            if (historyPage) root.innerHTML = '<p role="alert">无法读取套件操作记录</p>';
            else dialog('操作记录', '<p role="alert">无法读取套件操作记录</p>');
            return;
        }
        const intro = '<div class="bd-suite-operation-filters bd-scope">' +
            '<input type="search" data-record-query aria-label="搜索套件或操作人" placeholder="搜索套件或操作人">' +
            '<select data-record-type aria-label="操作类型">' + opt('', '全部操作') +
            SUITE_OPERATIONS.map(operation => opt(operation, operation)).join('') + '</select></div>';
        const content = intro + '<div class="bd-table-wrap" data-record-list></div>';
        const node = historyPage ? root : dialog('操作记录', content);
        if (historyPage) node.innerHTML = '<div class="bd-heading"><h1>操作记录</h1></div>' + content;
        else node.classList.add('bd-suite-operation-dialog');
        const list = node.querySelector<HTMLElement>('[data-record-list]')!;
        const search = node.querySelector<HTMLInputElement>('[data-record-query]')!;
        const type = node.querySelector<HTMLSelectElement>('[data-record-type]')!;
        const date = (record: SuiteOperationRecord) => new Date(record.at).toLocaleString();
        const name = (record: SuiteOperationRecord) => (record.after ?? record.before)?.name ?? record.suiteId;
        const changes: [keyof SuiteLogSnapshot, string][] = [['name','套件名称'],['status','状态'],['version','版本'],['price','价格'],['industry','业态']];
        const detail = (record: SuiteOperationRecord) => {
            const rows = changes.filter(([key]) => record.before?.[key] !== record.after?.[key]);
            dialog('操作详情', '<p class="bd-help">' + esc(record.actor || '—') + ' · ' + esc(date(record)) + '</p>' +
                '<p>' + esc(record.operation + ' · ' + name(record)) + '</p>' +
                (rows.length ? '<div class="bd-table-wrap"><table><thead><tr><th>字段</th><th>变更前</th><th>变更后</th></tr></thead><tbody>' +
                    rows.map(([key, label]) => '<tr><td>' + label + '</td><td>' + esc(record.before?.[key] ?? '—') + '</td><td>' + esc(record.after?.[key] ?? '—') + '</td></tr>').join('') +
                    '</tbody></table></div>' : '<p class="bd-help">套件草稿已保存。</p>'));
        };
        const render = () => {
            const query = search.value.trim().toLowerCase();
            const filtered = records.filter(record => (!type.value || record.operation === type.value) &&
                (!query || (name(record) + ' ' + record.actor).toLowerCase().includes(query)));
            list.innerHTML = filtered.length ? '<table><thead><tr><th>时间</th><th>操作人</th><th>套件名称</th><th>渠道</th><th>操作</th><th>变更摘要</th><th>详情</th></tr></thead><tbody>' +
                filtered.map((record, index) => {
                    const summary = changes.filter(([key]) => record.before?.[key] !== record.after?.[key]).map(([, label]) => label).join('、');
                    return '<tr><td>' + esc(date(record)) + '</td><td>' + esc(record.actor || '—') + '</td><td>' + esc(name(record)) +
                        '</td><td>' + (record.channel === 'kiosk' ? 'Kiosk' : 'eMenu') + '</td><td>' + esc(record.operation) +
                        '</td><td>' + esc(summary || '保存草稿') + '</td><td><button type="button" class="bd-link" data-record-detail="' + index + '">查看详情</button></td></tr>';
                }).join('') + '</tbody></table>' : '<div class="bd-empty">暂无操作记录</div>';
            list.querySelectorAll<HTMLButtonElement>('[data-record-detail]').forEach(control => {
                control.onclick = () => detail(filtered[Number(control.dataset.recordDetail)]);
            });
        };
        search.oninput = type.onchange = render;
        render();
    }

    const button = (key: string, label: string) => '<button type="button" class="bd-link" data-suite-action="' + key + '">' + label + '</button>';
    function draw() {
        let saved: SuiteRow[];
        try { saved = (platform ? initializePlatformSuiteScenarios(platformSuiteScenarios) : readSuites(brand)).filter(row => row.channel === channel); }
        catch { root.innerHTML = '<p role="alert">无法读取套件目录</p>'; return; }
        const list = platform ? [...saved, ...industries.flatMap(id => pageSuites(channel,(id || undefined) as CatalogPageSuite['industry']))
            .filter(value => !saved.some(row => row.id === value.id)).map(active => ({ id:active.id, channel, active } as SuiteRow))] : saved;
        const rows = list.filter(row => (!filter || status(row) === filter) && (industry === '*' || (suite(row).industry ?? '') === industry)
            && suite(row).name.toLowerCase().includes(query.toLowerCase()));
        const system = platform && '系统布局'.includes(query) && (!filter || filter === '已上架') && (industry === '*' || !industry);
        root.innerHTML = '<div class="bd-heading"><h1>' + (platform ? '平台套件' : '我的套件') + '</h1>' + '<div class="bd-actions">' + (platform ? '<button type="button" data-suite-operations>操作记录</button>' : '') +
            (canWrite() ? '<button type="button" class="bd-primary" data-suite-action="new">新增套件</button>' : '') + '</div></div>' +
            '<p role="alert">' + esc(message) + '</p><form class="bd-toolbar bd-suite-filters"><label>套件名称<input type="search" name="query" value="' + esc(query) +
            '"></label><label>渠道<select name="channel">' + opt('kiosk','Kiosk',channel) + opt('emenu','eMenu',channel) +
            '</select></label><label>业态<select name="industry">' + opt('*','全部',industry) + industries.map(id => opt(id,industryName(id),industry)).join('') +
            '</select></label><label>状态<select name="status">' + opt('','全部',filter) + ['草稿','已上架','已下架'].map(s => opt(s,s,filter)).join('') +
            '</select></label><button>筛选</button></form><div class="bd-table-wrap"><table><thead><tr><th>套件名称</th><th>业态</th><th>渠道</th>' + (platform ? '<th>价格</th>' : '') + '<th>状态</th>' + (platform ? '' : '<th>版本</th>') + '<th>更新时间</th><th>操作</th></tr></thead><tbody>' +
            (system ? '<tr><td>系统布局</td><td>通用</td><td>' + (channel === 'kiosk' ? 'Kiosk' : 'eMenu') + '</td><td>免费</td><td>已上架</td><td>—</td><td>' + button('system','预览') + '</td></tr>' : '') +
            rows.map((row,index) => {
                const value = suite(row);
                const cover = value.cover && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(value.cover) ? '<img class="bd-suite-cover" alt="" src="' + value.cover + '">' : '';
                return '<tr data-row="' + index + '"><td>' + cover + esc(value.name) + '</td><td>' + esc(industryName(value.industry ?? '')) +
                    '</td><td>' + (channel === 'kiosk' ? 'Kiosk' : 'eMenu') + '</td>' + (platform ? '<td>' + esc(!row.active && value.priceUsdCents == null && !value.pricing?.length ? '未定价' : priceSummary(value)) + '</td>' : '') + '<td>' + status(row) +
                    (row.active && row.draft ? ' · 有新草稿' : '') + '</td>' + (platform ? '' : '<td>' + value.version + '</td>') + '<td>' + (row.updated ? esc(new Date(row.updated).toLocaleString()) : '—') + '</td><td>' +
                    button('preview','预览') + (canPrice() ? button('price','定价') : '') + (canWrite() ? button('edit','编辑') +
                    (row.draft || row.offline ? button('publish', row.active && !row.offline ? '发布新版本' : '上架') : '') +
                    (row.active && !row.offline ? button('offline','下架') : '') + (!row.active || !platform && row.offline ? button('delete','删除') : '') : '') +
                    (platform && row.history?.length ? button('history','价格记录') : '') + '</td></tr>';
            }).join('') + (!system && !rows.length ? '<tr><td class="bd-empty" colspan="7">暂无匹配套件</td></tr>' : '') + '</tbody></table></div>';
        root.querySelector('form')!.onsubmit = event => {
            event.preventDefault();
            const fields = new FormData(event.currentTarget as HTMLFormElement);
            channel = fields.get('channel') === 'emenu' ? 'emenu' : 'kiosk';
            query = String(fields.get('query')).trim(); industry = String(fields.get('industry')); filter = String(fields.get('status')); draw();
        };
        root.querySelector<HTMLButtonElement>('[data-suite-operations]')?.addEventListener('click', operationHistory);
        root.querySelectorAll<HTMLButtonElement>('[data-suite-action]').forEach(control => control.onclick = async () => {
            const action = control.dataset.suiteAction;
            if (action === 'price' ? !canPrice() : !['preview','system','history'].includes(action ?? '') && !canWrite()) return;
            const row = rows[Number(control.closest('tr')?.dataset.row)];
            try {
                switch (control.dataset.suiteAction) {
                    case 'new': editor({ id:(platform ? '' : 'merchant-') + crypto.randomUUID(), channel }); break;
                    case 'system': preview(); break;
                    case 'preview': preview(suite(row)); break;
                    case 'edit': editor(row); break;
                    case 'price': pricing(row); break;
                    case 'history': dialog('价格记录','<ul>' + row.history!.map(entry => '<li>' + esc(entry.before ?? price(entry.from)) + ' → ' + esc(entry.after ?? price(entry.to)) + ' · ' +
                        esc(entry.actor) + ' · ' + esc(new Date(entry.at).toLocaleString()) + '</li>').join('') + '</ul>'); break;
                    case 'publish': {
                        const next = (row.draft ?? row.active)!;
                        if (!pages(channel).every(([id]) => Object.hasOwn(themes,next.layouts[id]))) throw Error('请完整配置页面布局');
                        const label = row.offline ? '重新上架' : row.active ? '发布新版本' : '上架';
                        if (await openConfirmDialog({ title: label, message: '将「' + next.name + '」v' + next.version + '上架，符合条件的商户可选用该版本。', confirmLabel: label })) {
                            save({ ...row, active:next, draft:undefined, offline:false }, label, row);
                            draw();
                        }
                        break;
                    }
                    case 'offline': {
                        const impact = platform ? '下架后停止新增购买和领取，已购权益保留。' : '下架后新方案无法选择此套件，已发布方案继续使用。';
                        if (await openConfirmDialog({ title: '下架套件', message: '「' + suite(row).name + '」' + impact, confirmLabel: '下架', danger: true })) {
                            save({ ...row, offline:true }, '下架', row);
                            draw();
                        }
                        break;
                    }
                    case 'delete': {
                        if (row.active && (platform || !row.offline)) break;
                        const references = platform ? 0 : merchantSuiteReferences(row);
                        if (references) throw Error('此套件被 ' + references + ' 个方案引用，请先替换方案中的套件。');
                        if (await openConfirmDialog({ title: '删除套件', message: '删除「' + suite(row).name + '」后无法恢复。', confirmLabel: '删除', danger: true })) {
                            save(row, '删除', row);
                            draw();
                        }
                        break;
                    }
                }
            } catch (failure) { message = (failure as Error).message; draw(); }
        });
    }
    if (historyPage) operationHistory();
    else draw();
    return () => activePreview?.abort();
}
