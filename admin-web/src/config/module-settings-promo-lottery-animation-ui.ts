/**
 * 促销中心 · 抽奖活动 · 自定义抽奖动画（原型 seq 672）。
 */

import {
  readModuleSettingJson,
  writeModuleSettingJson,
} from "./module-settings-form-ui";
import type { ModuleSettingCatalogItem } from "./module-settings-catalog";

export const PROMO_LOTTERY_CUSTOM_ANIM_SEQ = 672;

export const PROMO_LOTTERY_CUSTOM_ANIM_CONFIG_FIELD = "672-lottery-custom-anim-config";

const MAX_BYTES = 5 * 1024 * 1024;

const ALLOWED_MIME = new Set([
  "video/mp4",
  "video/quicktime",
  "video/x-msvideo",
  "video/x-matroska",
  "video/x-ms-wmv",
  "image/gif",
]);

const ALLOWED_EXT = /\.(mp4|mov|avi|mkv|wmv|gif)$/i;
const FORMAT_LABEL = "MP4、MOV、AVI、MKV、WMV、GIF";
const SLOT_LABELS = { win: "中奖动画", lose: "未中奖动画" } as const;
type AnimationSlot = keyof typeof SLOT_LABELS;

export type LotteryAnimMedia = {
  dataUrl: string;
  fileName: string;
  kind: "video" | "gif";
  mimeType: string;
};

export type LotteryCustomAnimConfig = {
  fullscreen: boolean;
  win: LotteryAnimMedia | null;
  lose: LotteryAnimMedia | null;
};

const DEFAULT_CONFIG: LotteryCustomAnimConfig = {
  fullscreen: false,
  win: null,
  lose: null,
};

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function isPromoLotteryCustomAnimSeq(seq: number): boolean {
  return seq === PROMO_LOTTERY_CUSTOM_ANIM_SEQ;
}

export function readLotteryCustomAnimConfig(): LotteryCustomAnimConfig {
  const raw = readModuleSettingJson<Partial<LotteryCustomAnimConfig>>(
    PROMO_LOTTERY_CUSTOM_ANIM_CONFIG_FIELD,
    DEFAULT_CONFIG,
  );
  return {
    fullscreen: Boolean(raw.fullscreen),
    win: normalizeMedia(raw.win),
    lose: normalizeMedia(raw.lose),
  };
}

export function writeLotteryCustomAnimConfig(config: LotteryCustomAnimConfig): void {
  writeModuleSettingJson(PROMO_LOTTERY_CUSTOM_ANIM_CONFIG_FIELD, config);
}

function normalizeMedia(value: unknown): LotteryAnimMedia | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Partial<LotteryAnimMedia>;
  if (typeof v.dataUrl !== "string" || !v.dataUrl) return null;
  return {
    dataUrl: v.dataUrl,
    fileName: typeof v.fileName === "string" ? v.fileName : "",
    kind: v.kind === "gif" ? "gif" : "video",
    mimeType: typeof v.mimeType === "string" ? v.mimeType : "",
  };
}

function detectMediaKind(file: File): "video" | "gif" | null {
  if (file.type === "image/gif" || /\.gif$/i.test(file.name)) return "gif";
  if (file.type.startsWith("video/") || ALLOWED_EXT.test(file.name)) return "video";
  return null;
}

function isAllowedFile(file: File): boolean {
  if (ALLOWED_MIME.has(file.type)) return true;
  return ALLOWED_EXT.test(file.name);
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("读取文件失败"));
    reader.readAsDataURL(file);
  });
}

function renderMediaPreview(media: LotteryAnimMedia): string {
  if (media.kind === "gif") {
    return `<img src="${escapeHtml(media.dataUrl)}" alt="" class="h-full w-full object-contain" />`;
  }
  return `<video src="${escapeHtml(media.dataUrl)}" class="h-full w-full object-contain" muted playsinline></video>`;
}

const FOCUSABLE_CONTROL = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50";
let uploadStatusId = 0;

