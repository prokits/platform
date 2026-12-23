"use client";

import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { type Tokens, useTokens } from "./use-tokens";
import { type WorldApi, useWorld } from "./world";

export type CanvasLayerProps = {
  /**
   * Draw one frame. The context is already scaled for the device pixel ratio and cleared,
   * so draw in CSS pixels and convert world coordinates with `world.x()`, `world.y()`, `world.s()`.
   * Take colours from `tokens`, never from literals.
   */
  draw: (ctx: CanvasRenderingContext2D, world: WorldApi, tokens: Tokens) => void;
};

/**
 * A canvas underneath the SVG of a <World>, for things with too many elements for SVG:
 * point clouds, occupancy grids, particle sets, heat maps. Redraws every time its parent renders.
 */
export function CanvasLayer({ draw }: CanvasLayerProps) {
  const world = useWorld();
  const tokens = useTokens();
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(world.width * dpr);
    const h = Math.round(world.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, world.width, world.height);
    draw(ctx, world, tokens);
  });

  if (!world.layers) return null;
  return createPortal(<canvas ref={ref} className="absolute inset-0 size-full" />, world.layers);
}
