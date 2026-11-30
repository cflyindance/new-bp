import "./page-store-filter.css";

const esc = (value: string): string => value.replace(/[&<>"']/g, char => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]!));
/** Shared presentation only. Options, selected value and change handlers belong to the page. */
export function renderPageStoreFilter(optionsHtml: string, options: { id?: string; label?: string; attributes?: string; className?: string } = {}): string {
  return `<div class="page-store-filter ${options.className ?? ""}" data-page-store-filter><select ${options.id ? `id="${esc(options.id)}"` : ""} class="page-store-filter-control" data-page-store-filter-control aria-label="${esc(options.label ?? "选择门店")}" ${options.attributes ?? ""}>${optionsHtml}</select></div>`;
}
