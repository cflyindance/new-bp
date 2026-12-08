import { defaultFit, defaultImageOutput, type ImageAsset, type ImageState, type ImageTarget } from './product-images-domain';
import { renderImageVariant, updateImageState } from './product-images-storage';

const sampleChannels = ['kiosk', 'online', 'emenu'] as const;
const sampleFormats = ['image/jpeg', 'image/png', 'image/webp'];
const sampleTiles = [[3, 1], [2, 2], [3, 3]];

export async function seedProductImageSamples(brandId: string, targets: ImageTarget[], state: ImageState): Promise<ImageState> {
  if (state.sampleImagesSeeded || !targets.length) return state;
  const storeIds = [...new Set(targets.map(target => target.storeId))].slice(0, 2);
  const examples = storeIds.flatMap(storeId => sampleChannels.flatMap((channel, index) => {
    const matches = targets.filter(target => target.storeId === storeId && target.channel === channel);
    const preferred = ['combo-main', 'combo-child', 'regular'][index];
    const target = matches.find(item => item.dishType === preferred && item.productId.includes(':image-sample:'))
      ?? matches.find(item => item.dishType === preferred) ?? matches[index % matches.length];
    return target ? [{ target, index }] : [];
  }));
  if (!examples.length) return state;
  const response = await fetch(`${import.meta.env.BASE_URL}brand-decoration-preview/assets/industry-food-atlas.png`);
  if (!response.ok) throw Error('商品测试图片暂不可用');
  const image = await createImageBitmap(await response.blob());
  const assets = new Map<string, ImageAsset>();
  try {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 300;
    const context = canvas.getContext('2d');
    if (!context) throw Error('无法读取商品测试图片');
    for (const { target, index } of examples) {
      if (assets.has(target.channel)) continue;
      const [column, row] = sampleTiles[index];
      const width = image.width / 4;
      const height = image.height / 4;
      context.drawImage(image, column * width, row * height, width, height, 0, 0, 300, 300);
      const original = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('无法转换商品测试图片')), sampleFormats[index], .9);
      });
      const processed = await renderImageVariant(original, defaultImageOutput(target.channel), defaultFit);
      assets.set(target.channel, { original, variants: { sample: processed } });
    }
  } finally { image.close(); }

  return updateImageState(brandId, draft => {
    if (draft.sampleImagesSeeded) return;
    const deleted = new Set(draft.tasks.flatMap(task => task.results.filter(row => row.status === 'deleted').map(row => row.targetId)));
    for (const { target } of examples) {
      if (draft.assignments[target.id] || deleted.has(target.id)) continue;
      const assetId = `sample:${target.channel}`;
      draft.assets[assetId] = assets.get(target.channel)!;
      draft.assignments[target.id] = { assetId, variant: 'sample', version: crypto.randomUUID() };
    }
    draft.sampleImagesSeeded = true;
  });
}
