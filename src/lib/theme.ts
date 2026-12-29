export type Theme = "light" | "dark";

/** Where the choice is kept. Nothing is kept until somebody chooses, and the site is light until then. */
export const THEME_KEY = "setpoint:theme";

/** What a phone's browser colours its own bar with: --bg of each theme in globals.css. */
const BAR: Record<Theme, string> = { light: "#ffffff", dark: "#0f1218" };

/** Runs in <head>, before the first paint, so that no page shows up in the wrong theme first. */
export const themeScript = `(function(){var d=document,t="light";try{if(localStorage.getItem("${THEME_KEY}")==="dark")t="dark"}catch(e){}d.documentElement.dataset.theme=t;var m=d.createElement("meta");m.name="theme-color";m.content=t==="dark"?"${BAR.dark}":"${BAR.light}";d.head.appendChild(m)})()`;

export function currentTheme(): Theme {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

function savedTheme(): Theme {
  try {
    return localStorage.getItem(THEME_KEY) === "dark" ? "dark" : "light";
  } catch {
    // Storage blocked: the page keeps the theme it has.
    return currentTheme();
  }
}

function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  if (root.dataset.theme !== theme) {
    // Everything changes at once. Without this, whatever fades its colour on hover would lag behind the rest.
    root.dataset.themeSwitch = "";
    root.dataset.theme = theme;
    requestAnimationFrame(() => requestAnimationFrame(() => delete root.dataset.themeSwitch));
  }
  let bar = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!bar) {
    bar = document.createElement("meta");
    bar.name = "theme-color";
    document.head.append(bar);
  }
  bar.content = BAR[theme];
}

/** Changes the theme and remembers it in this browser. */
export function chooseTheme(theme: Theme): void {
  applyTheme(theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage blocked: the choice lasts for this page only.
  }
}

/** Calls back whenever the page's theme changes, whoever changed it. */
export function watchTheme(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

/** Keeps this page in the saved theme when it is chosen in another tab, or while the browser held the page in its history. */
export function followSavedTheme(): () => void {
  const follow = () => applyTheme(savedTheme());
  const onStorage = (event: StorageEvent) => {
    if (event.key === THEME_KEY || event.key === null) follow();
  };
  const onShow = (event: PageTransitionEvent) => {
    if (event.persisted) follow();
  };
  follow();
  window.addEventListener("storage", onStorage);
  window.addEventListener("pageshow", onShow);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener("pageshow", onShow);
  };
}
