const lag = 0.1,
  full = 15;

// Integrate both angular speed and displacement between switching edges.
// Keeping the edges, rather than sampling the voltage at 30 fps, avoids aliasing.
function step(speed: number, angle: number, on: boolean, dt: number) {
  const target = on ? full : 0;
  const next = target + (speed - target) * Math.exp(-dt / lag);
  return { speed: next, angle: angle + target * dt + lag * (speed - next) };
}

function train(stages: number[][], duty: number) {
  const edges = [];
  let state = { speed: 0, angle: 0 };
  for (const [start, end, hz] of stages) {
    for (let i = 0; i < (end - start) * hz; i++) {
      for (const on of [true, false]) {
        const t = start + (i + (on ? 0 : duty)) / hz;
        const until = start + (i + (on ? duty : 1)) / hz;
        edges.push({ t, until, on, hz, ...state });
        state = step(state.speed, state.angle, on, until - t);
      }
    }
  }
  return edges;
}
type Edge = ReturnType<typeof train>[number];
function at(edge: Edge, t: number) {
  return step(edge.speed, edge.angle, edge.on, t - edge.t);
}
const sweep = train(
  [
    [0, 7, 2],
    [7, 11, 10],
    [11, 23, 250],
  ],
  0.5,
);

export function scope(frame: number) {
  const t = (frame - 270) / 30,
    left = t - 1.5;
  // Overwrite the previous sweep in place so a 10 Hz trace never strobes.
  const cursor = t % 1.5;
  let bandWidth = 0;
  let voltage = "",
    speed = "";
  let now = sweep[0];
  for (const e of sweep) {
    if (e.until <= left) continue;
    if (e.t > t) break;
    now = e;
    const a = Math.max(left, e.t),
      b = Math.min(t, e.until);
    const origin = 1.5 * Math.floor((a + 1e-9) / 1.5);
    const x = (s: number) => Math.round(850 * (s - origin) * 10) / 10;
    const pen = x(a) === 0 ? "M" : "L";
    // Above pixel resolution show the occupied range as a band.
    if (e.hz >= 250) bandWidth += 850 * (b - a);
    else
      voltage +=
        (voltage ? pen : "M") + x(a) + " " + (e.on ? 0 : 180) + "H" + x(b);
    const n = Math.ceil((b - a) * 100);
    for (let j = 0; j <= n; j++) {
      const s = n ? a + ((b - a) * j) / n : a;
      speed +=
        (speed && !(!j && pen === "M") ? "L" : "M") +
        x(s) +
        " " +
        (180 - 12 * at(e, s).speed).toFixed(2);
    }
  }
  const band = 850 * cursor - bandWidth;
  return {
    cursor: 850 * cursor,
    voltage,
    trace: speed,
    band,
    bandWidth,
    hz: now.hz,
    ...at(now, t),
  };
}

export function circuit(frame: number) {
  const on = Math.min(1, Math.max(0, (frame - 171) / 30));
  const powered = step(0, 0, true, on);
  return step(
    powered.speed,
    powered.angle,
    false,
    Math.max(0, (frame - 201) / 30),
  );
}

// Exact periodic solution at the beginning of the on interval.
export function comparison(duty: number, frames: number) {
  const period = 1 / 250,
    pulse = period * duty;
  const initial =
    (full * (1 - Math.exp(-pulse / lag)) * Math.exp(-(period - pulse) / lag)) /
    (1 - Math.exp(-period / lag));
  const t = frames / 30,
    cycles = Math.floor(t / period),
    phase = t - cycles * period;
  const powered = step(
    initial,
    cycles * full * pulse,
    true,
    Math.min(phase, pulse),
  );
  return step(powered.speed, powered.angle, false, Math.max(0, phase - pulse));
}
