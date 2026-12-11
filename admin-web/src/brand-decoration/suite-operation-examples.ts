import type { SuiteLogSnapshot, SuiteOperation, SuiteOperationRecord } from './suite-registry';

const draft: SuiteLogSnapshot = { name: '清晨简约', status: '草稿', version: '待发布 v1', price: '未定价', industry: '通用' };
const warm: SuiteLogSnapshot = { name: '暖色食集', status: '已上架', version: 'v1', price: '免费', industry: '通用' };
const warmDraft = { ...warm, version: 'v1 · 草稿 v2' };
const warmPublished = { ...warm, version: 'v2' };
const street: SuiteLogSnapshot = { name: '街角食堂', status: '已上架', version: 'v1', price: '免费', industry: '通用' };
const streetOffline = { ...street, status: '已下架' };
const archived: SuiteLogSnapshot = { ...draft, name: '午间轻食', price: '免费' };

export function platformSuiteOperationExamples(): SuiteOperationRecord[] {
    const records: SuiteOperationRecord[] = [];
    const add = (
        id: string, clock: string, actor: string, channel: SuiteOperationRecord['channel'],
        suiteId: string, operation: SuiteOperation, before?: SuiteLogSnapshot, after?: SuiteLogSnapshot,
    ) => {
        records.push({ id: 'suite-log-example-' + id, at: '2026-12-10T' + clock + ':00+08:00',
            actor, channel, suiteId, operation, before, after });
    };

    add('first-draft', '09:15', '林悦', 'kiosk', 'list-draft-kiosk', '新增草稿', undefined, draft);
    add('first-publish', '09:42', '周宁', 'kiosk', 'list-revision-kiosk', '上架',
        { ...warm, status: '草稿', version: '待发布 v1' }, warm);
    add('save-revision', '10:10', '林悦', 'kiosk', 'list-revision-kiosk', '保存草稿', warm, warmDraft);
    add('publish-revision', '10:37', '周宁', 'kiosk', 'list-revision-kiosk', '发布新版本', warmDraft, warmPublished);
    add('next-draft', '11:06', '林悦', 'kiosk', 'list-revision-kiosk', '保存草稿',
        warmPublished, { ...warmPublished, version: 'v2 · 草稿 v3' });
    add('relist', '11:24', '周宁', 'emenu', 'list-offline-emenu', '重新上架', streetOffline, street);
    add('pricing', '13:18', '陈晓', 'emenu', 'list-offline-emenu', '定价', street,
        { ...street, price: 'US$29.00 / 买断' });
    add('restore-pricing', '13:43', '陈晓', 'emenu', 'list-offline-emenu', '定价',
        { ...street, price: 'US$29.00 / 买断' }, street);
    add('offline', '14:20', '周宁', 'emenu', 'list-offline-emenu', '下架', street, streetOffline);
    add('delete', '15:05', '林悦', 'emenu', 'list-archived-emenu', '删除', archived);

    return records.reverse();
}
