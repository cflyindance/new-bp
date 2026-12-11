const enterEasing = "cubic-bezier(0.2, 0, 0, 1)";
const exitEasing = "cubic-bezier(0.4, 0, 1, 1)";

export const adminMotion = {
  page: 180,
  tab: 160,
  navigation: { enter: 240, exit: 200 },
  dialog: { enter: 200, exit: 150 },
  drawer: { enter: 240, exit: 200 },
  step: 180,
  disclosure: { enter: 180, exit: 150 },
} as const;

export function playAdminMotion(
  element: HTMLElement | null,
  keyframes: Keyframe[],
  duration: number,
  exiting = false,
): Animation | null {
  if (!element?.isConnected || typeof element.animate !== "function" ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;

  return element.animate(keyframes, {
    duration,
    easing: exiting ? exitEasing : enterEasing,
    fill: exiting ? "forwards" : "backwards",
  });
}

export function afterAdminMotion(animations: Array<Animation | null>, finish: () => void): void {
  const running = animations.filter((animation): animation is Animation => animation !== null);
  if (!running.length) {
    finish();
    return;
  }
  void Promise.allSettled(running.map((animation) => animation.finished)).then(finish);
}

const contentMotion = new WeakMap<HTMLElement, Animation>();

export function revealAdminContent(
  element: HTMLElement | null,
  style: "page" | "tab" | "step" = "page",
  direction: 1 | -1 = 1,
): void {
  if (!element) return;
  const previous = contentMotion.get(element);
  const opacity = previous?.playState === "running" ? getComputedStyle(element).opacity : 0.65;
  previous?.cancel();
  const keyframes = style === "step"
    ? [{ opacity, translate: `${8 * direction}px 0` }, { opacity: 1, translate: "0 0" }]
    : [{ opacity }, { opacity: 1 }];
  const animation = playAdminMotion(element, keyframes, adminMotion[style]);
  if (animation) contentMotion.set(element, animation);
}

export function bindAdminTabMotion(root: HTMLElement): void {
  const panels = new Set<HTMLElement>();
  new MutationObserver((changes) => {
    for (const { target, oldValue } of changes) {
      if (oldValue === "true") continue;
      if (!(target instanceof HTMLElement) || !target.matches('[role="tab"][aria-selected="true"]')) continue;
      const controls = target.getAttribute("aria-controls");
      const panel = controls ? root.ownerDocument.getElementById(controls) : null;
      if (panel?.matches('[role="tabpanel"]') && root.contains(panel) && !panel.hidden) panels.add(panel);
    }
    for (const panel of panels) revealAdminContent(panel, "tab");
    panels.clear();
  }).observe(root, { subtree: true, attributes: true, attributeFilter: ["aria-selected"], attributeOldValue: true });
}

export function slideAdminNavigationIn(layer: HTMLElement | null): void {
  playAdminMotion(layer, [{ translate: "100% 0" }, { translate: "0 0" }], adminMotion.navigation.enter);
}

/** The outgoing navigation layer remains visible only for the duration of its exit. */
export function slideAdminNavigationOut(layer: HTMLElement, host: HTMLElement): void {
  host.querySelector(":scope > [data-admin-navigation-exit]")?.remove();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const snapshot = layer.cloneNode(true) as HTMLElement;
  snapshot.removeAttribute("id");
  snapshot.removeAttribute("data-hub-sheet-root");
  snapshot.removeAttribute("data-m-nav-layer");
  snapshot.removeAttribute("data-m-nav-root");
  snapshot.removeAttribute("data-navigation-motion-depth");
  snapshot.removeAttribute("data-navigation-submenu-sheet");
  snapshot.querySelectorAll("[id], [data-navigation-motion-depth]").forEach((element) => {
    element.removeAttribute("id");
    element.removeAttribute("data-navigation-motion-depth");
  });
  snapshot.dataset.adminNavigationExit = "";
  snapshot.setAttribute("aria-hidden", "true");
  snapshot.inert = true;
  snapshot.style.opacity = "1";
  snapshot.style.visibility = "visible";
  snapshot.style.translate = "0 0";
  host.append(snapshot);
  const animation = playAdminMotion(snapshot, [{ translate: "0 0" }, { translate: "100% 0" }], adminMotion.navigation.exit, true);
  afterAdminMotion([animation], () => snapshot.remove());
}
