import { afterEach, describe, expect, it, vi } from "vitest";
import { installRipple } from "./ripple";

describe("click ripple", () => {
  let remove: (() => void) | undefined;
  afterEach(() => {
    remove?.();
    document.body.innerHTML = "";
    vi.useRealTimers();
  });

  const press = (el: Element) => el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, clientX: 10, clientY: 10 }));
  const box = (el: HTMLElement) => (el.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 40, right: 100, bottom: 40, x: 0, y: 0, toJSON: () => ({}) }));

  it("draws a ripple over a pressed button, then cleans it up", () => {
    vi.useFakeTimers();
    remove = installRipple(document);
    const b = document.createElement("button");
    b.innerHTML = "<span>Save</span>";
    box(b);
    document.body.appendChild(b);
    press(b.firstElementChild!);
    expect(document.querySelectorAll(".lt-ripple").length).toBe(1);
    expect(document.querySelector(".lt-ripple-clip")?.getAttribute("aria-hidden")).toBe("true");
    vi.advanceTimersByTime(700);
    expect(document.querySelectorAll(".lt-ripple").length).toBe(0);
  });

  it("ignores disabled buttons and plain text", () => {
    remove = installRipple(document);
    const b = document.createElement("button");
    b.disabled = true;
    box(b);
    const p = document.createElement("p");
    document.body.append(b, p);
    press(b);
    press(p);
    expect(document.querySelectorAll(".lt-ripple").length).toBe(0);
  });
});
