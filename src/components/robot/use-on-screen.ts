"use client";

import { useCallback, useRef, useState } from "react";

/**
 * True while the element the returned ref is attached to is on screen (or close to it).
 * A widget that runs a simulation and draws its own <Stage> uses this to stop the clock when scrolled away:
 *
 *   const [frame, onScreen] = useOnScreen();
 *   const sim = useRoverSim({ world, running: onScreen });
 *   return <div ref={frame}><Stage>...</Stage></div>;
 */
export function useOnScreen(): [(element: HTMLElement | null) => void, boolean] {
  const [visible, setVisible] = useState(true);
  const observer = useRef<IntersectionObserver | null>(null);
  const ref = useCallback((element: HTMLElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (!element || typeof IntersectionObserver === "undefined") return;
    observer.current = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting), { rootMargin: "120px" });
    observer.current.observe(element);
  }, []);
  return [ref, visible];
}