function renderUploadSlotContent(slot: AnimationSlot, media: LotteryAnimMedia | null, enabled: boolean, statusId: string): string {
  const label = SLOT_LABELS[slot];
  const disabled = enabled ? "" : "disabled";
  const upload = `type="button" data-lottery-anim-upload="${slot}" aria-describedby="${statusId}" ${disabled}`;
  const fileName = escapeHtml(media?.fileName ?? "");
  return `${
    media
      ? `
        <div class="aspect-video overflow-hidden rounded-lg bg-muted/50">${renderMediaPreview(media)}</div>
        ${fileName ? `<p class="m-0 min-w-0 truncate text-sm text-foreground" title="${fileName}">${fileName}</p>` : ""}
        <div class="flex flex-wrap gap-2">
          <button ${upload} aria-label="替换${label}" class="h-8 rounded-md border border-border bg-card px-3 text-sm font-medium text-foreground hover:bg-muted ${FOCUSABLE_CONTROL}">替换</button>
          <button type="button" data-lottery-anim-remove="${slot}" aria-label="移除${label}" ${disabled} class="h-8 rounded-md px-3 text-sm font-medium text-destructive hover:bg-destructive/10 ${FOCUSABLE_CONTROL}">移除</button>
        </div>`
      : `
        <button ${upload} aria-label="上传${label}" class="lottery-anim-upload-slot flex aspect-video min-h-24 w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border bg-muted/30 text-sm font-medium text-primary hover:border-primary hover:bg-primary/5 ${FOCUSABLE_CONTROL}">
          <span aria-hidden="true" class="text-xl leading-none">+</span>
          上传动画
        </button>`
  }
    <input
      type="file"
      hidden
      accept=".mp4,.mov,.avi,.mkv,.wmv,.gif,video/*,image/gif"
      data-lottery-anim-file="${slot}"
      ${disabled}
    />`;
}

function renderUploadSlot(slot: AnimationSlot, media: LotteryAnimMedia | null, enabled: boolean): string {
  const statusId = `lottery-anim-status-${++uploadStatusId}`;
  return `
    <div class="min-w-0 space-y-2 rounded-lg border border-border bg-card p-4" data-lottery-anim-slot="${slot}">
      <h4 class="m-0 text-sm font-medium text-foreground">${SLOT_LABELS[slot]}</h4>
      <div class="min-w-0 space-y-2" data-lottery-anim-content>${renderUploadSlotContent(slot, media, enabled, statusId)}</div>
      <p id="${statusId}" class="m-0 text-xs leading-relaxed" role="status" data-lottery-anim-status></p>
    </div>`;
}

export function renderPromoLotteryCustomAnimPanelHtml(seq: number, on: boolean, enabled = on): string {
  const cfg = readLotteryCustomAnimConfig();
  return `
    <div
      class="mt-4 space-y-4 rounded-lg bg-muted/50 p-4 sm:p-6"
      data-lottery-custom-anim-panel="${seq}"
      data-lottery-anim-enabled="${enabled}"
      ${on ? "" : "hidden"}
    >
      <label class="inline-flex cursor-pointer items-center gap-2 text-sm text-foreground">
        <input
          type="checkbox"
          class="size-4 shrink-0 rounded border-input text-primary accent-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          data-lottery-anim-fullscreen
          ${cfg.fullscreen ? "checked" : ""}
          ${enabled ? "" : "disabled"}
        />
        <span>动画全屏展示</span>
      </label>
      <p class="m-0 text-xs leading-relaxed text-muted-foreground">
        每个文件最大 5 MB，支持 ${FORMAT_LABEL}。
      </p>
      <div class="grid max-w-2xl min-w-0 gap-4 sm:grid-cols-2" data-lottery-custom-anim-editor>
        ${renderUploadSlot("win", cfg.win, enabled)}
        ${renderUploadSlot("lose", cfg.lose, enabled)}
      </div>
    </div>`;
}

