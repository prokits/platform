"use client";

import { useEffect, useRef } from "react";
import { useFrame, useRedraw } from "@/components/stage";
import { SIM_DT } from "../use-rover-sim";

/**
 * Call `step()` once per 1/100 s of real time while `active`, then redraw. Real time is collected from the
 * animation frames and spent in whole steps, so a bench gives the same numbers on a 60 Hz phone and a 144 Hz
 * laptop. A long stall is dropped, never caught up in a burst.
 */
export function useFixedStep(step: () => void, active = true): void {
  const redraw = useRedraw();
  const carry = useRef(0);
  const saved = useRef(step);
  useEffect(() => {
    saved.current = step;
  });
  useFrame((dt) => {
    carry.current += dt;
    let budget = 12;
    while (carry.current >= SIM_DT && budget > 0) {
      carry.current -= SIM_DT;
      budget -= 1;
      saved.current();
    }
    if (budget === 0) carry.current = 0;
    redraw();
  }, active);
}

export { SIM_DT };
