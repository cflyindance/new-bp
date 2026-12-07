const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));

function pageThumbnail(id: string) {
    if (['screensaver', 'home', 'detail'].includes(id)) return 'hero';
    if (['menu', 'combo', 'chooseTable', 'partySizeSelection'].includes(id)) return 'grid';
    if (['phoneInput', 'enterName', 'login', 'waitList', 'signature'].includes(id)) return 'form';
    if (['finish', 'cardPayment', 'afterCreditCardPay', 'connectionError'].includes(id)) return 'result';
    return 'cards';
}

export function revealPageCard(card: HTMLElement, grid: HTMLElement) {
    const item = card.getBoundingClientRect();
    const visible = grid.getBoundingClientRect();
    if (item.top < visible.top) grid.scrollTop += item.top - visible.top;
    else if (item.bottom > visible.bottom) grid.scrollTop += item.bottom - visible.bottom;
}


export function pageCard(id: string, name: string, selectedPage: string, action: string) {
    return `<button type="button" class="bd-page-card" ${action} data-value="${id}" aria-pressed="${id === selectedPage}">
        <span class="bd-page-thumbnail" data-thumbnail="${pageThumbnail(id)}" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span>${esc(name)}</span>
    </button>`;
}