function updateSlotControls(slotElement: HTMLElement, enabled: boolean): void {
  const busy = slotElement.dataset.lotteryAnimBusy === "true";
  slotElement.querySelector("[data-lottery-anim-content]")?.setAttribute("aria-busy", String(busy));
  slotElement.querySelectorAll<HTMLButtonElement | HTMLInputElement>(
    "[data-lottery-anim-upload], [data-lottery-anim-remove], [data-lottery-anim-file]",
  ).forEach((control) => {
    control.disabled = !enabled || busy;
  });
}

function hasAnimationWriteAccess(panel: HTMLElement): boolean {
  const access = panel.closest("[data-rbac-l4-access]")?.getAttribute("data-rbac-l4-access");
  return access !== "display-only" && access !== "denied";
}

function isAnimationPanelEditable(panel: HTMLElement): boolean {
  return panel.dataset.lotteryAnimEnabled === "true" && hasAnimationWriteAccess(panel);
}

function updatePanelControls(panel: HTMLElement): void {
  const enabled = isAnimationPanelEditable(panel);
  const fullscreen = panel.querySelector<HTMLInputElement>("[data-lottery-anim-fullscreen]");
  if (fullscreen) fullscreen.disabled = !enabled;
  panel.querySelectorAll<HTMLElement>("[data-lottery-anim-slot]").forEach((slot) => updateSlotControls(slot, enabled));
}

export function setPromoLotteryCustomAnimPanelVisible(seq: number, visible: boolean): void {
  document.querySelectorAll<HTMLElement>(`[data-lottery-custom-anim-panel="${seq}"]`).forEach((panel) => {
    panel.hidden = !visible;
    panel.dataset.lotteryAnimEnabled = String(visible);
    updatePanelControls(panel);
  });
}

function setSlotStatus(slotElement: HTMLElement, message: string, state: "loading" | "error" | "success"): void {
  const status = slotElement.querySelector<HTMLElement>("[data-lottery-anim-status]");
  if (!status) return;
  status.classList.toggle("text-muted-foreground", state === "loading");
  status.classList.toggle("text-destructive", state === "error");
  status.classList.toggle("sr-only", state === "success");
  status.textContent = message;
}

function refreshUploadSlot(slotElement: HTMLElement, slot: AnimationSlot, media: LotteryAnimMedia | null, enabled: boolean): void {
  const content = slotElement.querySelector<HTMLElement>("[data-lottery-anim-content]");
  const status = slotElement.querySelector<HTMLElement>("[data-lottery-anim-status]");
  if (content && status) content.innerHTML = renderUploadSlotContent(slot, media, enabled, status.id);
}

async function handleFileSelected(panel: HTMLElement, slotElement: HTMLElement, slot: AnimationSlot, file: File): Promise<void> {
  const kind = isAllowedFile(file) ? detectMediaKind(file) : null;
  if (!kind) {
    setSlotStatus(slotElement, `请选择 ${FORMAT_LABEL} 格式的文件。`, "error");
    return;
  }
  if (file.size > MAX_BYTES) {
    setSlotStatus(slotElement, "文件超过 5 MB，请选择较小的文件。", "error");
    return;
  }
  const restoreFocus = slotElement.contains(document.activeElement);
  slotElement.dataset.lotteryAnimBusy = "true";
  updateSlotControls(slotElement, true);
  setSlotStatus(slotElement, "正在读取文件…", "loading");
  try {
    const dataUrl = await readFileAsDataUrl(file);
    if (!panel.isConnected || !hasAnimationWriteAccess(panel)) return;
    if (!dataUrl) throw new Error("未读到文件内容");
    const cfg = readLotteryCustomAnimConfig();
    const media: LotteryAnimMedia = { dataUrl, fileName: file.name, kind, mimeType: file.type };
    cfg[slot] = media;
    writeLotteryCustomAnimConfig(cfg);
    const stored = readLotteryCustomAnimConfig()[slot];
    if (!stored || stored.dataUrl !== dataUrl || stored.fileName !== file.name) throw new Error("暂存失败");
    refreshUploadSlot(slotElement, slot, stored, false);
    setSlotStatus(slotElement, `已上传${SLOT_LABELS[slot]}。`, "success");
  } catch {
    setSlotStatus(slotElement, "无法添加动画，请重新选择文件。", "error");
  } finally {
    delete slotElement.dataset.lotteryAnimBusy;
    const enabled = isAnimationPanelEditable(panel);
    updateSlotControls(slotElement, enabled);
    if (
      enabled && restoreFocus && panel.isConnected &&
      (document.activeElement === document.body || slotElement.contains(document.activeElement))
    ) {
      slotElement.querySelector<HTMLButtonElement>("[data-lottery-anim-upload]")?.focus();
    }
  }
}

