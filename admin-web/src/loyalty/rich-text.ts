import { esc } from './ui';
const tags = new Set(['P','BR','STRONG','B','EM','I','U','S','DEL','UL','OL','LI','H1','H2','H3','H4','BLOCKQUOTE','SPAN','DIV','A','TABLE','THEAD','TBODY','TR','TD','TH','FONT']);
export function sanitizeRichHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc.querySelectorAll('script,style,iframe,object,embed,svg,math,template').forEach(el => el.remove());
  for (const el of [...doc.body.querySelectorAll('*')].reverse()) {
    if (!tags.has(el.tagName)) { el.replaceWith(...el.childNodes); continue; }
    const href = el.tagName === 'A' ? el.getAttribute('href') || '' : '';
    const size = el.tagName === 'FONT' && /^[1-7]$/.test(el.getAttribute('size') || '') ? el.getAttribute('size')! : '';
    const face = el.tagName === 'FONT' && /^[\w\s,'-]{1,100}$/.test(el.getAttribute('face') || '') ? el.getAttribute('face')! : '';
    const color = el.tagName === 'FONT' && /^#[a-f\d]{3,8}$/i.test(el.getAttribute('color') || '') ? el.getAttribute('color')! : '';
    const style = el.getAttribute('style') || '', safeStyles: string[] = [];
    for (const part of style.split(';')) {
      const separator = part.indexOf(':'), key = part.slice(0, separator).trim().toLowerCase(), value = part.slice(separator + 1).trim();
      if (['color','background-color'].includes(key) && /^(#[a-f\d]{3,8}|rgba?\([\d\s.,%]+\))$/i.test(value) || key === 'text-align' && /^(left|center|right|justify)$/.test(value) || key === 'font-size' && /^(?:[89]|[1-6]\d|7[0-2])px$/.test(value) || key === 'line-height' && /^(1|1\.2|1\.4|1\.6|1\.8|2|2\.5|3)$/.test(value)) safeStyles.push(key + ':' + value);
    }
    [...el.attributes].forEach(a => el.removeAttribute(a.name));
    if (href && /^(https?:|mailto:|tel:)/i.test(href.trim())) { el.setAttribute('href', href.trim()); el.setAttribute('target', '_blank'); el.setAttribute('rel', 'noopener noreferrer'); }
    if (size) el.setAttribute('size', size); if (face) el.setAttribute('face', face); if (color) el.setAttribute('color', color); if (safeStyles.length) el.setAttribute('style', safeStyles.join(';'));
  }
  return doc.body.innerHTML;
}
export function richField(label: string, name: string, html: string, max: number): string {
  const command = (id: string, title: string, text = title) => `<button type="button" data-rich-command="${id}" title="${title}" aria-label="${title}">${text}</button>`;
  return `<section class="loyalty-rich" data-rich data-max="${max}"><label>${esc(label)}</label><input type="hidden" name="${name}" value="${esc(html)}"><div class="loyalty-rich-toolbar">${command('undo','撤销','↶')}${command('redo','重做','↷')}${command('brush','格式刷')}${command('removeFormat','清除格式')}<select data-rich-select="formatBlock" aria-label="段落格式"><option value="p">正文</option><option value="h2">标题2</option><option value="h3">标题3</option><option value="blockquote">引用</option></select><select data-rich-select="fontName" aria-label="字体"><option value="Arial">默认字体</option><option value="Microsoft YaHei">微软雅黑</option><option value="Times New Roman">Times New Roman</option></select><select data-rich-select="fontSize" aria-label="字号">${[10,12,14,16,18,20,24,32,48].map(n => `<option ${n === 12 ? 'selected' : ''} value="${n}">${n}px</option>`).join('')}</select><input type="color" value="#1f1f1f" aria-label="文字颜色" data-rich-color><select data-rich-select="align" aria-label="对齐方式"><option value="justifyLeft">左对齐</option><option value="justifyCenter">居中</option><option value="justifyRight">右对齐</option><option value="justifyFull">两端对齐</option></select><select data-rich-select="lineHeight" aria-label="行高">${['1','1.2','1.4','1.6','1.8','2','2.5','3'].map(n => `<option ${n === '1.6' ? 'selected' : ''}>${n}</option>`).join('')}</select>${command('indent','增加缩进','→')}${command('outdent','减少缩进','←')}${command('bold','粗体','B')}${command('italic','斜体','I')}${command('underline','下划线','U')}${command('insertUnorderedList','无序列表','•')}${command('insertOrderedList','有序列表','1.')}${command('link','链接')}${command('table','表格')}</div><div class="loyalty-rich-input" data-rich-input contenteditable="true" role="textbox" aria-label="${esc(label)}" aria-multiline="true">${sanitizeRichHtml(html)}</div><div data-rich-link hidden class="loyalty-row"><input type="url" aria-label="链接地址" placeholder="https://"><button type="button" data-rich-add-link>插入链接</button></div><div data-rich-table hidden class="loyalty-row"><label>行<input type="number" min="1" max="10" value="2" data-rows></label><label>列<input type="number" min="1" max="10" value="2" data-columns></label><button type="button" data-rich-add-table>插入表格</button></div><small class="loyalty-muted" data-rich-count></small><p data-rich-error class="loyalty-error" hidden></p></section>`;
}
export function bindRichFields(root: ParentNode, readOnly = false): void {
  root.querySelectorAll<HTMLElement>('[data-rich]').forEach(field => {
    const editor = field.querySelector<HTMLElement>('[data-rich-input]')!, hidden = field.querySelector<HTMLInputElement>('input[type=hidden]')!, error = field.querySelector<HTMLElement>('[data-rich-error]')!;
    let range: Range | null = null, brush: { color: string; font: string; bold: boolean; italic: boolean; underline: boolean } | null = null;
    const remember = () => { const selection = window.getSelection(); if (selection?.rangeCount && editor.contains(selection.anchorNode)) range = selection.getRangeAt(0).cloneRange(); };
    const restore = () => { editor.focus(); const selection = window.getSelection(); if (range && editor.contains(range.startContainer)) { selection?.removeAllRanges(); selection?.addRange(range); } };
    const sync = () => {
      hidden.value = sanitizeRichHtml(editor.innerHTML); const count = (editor.innerText || '').length;
      field.querySelector('[data-rich-count]')!.textContent = count + ' / ' + field.dataset.max; field.dataset.richInvalid = String(count > Number(field.dataset.max));
      error.hidden = count <= Number(field.dataset.max); error.textContent = '内容超出字符限制。'; remember();
    };
    const execute = (command: string, value?: string) => { restore(); document.execCommand(command, false, value); sync(); };
    editor.addEventListener('input', sync); editor.addEventListener('keyup', remember); editor.addEventListener('blur', remember);
    editor.addEventListener('paste', event => { event.preventDefault(); const html = event.clipboardData?.getData('text/html') || esc(event.clipboardData?.getData('text/plain') || '').replace(/\n/g, '<br>'); execute('insertHTML', sanitizeRichHtml(html)); });
    editor.addEventListener('mouseup', () => {
      remember(); if (!brush) return;
      execute('foreColor', brush.color); execute('fontName', brush.font);
      for (const [command, desired] of [['bold', brush.bold], ['italic', brush.italic], ['underline', brush.underline]] as const) if (document.queryCommandState(command) !== desired) execute(command);
      brush = null; field.querySelector('[data-rich-command=brush]')!.setAttribute('aria-pressed', 'false');
    });
    field.querySelectorAll<HTMLElement>('[data-rich-command]').forEach(button => {
      button.addEventListener('mousedown', event => { event.preventDefault(); remember(); });
      button.addEventListener('click', () => {
        const command = button.dataset.richCommand!;
        if (command === 'link') (field.querySelector('[data-rich-link]') as HTMLElement).hidden = !(field.querySelector('[data-rich-link]') as HTMLElement).hidden;
        else if (command === 'table') (field.querySelector('[data-rich-table]') as HTMLElement).hidden = !(field.querySelector('[data-rich-table]') as HTMLElement).hidden;
        else if (command === 'brush') { restore(); const selected = window.getSelection()?.anchorNode; const element = selected instanceof Element ? selected : selected?.parentElement; const style = getComputedStyle(element || editor); brush = { color: style.color, font: style.fontFamily, bold: Number(style.fontWeight) >= 600, italic: style.fontStyle === 'italic', underline: style.textDecorationLine.includes('underline') }; button.setAttribute('aria-pressed', 'true'); }
        else execute(command);
      });
    });
    field.querySelectorAll<HTMLSelectElement>('[data-rich-select]').forEach(control => control.addEventListener('change', () => {
      const command = control.dataset.richSelect!;
      if (command === 'align') execute(control.value);
      else if (command === 'fontSize') { execute('fontSize', '7'); editor.querySelectorAll<HTMLElement>('font[size="7"]').forEach(el => { el.removeAttribute('size'); el.style.fontSize = control.value + 'px'; }); sync(); }
      else if (command === 'lineHeight') { restore(); execute('formatBlock', 'p'); const node = window.getSelection()?.anchorNode; const block = (node instanceof Element ? node : node?.parentElement)?.closest<HTMLElement>('p,div,li,h2,h3,blockquote'); if (block && editor.contains(block)) block.style.lineHeight = control.value; sync(); }
      else execute(command, control.value);
    }));
    field.querySelector<HTMLInputElement>('[data-rich-color]')!.addEventListener('input', e => execute('foreColor', (e.target as HTMLInputElement).value));
    field.querySelector('[data-rich-add-link]')!.addEventListener('click', () => { const href = field.querySelector<HTMLInputElement>('[data-rich-link] input')!.value.trim(); if (!/^(https?:|mailto:|tel:)/i.test(href)) { error.textContent = '请输入有效的链接地址。'; error.hidden = false; return; } restore(); if (window.getSelection()?.isCollapsed) execute('insertHTML', `<a href="${esc(href)}">${esc(href)}</a>`); else execute('createLink', href); (field.querySelector('[data-rich-link]') as HTMLElement).hidden = true; });
    field.querySelector('[data-rich-add-table]')!.addEventListener('click', () => { const rows = Number(field.querySelector<HTMLInputElement>('[data-rows]')!.value), columns = Number(field.querySelector<HTMLInputElement>('[data-columns]')!.value); if (![rows, columns].every(n => Number.isInteger(n) && n >= 1 && n <= 10)) { error.textContent = '行列数须为1至10的整数。'; error.hidden = false; return; } execute('insertHTML', '<table><tbody>' + Array.from({ length: rows }, () => '<tr>' + '<td><br></td>'.repeat(columns) + '</tr>').join('') + '</tbody></table><p><br></p>'); (field.querySelector('[data-rich-table]') as HTMLElement).hidden = true; });
    if (readOnly) { editor.contentEditable = 'false'; field.querySelectorAll<HTMLButtonElement | HTMLInputElement | HTMLSelectElement>('button,input:not([type=hidden]),select').forEach(el => el.disabled = true); }
    sync();
  });
}
