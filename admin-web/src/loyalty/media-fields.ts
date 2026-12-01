import { button, esc, type LoyaltyContext } from './ui';
export function imageField(name: string, url: string, label: string, maxMB = 1): string {
  url = /^data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(url) ? url : '';
  return `<section data-image-field data-name="${name}" data-max="${maxMB}"><h3>${esc(label)}</h3><input type="hidden" name="${name}" value="${esc(url)}"><div data-image-preview>${url ? `<img src="${esc(url)}" alt="${esc(label)}" class="loyalty-media-preview">` : ''}</div><div class="loyalty-row"><label class="loyalty-file"><span class="sr-only">上传图片</span><input type="file" accept="image/png,image/jpeg" data-image-file></label>${button('移除图片', 'remove-image')}</div><small class="loyalty-muted">JPG／PNG，最大${maxMB}MB。</small><p data-image-error class="loyalty-error" hidden role="alert"></p></section>`;
}
export function bindImageFields(ctx: LoyaltyContext, root: ParentNode) {
  root.querySelectorAll<HTMLElement>('[data-image-field]').forEach(field => {
    const saved = field.querySelector<HTMLInputElement>('input[type=hidden]')!, preview = field.querySelector<HTMLElement>('[data-image-preview]')!, error = field.querySelector<HTMLElement>('[data-image-error]')!;
    field.querySelector('[data-loyalty-action=remove-image]')!.addEventListener('click', () => { saved.value = ''; preview.replaceChildren(); saved.dispatchEvent(new Event('input', { bubbles: true })); });
    field.querySelector<HTMLInputElement>('[data-image-file]')!.addEventListener('change', async event => {
      const control = event.target as HTMLInputElement, file = control.files?.[0]; if (!file) return;
      error.hidden = true;
      if (!['image/png', 'image/jpeg'].includes(file.type) || file.size > Number(field.dataset.max) * 1024 * 1024) { error.textContent = '图片格式或大小不符合要求。'; error.hidden = false; control.value = ''; return; }
      control.disabled = true;
      field.dataset.uploading = 'true';
      try {
        const bitmap = await createImageBitmap(file); bitmap.close();
        const url = await ctx.repository.upload(file); saved.value = url; preview.innerHTML = `<img src="${esc(url)}" alt="已上传图片" class="loyalty-media-preview">`; saved.dispatchEvent(new Event('input', { bubbles: true }));
      } catch (cause) { error.textContent = cause instanceof Error ? cause.message : '图片上传失败。'; error.hidden = false; }
      finally { control.disabled = false; control.value = ''; delete field.dataset.uploading; }
    });
  });
}
