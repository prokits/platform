"use client";

import { useEffect, useRef, useState } from "react";
import { Readout, Readouts, Stage, useTokens } from "@/components/stage";
import { Slider } from "@/components/ui/slider";
import { CLOSE_UP, FRAME_HEIGHT, FRAME_WIDTH, renderCameraFrame } from "./camera-frame";

/** Up to here the slider zooms in. The rest of its travel takes the shading away and leaves the numbers. */
const ZOOM_END = 0.72;
/** A pixel has to be drawn this many screen pixels wide before its number is printed on it. */
const DIGITS_FROM = 12;

const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));

/** The part of the frame in view at slider position `t`: it closes in on the close-up block and never leaves the frame. */
function viewAt(t: number): { x: number; y: number; width: number; height: number } {
  const width = FRAME_WIDTH * Math.pow(CLOSE_UP.cols / FRAME_WIDTH, clamp01(t / ZOOM_END));
  const k = 1 - (width - CLOSE_UP.cols) / (FRAME_WIDTH - CLOSE_UP.cols);
  return { x: CLOSE_UP.col * k, y: CLOSE_UP.row * k, width, height: (width * FRAME_HEIGHT) / FRAME_WIDTH };
}

let bitmap: HTMLCanvasElement | null = null;

/** The frame as a picture: every pixel painted with its own brightness, and nothing else. */
function frameBitmap(pixels: Uint8ClampedArray): HTMLCanvasElement {
  if (bitmap) return bitmap;
  const canvas = document.createElement("canvas");
  canvas.width = FRAME_WIDTH;
  canvas.height = FRAME_HEIGHT;
  const image = new ImageData(FRAME_WIDTH, FRAME_HEIGHT);
  for (let i = 0; i < pixels.length; i++) {
    image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = pixels[i];
    image.data[i * 4 + 3] = 255;
  }
  canvas.getContext("2d")?.putImageData(image, 0, 0);
  bitmap = canvas;
  return canvas;
}

function paint(canvas: HTMLCanvasElement, t: number): void {
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx || w === 0 || h === 0) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
  }
  const style = getComputedStyle(canvas);
  const panel = style.getPropertyValue("--panel").trim();
  const ink = style.getPropertyValue("--panel-ink").trim();
  const pixels = renderCameraFrame();
  const view = viewAt(t);
  const cell = w / view.width;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = panel;
  ctx.fillRect(0, 0, w, h);
  // Zoomed in, each pixel is a hard-edged square: that is what a pixel is.
  ctx.imageSmoothingEnabled = cell * dpr < 2;
  ctx.drawImage(frameBitmap(pixels), view.x, view.y, view.width, view.height, 0, 0, w, h);

  const digits = clamp01((cell - DIGITS_FROM) / 8);
  if (digits === 0) return;
  // How far the shading has gone: at 1 only the numbers are left, on the dark panel.
  const bare = clamp01((t - ZOOM_END) / (0.97 - ZOOM_END));
  const firstCol = Math.floor(view.x);
  const lastCol = Math.min(FRAME_WIDTH - 1, Math.ceil(view.x + view.width));
  const firstRow = Math.floor(view.y);
  const lastRow = Math.min(FRAME_HEIGHT - 1, Math.ceil(view.y + view.height));

  // A thin gap between pixels, so each square reads as one thing.
  ctx.globalAlpha = 0.28 * digits;
  for (let col = firstCol + 1; col <= lastCol; col++) ctx.fillRect((col - view.x) * cell - 0.5, 0, 1, h);
  for (let row = firstRow + 1; row <= lastRow; row++) ctx.fillRect(0, (row - view.y) * cell - 0.5, w, 1);
  ctx.globalAlpha = bare;
  ctx.fillRect(0, 0, w, h);

  ctx.font = `600 ${Math.min(16, Math.max(8, cell * 0.42)).toFixed(1)}px ${style.fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let row = firstRow; row <= lastRow; row++) {
    for (let col = firstCol; col <= lastCol; col++) {
      const value = pixels[row * FRAME_WIDTH + col];
      const x = (col - view.x + 0.5) * cell;
      const y = (row - view.y + 0.5) * cell + 0.5;
      // Dark figures on a bright pixel, light ones on a dark pixel; with the shading gone, all light.
      const light = value < 128 ? 1 : bare;
      if (light < 1) {
        ctx.globalAlpha = digits * (1 - light);
        ctx.fillStyle = panel;
        ctx.fillText(String(value), x, y);
      }
      if (light > 0) {
        ctx.globalAlpha = digits * light;
        ctx.fillStyle = ink;
        ctx.fillText(String(value), x, y);
      }
    }
  }
  ctx.globalAlpha = 1;
}

const count = new Intl.NumberFormat("en-US");

/**
 * One frame from the rover's camera, and a slider that takes it from picture to numbers: it closes in on the
 * edge of the dark patch until single pixels show, prints each pixel's brightness on it, then takes the
 * shading away. The picture and the numbers are the same array.
 */
export function PixelZoom() {
  const [t, setT] = useState(0);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { theme } = useTokens();

  useEffect(() => {
    const el = canvas.current;
    if (!el) return;
    paint(el, t);
    const observer = new ResizeObserver(() => paint(el, t));
    observer.observe(el);
    return () => observer.disconnect();
  }, [t, theme]);

  const view = viewAt(t);
  const cols = Math.round(view.width);
  const rows = Math.round(view.height);
  const numbersOnly = t >= 0.97;
  const closeUp = t >= ZOOM_END;

  return (
    <Stage
      title="Camera frame"
      status={numbersOnly ? { tone: "accent", text: "What the rover gets" } : null}
      aspect={FRAME_WIDTH / FRAME_HEIGHT}
      aspectMobile={FRAME_WIDTH / FRAME_HEIGHT}
      backdrop="panel"
      onReset={() => setT(0)}
      controlColumns={1}
      caption="Every number is the brightness of one pixel, from 0 for black to 255 for white."
      readouts={
        <Readouts>
          <Readout label="Pixels in view" value={`${cols} × ${rows}`} />
          <Readout label="Numbers in view" value={count.format(cols * rows)} tone="cyan" />
        </Readouts>
      }
      controls={
        <Slider
          label="Picture to numbers"
          value={t}
          onChange={setT}
          min={0}
          max={1}
          step={0.005}
          tone="cyan"
          format={(v) => (v <= 0.002 ? "Whole picture" : v >= 0.97 ? "Numbers only" : `${Math.round(FRAME_WIDTH / viewAt(v).width)}× closer`)}
        />
      }
    >
      <canvas
        ref={canvas}
        role="img"
        aria-label={
          closeUp
            ? "A block of 16 by 12 pixels from the same picture, each with its brightness printed on it. The top six rows read about 26, the seventh row about 178, and the bottom five rows about 228."
            : "A black-and-white picture from the rover's camera: the white mat with its printed dots, an oval dark patch on the floor ahead, and the dark rim of the arena meeting in a corner behind it."
        }
        className="absolute inset-0 size-full"
      />
    </Stage>
  );
}
