/**
 * Shake an element once, to say "not quite". It plays on the element as it stands, so nothing inside is remounted:
 * a question shaken by changing its `key` gives every option a new id, and the options lose their numbers and
 * their crossed-out look. The motion matches `--animate-shake` in globals.css.
 */
export function shake(element: HTMLElement | null): void {
  if (!element || typeof element.animate !== "function") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  element.animate(
    [
      { transform: "translateX(0)", offset: 0 },
      { transform: "translateX(-5px)", offset: 0.2 },
      { transform: "translateX(4px)", offset: 0.45 },
      { transform: "translateX(-2px)", offset: 0.7 },
      { transform: "translateX(0)", offset: 1 },
    ],
    { duration: 320, easing: "cubic-bezier(0.23, 1, 0.32, 1)" },
  );
}
