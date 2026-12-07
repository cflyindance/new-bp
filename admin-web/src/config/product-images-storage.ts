import { imageBlurPercentOfWidth, type ImageOutputSpec, type ImageFit, type ImageState } from './product-images-domain';

const emptyState = (): ImageState => ({ assignments: {}, assets: {}, tasks: [] });

function openStorage(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const pending = indexedDB.open('menusifu-product-images', 1);
    pending.onupgradeneeded = () => pending.result.createObjectStore('brands');
    pending.onsuccess = () => resolve(pending.result);
    pending.onerror = () => reject(pending.error);
    pending.onblocked = () => reject(Error('图片存储正由其他页面占用'));
  });
}

export async function readImageState(brandId: string): Promise<ImageState> {
  const db = await openStorage();
  try {
    return await new Promise((resolve, reject) => {
      const read = db.transaction('brands').objectStore('brands').get(brandId);
      read.onsuccess = () => resolve(read.result ?? emptyState());
      read.onerror = () => reject(read.error);
    });
  } finally { db.close(); }
}

export async function updateImageState(brandId: string, update: (state: ImageState) => void): Promise<ImageState> {
  const db = await openStorage();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('brands', 'readwrite');
      const store = tx.objectStore('brands');
      const read = store.get(brandId);
      let state: ImageState;
      read.onsuccess = () => {
        try {
          state = read.result ?? emptyState();
          update(state);
          const active = new Set(Object.values(state.assignments).map(item => item.assetId));
          for (const id of Object.keys(state.assets)) if (!active.has(id)) delete state.assets[id];
          store.put(state, brandId);
        } catch (error) { tx.abort(); reject(error); }
      };
      tx.oncomplete = () => resolve(state);
      tx.onabort = () => reject(tx.error ?? Error('图片保存已取消'));
      tx.onerror = () => reject(tx.error);
    });
  } finally { db.close(); }
}

export async function renderImageVariant(file: Blob, output: ImageOutputSpec, fit: ImageFit): Promise<Blob> {
  const { width, height, maxBytes } = output;
  if (!width && (!maxBytes || file.size <= maxBytes)) return file;
  const source = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw Error('当前浏览器无法生成渠道图片');
    const ratioWidth = width || source.width;
    const ratioHeight = height || source.height;
    const cover = fit.mode === 'cover';
    let units = width ? Math.max(1, Math.floor(Math.min(1000 / width, 1600 / height))) : 1;
    let originalScale = width ? 1 : Math.min(1, 1600 / Math.max(source.width, source.height));
    const encode = (quality: number) => new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('无法生成渠道图片')), 'image/webp', quality);
    });
    while (true) {
      canvas.width = Math.max(1, Math.round(ratioWidth * units * originalScale));
      canvas.height = Math.max(1, Math.round(ratioHeight * units * originalScale));
      const scale = Math[cover ? 'max' : 'min'](canvas.width / source.width, canvas.height / source.height) * (cover ? fit.zoom ?? 1 : 1);
      const drawnWidth = source.width * scale;
      const drawnHeight = source.height * scale;
      if (fit.background?.mode === 'solid') {
        context.fillStyle = fit.background.color;
        context.fillRect(0, 0, canvas.width, canvas.height);
      } else if (fit.background?.mode === 'blur') {
        const blurRadius = canvas.width * imageBlurPercentOfWidth(fit.background.strength) / 100;
        const padding = 8 * blurRadius;
        const backScale = Math.max((canvas.width + padding) / source.width, (canvas.height + padding) / source.height);
        const backWidth = source.width * backScale;
        const backHeight = source.height * backScale;
        context.save();
        context.filter = `blur(${blurRadius}px)`;
        context.drawImage(source, (canvas.width - backWidth) / 2, (canvas.height - backHeight) / 2, backWidth, backHeight);
        context.restore();
      }
      context.drawImage(source, (canvas.width - drawnWidth) * (cover ? fit.x / 100 : .5),
        (canvas.height - drawnHeight) * (cover ? fit.y / 100 : .5), drawnWidth, drawnHeight);
      for (const quality of [.9, .75, .55, .35, .2]) {
        const blob = await encode(quality);
        if (!maxBytes || blob.size <= maxBytes) return blob;
      }
      if (width && units > 1) units = Math.max(1, Math.floor(units * .75));
      else if (!width && Math.max(canvas.width, canvas.height) > 1) originalScale *= .75;
      else throw Error('图片无法压缩至渠道要求的大小');
    }
  } finally { source.close(); }
}