export function bindPromoLotteryCustomAnimUpload(root: ParentNode = document): void {
  root.querySelectorAll<HTMLElement>("[data-lottery-custom-anim-panel]").forEach((panel) => {
    updatePanelControls(panel);
    if (panel.dataset.lotteryAnimBound === "1") return;
    panel.dataset.lotteryAnimBound = "1";

    panel.addEventListener("change", (e) => {
      const input = e.target;
      if (!(input instanceof HTMLInputElement) || input.disabled || !isAnimationPanelEditable(panel)) return;
      if (input.hasAttribute("data-lottery-anim-fullscreen")) {
        const cfg = readLotteryCustomAnimConfig();
        cfg.fullscreen = input.checked;
        writeLotteryCustomAnimConfig(cfg);
        return;
      }
      const slot = input.dataset.lotteryAnimFile;
      if (slot !== "win" && slot !== "lose") return;
      const slotElement = input.closest<HTMLElement>("[data-lottery-anim-slot]");
      const file = input.files?.[0];
      input.value = "";
      if (slotElement && file) void handleFileSelected(panel, slotElement, slot, file);
    });

    panel.addEventListener("click", (e) => {
      const button = (e.target as Element).closest<HTMLButtonElement>("[data-lottery-anim-upload], [data-lottery-anim-remove]");
      if (!button || button.disabled || !isAnimationPanelEditable(panel)) return;
      const slotElement = button.closest<HTMLElement>("[data-lottery-anim-slot]");
      if (!slotElement) return;
      if (button.hasAttribute("data-lottery-anim-upload")) {
        slotElement.querySelector<HTMLInputElement>("[data-lottery-anim-file]")?.click();
        return;
      }
      const slot = button.dataset.lotteryAnimRemove;
      if (slot !== "win" && slot !== "lose") return;
      const cfg = readLotteryCustomAnimConfig();
      cfg[slot] = null;
      writeLotteryCustomAnimConfig(cfg);
      if (readLotteryCustomAnimConfig()[slot]) {
        setSlotStatus(slotElement, "无法移除动画，请重试。", "error");
        return;
      }
      const restoreFocus = document.activeElement === button;
      refreshUploadSlot(slotElement, slot, null, true);
      setSlotStatus(slotElement, `已移除${SLOT_LABELS[slot]}。`, "success");
      if (restoreFocus) slotElement.querySelector<HTMLButtonElement>("[data-lottery-anim-upload]")?.focus();
    });
  });
}

export function renderPromoLotteryCustomAnimRowHtml(
  item: ModuleSettingCatalogItem,
  renderToggleSwitch: (item: ModuleSettingCatalogItem) => string,
  readToggleOn: (seq: number) => boolean,
  renderTitleBlock: (item: ModuleSettingCatalogItem) => string,
): string {
  const on = readToggleOn(item.seq);
  return `
        <li class="list-none" data-module-setting-row-seq="${item.seq}">
          <div class="p-6">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1">${renderTitleBlock(item)}</div>
              <div class="shrink-0 pt-0.5">${renderToggleSwitch(item)}</div>
            </div>
            ${renderPromoLotteryCustomAnimPanelHtml(item.seq, on)}
          </div>
        </li>`;
}
