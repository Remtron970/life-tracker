/**
 * A soft ripple from the click point on buttons, links and switches.
 * Drawn in a fixed overlay clipped to the element's box and corner radius, so it never
 * changes the element's own layout or overflow. Skipped with Reduce Motion.
 */
const TARGET = 'button:not(:disabled), a[href], [role="switch"], [role="tab"], [role="radio"]';

export function installRipple(doc: Document = document) {
  const reduce = doc.defaultView?.matchMedia?.("(prefers-reduced-motion: reduce)");
  const onDown = (e: PointerEvent) => {
    if (reduce?.matches || e.button !== 0) return;
    const el = (e.target as Element | null)?.closest?.(TARGET) as HTMLElement | null;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const clip = doc.createElement("span");
    clip.className = "lt-ripple-clip";
    clip.setAttribute("aria-hidden", "true");
    const cs = doc.defaultView?.getComputedStyle(el);
    Object.assign(clip.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: cs?.borderRadius ?? "12px", color: cs?.color ?? "currentColor" });
    const size = Math.hypot(r.width, r.height) * 2;
    const dot = doc.createElement("span");
    dot.className = "lt-ripple";
    Object.assign(dot.style, { width: `${size}px`, height: `${size}px`, left: `${e.clientX - r.left - size / 2}px`, top: `${e.clientY - r.top - size / 2}px` });
    clip.appendChild(dot);
    doc.body.appendChild(clip);
    setTimeout(() => clip.remove(), 650);
  };
  doc.addEventListener("pointerdown", onDown, { passive: true });
  return () => doc.removeEventListener("pointerdown", onDown);
}
