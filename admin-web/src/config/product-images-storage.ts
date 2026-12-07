import { imageChannels, type ImageChannel, type ImageFit, type ImageState } from './product-images-domain';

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

export async function renderImageVariant(file: Blob, channelId: ImageChannel, fit: ImageFit): Promise<Blob> {
  const channel = imageChannels.find(item => item.id === channelId)!;
  if (!('width' in channel)) return file;
  const source = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1000;
    canvas.height = 1000 * channel.height / channel.width;
    const context = canvas.getContext('2d');
    if (!context) throw Error('当前浏览器无法生成渠道图片');
    const scale = Math[fit.mode === 'cover' ? 'max' : 'min'](canvas.width / source.width, canvas.height / source.height);
    const width = source.width * scale;
    const height = source.height * scale;
    context.drawImage(source, (canvas.width - width) * (fit.mode === 'cover' ? fit.x / 100 : .5),
      (canvas.height - height) * (fit.mode === 'cover' ? fit.y / 100 : .5), width, height);
    return await new Promise((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(Error('无法生成渠道图片')), 'image/webp', .9);
    });
  } finally { source.close(); }
}
