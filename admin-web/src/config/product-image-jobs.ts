import {
  defaultFit, effectiveImageOutput, type ImageOutputSpec, type ImageAsset, type ImageState, type ImageTask,
} from './product-images-domain';
import { readImageState, renderImageVariant, updateImageState } from './product-images-storage';

export const imageJobsEvent = 'product-image-jobs-change';

type ImageJobProgress = { id: string; completed: number; total: number };
export type ImageJobsChange = { brandId: string; state?: ImageState; progress?: ImageJobProgress; error?: string };

const active = new Set<string>();
const requested = new Map<string, () => void>();
const progressByBrand = new Map<string, ImageJobProgress>();
export const currentImageJob = (brandId: string) => progressByBrand.get(brandId);
export const imageOutputRuleKey = (rule: ImageOutputSpec) =>
  JSON.stringify([rule.width, rule.height, rule.maxBytes, rule.mode ?? defaultFit.mode, rule.background]);

export function keepImageTaskHistory(tasks: ImageTask[]): ImageTask[] {
  let completed = 0;
  return tasks.filter(task => task.pending || completed++ < 30);
}

function announce(change: ImageJobsChange) {
  window.dispatchEvent(new CustomEvent(imageJobsEvent, { detail: change }));
}

export function startImageJobs(brandId: string, assertWrite: (storeId: string) => void, canWrite?: (storeId: string) => boolean) {
  if (active.has(brandId)) {
    requested.set(brandId, () => startImageJobs(brandId, assertWrite, canWrite));
    return;
  }
  active.add(brandId);
  const drain = async () => {
    while (true) {
      const state = await readImageState(brandId);
      const task = state.tasks.filter(item => item.pending && (!canWrite || item.pending.items.every(row => canWrite(row.target.storeId)))).at(-1);
      if (!task?.pending) return;
      const plan = task.pending;
      const report = (completed: number) => {
        const progress = { id: task.id, completed, total: plan.items.length };
        progressByBrand.set(brandId, progress);
        announce({ brandId, progress });
      };
      report(0);
      const prepared = new Map<number, { asset: ImageAsset; variant: string }>();
      const failures = new Map<number, string>();
      const assets = new Map<string, ImageAsset>();
      for (const [index, item] of plan.items.entries()) {
        try {
          const original = plan.originals[item.sourceId];
          const asset = assets.get(item.sourceId) ?? { original, variants: {} };
          assets.set(item.sourceId, asset);
          const variant = JSON.stringify([item.target.channel, item.output, item.fit]);
          asset.variants[variant] ??= await renderImageVariant(original, item.output, item.fit);
          prepared.set(item.resultIndex, { asset, variant });
        } catch (error) {
          failures.set(item.resultIndex, error instanceof Error ? error.message : '无法生成渠道图片');
        }
        report(index + 1);
      }

      const next = await updateImageState(brandId, draft => {
        const current = draft.tasks.find(item => item.id === task.id);
        if (!current?.pending) return;
        for (const { resultIndex, sourceId, target, output, version } of plan.items) {
          const result = current.results[resultIndex];
          const ready = prepared.get(resultIndex);
          try {
            if (!ready) throw Error(failures.get(resultIndex) ?? '无法生成渠道图片');
            assertWrite(target.storeId);
            const rule = effectiveImageOutput(target.channel, draft.outputSpecs?.[target.channel]);
            if (imageOutputRuleKey(rule) !== imageOutputRuleKey(output)) throw Error('渠道规则已变更，请重新核对');
            if (draft.assignments[target.id]?.version !== version) throw Error('图片已在其他任务中变更，请重新核对');
            draft.assets[sourceId] = ready.asset;
            draft.assignments[target.id] = { assetId: sourceId, variant: ready.variant, version: crypto.randomUUID() };
            result.status = 'saved';
            result.reason = `图片已保存 · ${(ready.asset.variants[ready.variant].size / 1000).toFixed(1)} KB`;
          } catch (error) {
            result.status = 'failed';
            result.reason = error instanceof Error ? error.message : '图片更新失败';
          }
        }
        delete current.pending;
        draft.tasks = keepImageTaskHistory(draft.tasks);
      });
      progressByBrand.delete(brandId);
      announce({ brandId, state: next });
    }
  };

  const run = navigator.locks ? navigator.locks.request(`product-image-jobs:${brandId}`, drain) : drain();
  void run.catch(error => {
    progressByBrand.delete(brandId);
    announce({ brandId, error: error instanceof Error ? error.message : '图片任务处理失败' });
  }).finally(() => {
    active.delete(brandId);
    const retry = requested.get(brandId);
    requested.delete(brandId);
    retry?.();
  });
}
