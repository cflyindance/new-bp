import type { MenuDishType } from '../demo-scenario/demo-scenario-types';

const firstPartyChannels = [
  { id: 'kiosk', name: 'Kiosk', width: 5, height: 3 },
  { id: 'online', name: 'Online Order', width: 1, height: 1 },
  { id: 'emenu', name: 'eMenu', width: 5, height: 4 },
  { id: 'pos', name: 'POS' },
  { id: 'sdi', name: 'SDI' },
] as const;
const thirdPartyChannels = [
  { id: 'doordash', name: 'Doordash' },
  { id: 'ubereats', name: 'UberEats' },
  { id: 'fantuan', name: '饭团' },
  { id: 'panda', name: '熊猫' },
] as const;
export const imageChannelGroups = [
  { name: '产线', channels: firstPartyChannels },
  { name: '第三方渠道', channels: thirdPartyChannels },
] as const;
export const imageChannels = [...firstPartyChannels, ...thirdPartyChannels] as const;
export type ImageChannel = typeof imageChannels[number]['id'];
export interface ImageOutputSpec { width: number; height: number; maxBytes: number; mode?: ImageFit['mode']; background?: ImageFit['background'] }
export function defaultImageOutput(channelId: ImageChannel): ImageOutputSpec {
  const channel = imageChannels.find(item => item.id === channelId)!;
  return {
    width: 'width' in channel ? channel.width : 0,
    height: 'height' in channel ? channel.height : 0,
    maxBytes: 1_000_000,
  };
}
export function effectiveImageOutput(channel: ImageChannel, saved?: ImageOutputSpec): ImageOutputSpec {
  const spec = defaultImageOutput(channel);
  if (spec.width && saved?.mode === 'contain') {
    spec.mode = 'contain';
    if (saved.background) spec.background = saved.background;
  }
  return spec;
}
export interface ImageFit { mode: 'cover' | 'contain'; x: number; y: number; zoom?: number; orientation?: ImageOrientation; background?: { mode: 'solid'; color: string } | { mode: 'blur'; strength: number } }
export interface ImageOrientation { turns: number; mirrored: boolean }
export const defaultImageOrientation: ImageOrientation = { turns: 0, mirrored: false };

export function orientedImageSize(width: number, height: number, orientation: ImageOrientation) {
  return orientation.turns % 2 ? { width: height, height: width } : { width, height };
}

export const DEFAULT_IMAGE_BLUR_STRENGTH = 50;
export const imageBlurPercentOfWidth = (strength: number) => strength * 0.06;
export const defaultFit: ImageFit = { mode: 'cover', x: 50, y: 50 };
export interface ImageScope { storeId: string; store: string; channel: ImageChannel }
export interface ImageTarget extends ImageScope { id: string; productId: string; name: string; dishType: MenuDishType; category: string }
export interface ImageAssignment { assetId: string; variant: string; version: string }
export interface ImageAsset { original: Blob; variants: Record<string, Blob> }
export interface ImageSource { id: string; filename: string; original?: File; error?: string }
export interface ImageResult {
  filename: string; name: string; storeId?: string; store?: string; channel?: ImageChannel;
  targetId?: string; status: 'ready' | 'saved' | 'deleted' | 'skipped' | 'failed'; reason: string;
}
export interface ImageUpdatePlan {
  originals: Record<string, Blob>;
  items: {
    resultIndex: number; sourceId: string; target: ImageTarget;
    output: ImageOutputSpec; fit: ImageFit; version?: string;
  }[];
}
export interface ImageTask {
  id: string; time: string; operation: 'update' | 'delete';
  results: ImageResult[];
  batch?: boolean;
  pending?: ImageUpdatePlan;
}
export interface ImageState {
  sampleImagesSeeded?: boolean;
  outputSpecs?: Partial<Record<ImageChannel, ImageOutputSpec>>;
  assignments: Record<string, ImageAssignment>;
  assets: Record<string, ImageAsset>;
  tasks: ImageTask[];
}

export function productImageName(filename: string): string {
  return filename.replace(/\.[^.]+$/, '');
}

export function planImages(
  sources: ImageSource[],
  scopes: ImageScope[],
  targets: ImageTarget[],
  assignments: ImageState['assignments'],
  replace: boolean,
  selectedTarget?: string,
  resolutions: Record<string, string> = {},
) {
  const rows: { source: ImageSource; result: ImageResult; target?: ImageTarget; candidates?: ImageTarget[] }[] = [];
  const nameCounts = new Map<string, number>();
  const index = new Map<string, ImageTarget[]>();
  for (const target of targets) {
    const key = JSON.stringify([target.storeId, target.channel, target.name]);
    const matches = index.get(key) ?? [];
    matches.push(target);
    index.set(key, matches);
  }
  for (const source of sources) {
    const name = productImageName(source.filename);
    nameCounts.set(name, (nameCounts.get(name) ?? 0) + 1);
  }
  for (const source of sources) {
    const name = productImageName(source.filename);
    const base = { filename: source.filename, name };
    const error = source.error ?? (!source.original ? '请重新选择图片' : undefined)
      ?? (nameCounts.get(name)! > 1 ? '存在同名图片，请保留一张' : undefined);
    if (error) {
      for (const scope of scopes) rows.push({ source, result: { ...base, ...scope, status: 'failed', reason: error } });
      continue;
    }
    for (const scope of scopes) {
      const matchKey = JSON.stringify([scope.storeId, scope.channel, name]);
      const candidates = selectedTarget
        ? targets.filter(target => target.id === selectedTarget && target.storeId === scope.storeId && target.channel === scope.channel)
        : index.get(matchKey) ?? [];
      const target = candidates.length === 1 ? candidates[0] : candidates.find(item => item.id === resolutions[matchKey]);
      if (!target) {
        rows.push({ source, candidates, result: { ...base, ...scope, status: 'failed',
          reason: candidates.length ? '同名商品冲突，请指定商品' : '未找到商品' } });
        continue;
      }
      const hasImage = Boolean(assignments[target.id]);
      rows.push({ source, target, result: { ...base, ...scope, name: target.name, targetId: target.id,
        status: hasImage && !replace ? 'skipped' : 'ready',
        reason: hasImage ? replace ? '替换现有图片' : '保留现有图片' : '新增图片' } });
    }
  }
  return rows;
}

export function imageCsv(rows: string[][]): Blob {
  const cell = (value: string) => {
    const safe = /^[\s\u0000-\u001f]*[=+\-@]|^[\t\r\n]/.test(value) ? "'" + value : value;
    return '"' + safe.replaceAll('"', '""') + '"';
  };
  return new Blob(['\ufeff', rows.map(row => row.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' });
}
