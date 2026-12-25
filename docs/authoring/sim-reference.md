# Simulation reference: the larger pieces of `@/lib/sim`

`docs/authoring/lesson-authoring.md` section 6 covers the rover, the world, the arm and the controllers. This page
covers the rest of the simulation core: ten files of plain TypeScript in `src/lib/sim/`, the four of chapter 9's
arm bench (section 10) and the three of chapter 11's rover with an arm (section 12). Check it before you write
a filter, a planner or a particle filter yourself.

| File | What is in it |
| --- | --- |
| `filters.ts` | Moving average and median, exponential smoothing, hysteresis, rate limit, complementary filter, time delay, histogram. |
| `actuators.ts` | PWM, a geared DC motor on its torque-speed line, a hobby servo. |
| `sensors.ts` | Ultrasonic cone with echoes that miss, lidar scans with glass, light sensors. |
| `grid.ts` | Grid maps, BFS, Dijkstra, greedy and A* that advance one cell at a time, path clean-up, pure pursuit. |
| `localization.ts` | Odometry from encoder counts, belief bars in a corridor, a particle filter, two-guess fusion and a 1-D Kalman filter. |
| `fsm.ts` | A state machine written as data. |
| `runner.ts` | Runs without a screen: one rover, a fleet of them, random rooms. |
| `coverage.ts` | How much of a room's floor a rover has been over, where it could go at all, and when it counts as stuck. |
| `rooms.ts` | Rooms for a robot vacuum, made from a seed: boxes, stools and the top of a staircase. |
| `known-map.ts` | What a robot can be told about a room: a pose on open floor drawn at random, and the scan from any pose. |
| `bench-arm.ts`, `grasp.ts`, `bench-sim.ts`, `bench-programs.ts` | Chapter 9's arm beside a table: its geometry, what holds an item, the bench as it runs, and the chapter's programs. |
| `stations.ts`, `rover-arm.ts`, `buildings.ts` | Chapter 11's arm on a rover: where it can work, the two running together, and buildings to deliver in, made from a seed. |

Chapter 10's corridors, driver and small network are in a folder of their own, `src/lib/learn/` (section 11).

Import everything from `@/lib/sim`, except the arm bench's four files and `rover-arm.ts`, which are imported by their own names. Every export has a one-line comment in the source with its units.

## Conventions

- **Units.** Metres, seconds, radians. Torque in N·m, voltage in V, current in A. Wheel commands are fractions from −1 to 1.
- **Frames.** x to the right, y up, angles counter-clockwise from the x axis. A `Pose` is `{ x, y, theta }`.
  Beam angles and bearings are measured from the robot's nose, positive to the left.
- **Grids.** A `Cell` is `{ col, row }`. Column 0, row 0 is the lower-left cell, so rows count up the screen like y does.
  Per-cell arrays are indexed `row * cols + col`; use `cellIndex`.
- **Random numbers.** Anything random takes an `rng` from `createRng(seed)`. The same seed replays the same run. Keep one
  `rng` per demo in `useConst` and make a new one on reset.
- **Moving obstacles.** The functions here read a world as it is written. If an obstacle has a `motion` script, pass
  `worldAt(world, t)` to `compileWorld`, `lidarWorld`, `gridFromWorld` or `planPath` to work on the room as it stands at
  time `t`. `simulate` and `fleet` need nothing extra: the rover moves the obstacles itself.
- **Obstacles that turn up later.** `appears: 3` on an obstacle puts it in the room at 3 s. A `Rover` meets it from then
  on: its sensors, its bumper and its body. `isThere(obstacle, t)` says whether it is there yet, `worldAt(world, t)`
  leaves out what is not, and `standing(world)` is the room as it was drawn up, without any of them.
- **No React, no DOM.** These files also run on the server and in a web worker.
- **Speed.** The hot loops (particle filter, grid search, `rayRange`) allocate nothing per step. On a laptop a full
  particle-filter cycle with 2,000 particles and 16 beams takes about 2 ms, and Dijkstra over a 200 × 200 grid about 6 ms.

### What the examples assume

Each example is the body of a client component. They share this setup. Names such as `windowSize`, `duty` or `algorithm`
are React state driven by sliders and buttons.

```tsx
import { useConst, useFrame, useRedraw } from "@/components/stage";
import { type Vec2, angleDiff } from "@/lib/math/vec";
import { type World, Rover, room } from "@/lib/sim"; // plus the names each example uses

const WORLD: World = {
  bounds: room(3, 2),
  obstacles: [{ kind: "wall", a: { x: 0.5, y: -1 }, b: { x: 0.5, y: 0 }, glass: true }],
  start: { x: -1, y: 0, theta: 0 },
};
const GOAL: Vec2 = { x: 1.2, y: 0.6 };

// Inside the component:
const rover = useConst(() => new Rover(WORLD));
const redraw = useRedraw();
```

## 1. `filters.ts`: cleaning up a signal

| Export | What it does |
| --- | --- |
| `mean`, `median`, `stdDev` | Statistics of a list of numbers. An empty list gives 0. |
| `movingAverage(values, window)`, `movingMedian(values, window)` | Filter a whole list at once. Entry i uses the last `window` values up to and including i. |
| `MovingAverage(window)`, `MovingMedian(window)` | Running versions. `push(x)` returns the new value. Also `value`, `count`, `reset()`. Assign to `window` to resize; the newest samples are kept. |
| `expSmooth(previous, sample, alpha)` | One step of exponential smoothing: move a fraction `alpha` of the way to the sample. |
| `smoothingAlpha(tau, dt)` | The `alpha` that gives a time constant of `tau` seconds when samples arrive every `dt` seconds. |
| `exponentialSmoothing(values, alpha)` | Exponential smoothing of a whole list. |
| `ExpSmoother(alpha)` | Running version: `push(x)`, `value`, `reset()`. `alpha` can be changed while running. |
| `Hysteresis(low, high, initial?)` | A switch with two thresholds. `update(x)` returns the state. `flips` counts the changes, `low` and `high` can be dragged while running. |
| `rateLimit(previous, target, maxRate, dt)`, `RateLimiter(maxRate, initial?)` | Follow a target without changing faster than `maxRate` units per second. The class has `step(target, dt)` and `value`. |
| `complementary(angle, gyroRate, absoluteAngle, alpha, dt)` | One step of a complementary filter. `alpha` near 1 trusts the gyro. |
| `ComplementaryFilter(tau?, initial?)` | Running version: `update(gyroRate, absoluteAngle, dt)` returns the angle. `tau` (default 0.5 s) is the crossover time. |
| `Delay(seconds, initial?)` | `step(value, dt)` returns what the input was `seconds` ago. `seconds` can be changed while running. |
| `histogram(values, min, max, bins)` | Counts per bin, ready to draw: `{ counts, edges, binWidth, total, below, above, peak }`. |

Readings pile into a histogram, an average and a median fight one wild reading, and a late sensor:

```tsx
const rng = useConst(() => createRng(3));
const average = useConst(() => new MovingAverage(windowSize));
const middle = useConst(() => new MovingMedian(windowSize));
const lag = useConst(() => new Delay(delaySeconds));
const readings = useConst<number[]>(() => []);
const view = useConst<{ bars: Histogram | null }>(() => ({ bars: null }));

useFrame((dt) => {
  average.window = windowSize; // the slider; the newest samples are kept
  middle.window = windowSize;
  const wild = rng.next() < 0.02 ? 1 : 0; // now and then, one wild reading
  const reading = 1.2 + rng.gauss(0.03) + wild;
  readings.push(reading);
  if (readings.length > 600) readings.shift();
  average.push(reading); // average.value jumps when the wild one arrives
  middle.push(reading); // middle.value does not
  view.bars = histogram(readings, 1.0, 1.4, 24); // bars.counts to draw, bars.peak to scale them

  lag.seconds = delaySeconds; // another slider
  const stale = lag.step(rover.line()[1], dt); // what a controller sees when its sensor is late
  redraw();
});
```

Notes:

- A moving average of N samples lags by about N / 2 samples. That lag is the cost the "smooth costs delay" demo shows.
- `Delay` returns its first input (or `initial`) until `seconds` have passed, then interpolates between stored samples.
- `ComplementaryFilter` starts from the absolute angle on its first call unless you pass `initial`. At ±180° it corrects
  the short way round. Its `angle` is not wrapped (it keeps counting past 180° so a plot has no jumps); pass it through `wrapAngle` for a heading.
- `Hysteresis` with `low` equal to `high` is a plain threshold: use that for the flickering "before" case.

## 2. `actuators.ts`: pulses, motors, gears, servos

| Export | What it does |
| --- | --- |
| `pwmSample(duty, frequency, t)` | Level of the pulse train at time `t`: 1 or 0. |
| `pwmAverage(duty, frequency, t0, t1)` | Exact average level between two times. Use it for what one pixel shows when zoomed out. |
| `pwmRipple(duty, frequency, tau)` | `{ min, max, mean }` of a slow device (time constant `tau`) driven by the pulses, once settled. |
| `GearmotorParams` | `{ ratedVoltage, motorStallTorque, motorNoLoadSpeed, stallCurrent, gearRatio, gearEfficiency }`. The `motor...` fields describe the bare motor. |
| `DEFAULT_GEARMOTOR` | The yellow 1:48 kit gearmotor at 6 V: about 200 rpm free, 0.078 N·m stall at the output, 1.5 A stalled. |
| `motorTorque(params, voltage, speed)` | Torque at the output shaft at a given output speed: the torque-speed line. |
| `stallTorque(params, voltage?)`, `noLoadSpeed(params, voltage?)` | The two ends of that line, at the output shaft. |
| `motorCurrent(params, voltage, speed)`, `motorPower(params, voltage, speed)` | Current drawn and mechanical power out. |
| `operatingPoint(params, voltage, loadTorque)` | Where the motor settles against a steady load: `{ speed, torque, stalled, current, power }`. |
| `ServoParams`, `DEFAULT_SERVO` | A 9 g micro servo: 0.18 N·m stall, 10.5 rad/s free, 90° each way. |
| `Servo(params?, angle?)` | A position loop around a motor. `setTarget(angle)`, `step(dt, externalTorque?)`, then read `angle`, `velocity`, `drive`, `torque`. |

A servo the learner can push, and the numbers behind the motor demos:

```tsx
const servo = useConst(() => new Servo());

useFrame((dt) => {
  servo.setTarget(targetAngle); // the slider
  // A finger on the horn, modelled as a spring between the two (N·m per rad). Zero when nobody is touching.
  const push = dragging ? 0.8 * angleDiff(fingerAngle, servo.angle) : 0;
  servo.step(dt, push);
  redraw(); // draw servo.angle; servo.torque is how hard it is pushing back
});

// A weight on a spool: where the motor settles, and the line it settles on.
const volts = 6 * duty;
const load = mass * 9.81 * 0.01; // kg × g × spool radius = N·m
const point = operatingPoint(DEFAULT_GEARMOTOR, volts, load); // point.speed, point.torque, point.stalled
const line = [{ x: 0, y: stallTorque(DEFAULT_GEARMOTOR, volts) }, { x: noLoadSpeed(DEFAULT_GEARMOTOR, volts), y: 0 }];
// A geared cart on a ramp: the push from two motors at the cart's current speed.
const geared = { ...DEFAULT_GEARMOTOR, gearRatio: 100 };
const force = (2 * motorTorque(geared, 6, 0.3 / 0.033)) / 0.033; // N, at 0.3 m/s on 33 mm wheels
// Pulses: the level at one instant, and the average over the time one pixel covers.
const level = pwmSample(duty, 50, 0.123);
const blurred = pwmAverage(duty, 50, 0.12, 0.13);
```

Notes:

- Every motor function answers for the **output shaft**, after the gearbox. Raising `gearRatio` raises the stall torque
  and lowers the free speed by the same factor; `gearEfficiency` takes its share off the torque only.
- Voltage scales the whole line: half the voltage gives half the stall torque and half the free speed. To drive the
  motor with PWM, use `voltage = duty × ratedVoltage`.
- Past the no-load speed `motorTorque` is negative. That is the motor braking, and it is what limits a cart rolling downhill.
- `control.ts` already exports a different `Motor` (a first-order speed lag) and `MotorParams`. The names here are
  `GearmotorParams` and `DEFAULT_GEARMOTOR` so the two do not clash.
- `Servo.step` is stable at any frame time. `externalTorque` is positive counter-clockwise. The servo holds against a
  push up to `stallTorque`, then gives way.

## 3. `sensors.ts`: ultrasonic, lidar, light

| Export | What it does |
| --- | --- |
| `castRay(cw, origin, angle, maxRange)` | One ray with the details: `{ hit, distance, point, normal, incidence, bounce }`. |
| `packWorld(cw)`, `rayRange(rw, x, y, angle, maxRange)` | The same distance as `raycast`, with no allocation. For loops that cast thousands of rays. |
| `insideSolid(rw, x, y)`, `clearanceAt(rw, x, y)` | Is a point inside an obstacle or outside the room; distance from a point to the nearest surface. |
| `UltrasonicParams`, `DEFAULT_ULTRASONIC` | HC-SR04 figures: 2 cm to 4 m, a 30° cone, 31 rays. |
| `ultrasonic(cw, sensorPose, params?, rng?, soft?)` | One reading: `{ echo, distance, point, rays }`. `rays` is every ray of the cone, for drawing; each says whether it `returned` or was `absorbed`. |
| `softWorld(world)` | The obstacles marked `soft: true`, compiled alone, or null when there are none. Pass it to `ultrasonic` as `soft` and they swallow the sound. |
| `lidarWorld(world, ignore?)` | The world as a lidar sees it: a compiled copy without the obstacles marked `glass: true`. |
| `beamAngles(count, fov?)` | Beam directions relative to the nose, in the same order as `Rover.scan`. |
| `lidarScan(cw, pose, options?)` | One sweep: `{ angles, ranges, points, hits }`. Options: `count` (90), `fov` (full circle), `maxRange` (4 m), `noise`, `rng`. |
| `scanPoints(pose, angles, ranges, maxRange?)` | Turn ranges into world points as seen from any pose, for example a believed pose. |
| `Light`, `lightAt(lights, point, cap?)` | Lamps `{ x, y, intensity }` and the brightness at a point: intensity / distance², capped at `cap` (1). |
| `LightSensor`, `DEFAULT_LIGHT_SENSORS`, `lightSensors(pose, lights, offsets?, cap?)` | Readings of sensors mounted on the robot. The default pair is front-left then front-right, turned out 30°. |

A lidar that misses glass, an ultrasonic sensor on the nose, and a light-seeking vehicle:

```tsx
const LAMPS = [{ x: 1, y: 0.5, intensity: 0.4 }];
const solid = useConst(() => compileWorld(WORLD)); // what the rover bumps into
const seen = useConst(() => lidarWorld(WORLD)); // the same room without the obstacles marked glass: true
const view = useConst<{ scan: LidarScan | null; ping: UltrasonicReading | null }>(() => ({ scan: null, ping: null }));

useFrame((dt) => {
  view.scan = lidarScan(seen, rover.pose, { count: 120, maxRange: 3 }); // scan.points to draw, scan.ranges for maths
  const nose = robotToWorld(rover.pose, { x: rover.params.bodyRadius, y: 0 });
  view.ping = ultrasonic(solid, { x: nose.x, y: nose.y, theta: rover.pose.theta }); // ping.echo, ping.distance, ping.rays
  const [left, right] = lightSensors(rover.pose, LAMPS);
  rover.setWheels(0.15 + 2 * right, 0.15 + 2 * left); // crossed wires: it turns toward the lamp
  rover.step(dt);
  redraw();
});
```

Notes:

- **Glass.** Mark an obstacle `glass: true` in the world data. The rover still collides with it and `Rover.range()`
  still sees it. `Rover.scan()` does not (the scanner is a lidar), and neither does `lidarScan` on a `lidarWorld`.
  Compile both worlds once, not per frame.
- **Soft things.** Mark an obstacle `soft: true` (a cushion, a curtain). The rover still collides with it, and a
  lidar and the plain ray sensor see it. A sonar hears nothing from it and nothing through it. `WorldScene` draws it
  as a cushion.
- **The rover's own distance sensor.** `Rover.range()` is a single ray by default: fresh and exact on every call,
  which is what chapters 1 to 3 assume. Four `RoverParams` change that, and a scene sets them under `rover`:
  `rangeModel: "sonar"` (the cone above, at most `rangeMax` and at least 2 cm, so a wall met at a slant or a soft
  thing reads `rangeMax`); `rangeRate` in Hz (a new reading that often, held in between; 0 is every step);
  `rangeLatency` in seconds (each reading describes the world that long ago); and
  `rangeOutliers: { short, dropout }`, the chance per new reading of a false short one (0.03 to 0.30 m) or of a
  missed echo (`rangeMax`). With any of the last three set, two calls between readings return the same number, and
  the outliers repeat exactly for a seed. `scripts/test-rover.mjs` pins all of it.
- **Ultrasonic echoes.** Sound reflects like a ball off a wall. A ray counts only if it meets the surface within
  `maxIncidence` (5°) of square-on. With the default cone a flat wall stops answering once it is turned about 20°
  away, and the reading jumps to `maxRange` with `echo` false. A round post answers whenever its centre is inside the
  cone and nothing stands in front of it, however thin it is. The corner of a box pointing at the sensor does not answer.
  Each ray carries `returned` and `bounce` so you can draw the sound leaving.
- The ultrasonic reading is the nearest surface that answers anywhere in the cone, so a post off to one side can hide the wall behind it.
- Noise is added only when you pass an `rng`.
- `lightAt` is capped so a sensor on top of a lamp does not read infinity. Choose intensities so readings across your room span roughly 0.05 to 1.

## 4. `grid.ts`: maps, search, following a path

| Export | What it does |
| --- | --- |
| `Grid`, `Cell` | `{ cols, rows, cell, origin, blocked, cost? }` and `{ col, row }`. `cell` is the side of a square in metres, `origin` its lower-left corner. |
| `createGrid(cols, rows, cell?, origin?)` | An empty grid. |
| `cellIndex`, `cellOf(grid, point)`, `centreOf(grid, col, row)`, `inBounds` | Convert between cells, array positions and world points. |
| `isBlocked`, `setBlocked(grid, col, row, blocked?)`, `setCost(grid, col, row, cost)` | Read and paint cells. Off the grid counts as blocked. Cost 1 is plain floor; mud might be 5. |
| `gridFromWorld(world, cell)` | Rasterise a world: a cell is blocked if any obstacle touches it. Leaves out obstacles that turn up later (`appears`): a map shows the room as it was drawn up. |
| `mapRows(world, cell)` | The same grid as text, the top row first: `"#"` blocked, `"."` free. It is `task.map` in the code lab and the map `<GridSearch>` searches. |
| `inflate(grid, radius, walls?)` | A new grid with obstacles grown by the robot's radius, so the robot can be planned as a point. |
| `nearestFree(grid, from)` | The free cell nearest to a cell that may be blocked. |
| `createSearch(grid, start, goal, options)` | A search you advance yourself. Options: `algorithm` (`"bfs"`, `"dijkstra"`, `"greedy"`, `"astar"`), `diagonal`, `heuristic`. |
| `Search` | `step()`, `run(maxSteps?)`, `found`, `done`, `expanded`, `status`, `order`, `cameFrom`, `gScore`, `open`, `closed`, `path()`, `pathTo(col, row)`. |
| `findPath(grid, start, goal, options?)` | Run a search to the end and return the cells, or null. A* by default. |
| `lineOfSight(grid, a, b)`, `traceLine(grid, from, to, visit)` | Is the straight line between two cells clear; visit every cell a line between two world points crosses. |
| `simplifyPath(grid, cells)` | Remove the staircase: keep only the cells where the path must turn. |
| `pathIsClear(grid, cells)`, `pathCost(grid, cells)` | Has the plan expired after the map changed; cost of a path as the search counts it. |
| `pathToWorld(grid, cells)`, `pathLength(points)` | Cell centres as world points; length in metres. |
| `planPath(world, from, to, options?)` | All of the above in one call: grid, inflate, A*, simplify. Returns way-points in metres, or null. |
| `purePursuit(pose, path, lookahead, { tolerance?, from? })` | Where to steer next: `{ target, curvature, bearing, speed, remaining, progress, done }`. |
| `pursuitTwist(pursuit, maxSpeed, maxTurn?)` | That result as `{ v, w }` for `rover.setTwist`. |

A search that spreads four cells per frame, then a rover that follows the result:

```tsx
const grid = useConst(() => inflate(gridFromWorld(WORLD, 0.1), rover.params.bodyRadius));
const start = cellOf(grid, WORLD.start);
const goal = cellOf(grid, GOAL);
const plan = useConst(() => ({ search: createSearch(grid, start, goal, { algorithm }), route: [] as Vec2[], from: 0 }));

useFrame((dt) => {
  if (plan.search.run(4).found && plan.route.length === 0) {
    // four cells a frame, until the goal is reached
    plan.route = pathToWorld(grid, simplifyPath(grid, plan.search.path() ?? []));
  }
  if (plan.route.length > 0) {
    const pursuit = purePursuit(rover.pose, plan.route, 0.15, { from: plan.from });
    plan.from = pursuit.progress;
    const { v, w } = pursuitTwist(pursuit, 0.3);
    rover.setTwist(v, w);
    rover.step(dt);
  }
  redraw();
});

// In a <CanvasLayer>, colour each cell by plan.search.status[cellIndex(grid, col, row)]: 0 unseen, 1 frontier, 2 checked.
// plan.search.expanded is the "cells checked" count.
const paint = (point: Vec2, mud: boolean) => {
  const c = cellOf(grid, point);
  if (mud) setCost(grid, c.col, c.row, 5);
  else setBlocked(grid, c.col, c.row);
  plan.search = createSearch(grid, start, goal, { algorithm }); // the map changed: search again
  plan.route = [];
  plan.from = 0;
};
```

Notes:

- **Blocked start or goal.** The search finishes at once with `found` false and `path()` null. So does a goal that cannot be reached. Show "no path" from `search.done && !search.found`.
- **Start equals goal.** The path is that one cell.
- **Draw from `status`, not from `open` and `closed`.** Those two build a new array on every read; `status` and `order` are the live typed arrays.
- **What each algorithm counts.** BFS counts moves and ignores `cost`. Dijkstra and A* count distance times the price of the
  cell entered, in cell widths (`gScore`). Greedy follows the heuristic only and is not shortest. A* is shortest with
  the default heuristic (manhattan, or octile with `diagonal`). If you force `manhattan` together with `diagonal` it over-estimates and A* may return a longer path, which is a demo in itself.
- **Diagonals never cut a corner.** A diagonal step is allowed only when both cells beside it are free.
- **Rasterising is conservative.** A cell is blocked if anything touches it, and `inflate` uses the true disc-to-square
  distance. A gap has to be wider than the robot by one to three cells before a path goes through it: for the 0.18 m
  rover that is 0.25 to 0.30 m on 5 cm cells and 0.30 to 0.40 m on 10 cm cells, depending on where the gap falls on the
  grid. Use small cells where a tight gap matters. For "widen the robot until the path vanishes", call `inflate` again
  with the new radius and search the result.
- **After the map changes** call `pathIsClear(grid, cells)`. If it is false, make a new search from the robot's current cell.
- **Pure pursuit.** Pass the returned `progress` back as `from` on the next call. Without it a path that crosses
  itself can be followed out of order. A lookahead of 0.1 to 0.25 m suits the reference rover. `pursuitTwist` turns on
  the spot when the target is more than 60° off the nose, and slows near the end. On an out-and-back path the rover
  turns for home about one lookahead before the far end.
- `planPath` defaults: 5 cm cells, radius = body radius + 4 cm, diagonal steps, simplified. If the start or goal is too close to a wall it uses the nearest free cell.

## 5. `localization.ts`: where am I

| Export | What it does |
| --- | --- |
| `ticksToDistance(ticks, params?)` | Encoder counts to metres rolled. |
| `odometryStep(pose, dTicksLeft, dTicksRight, params?)` | The new believed pose after both wheels turn by some counts. It uses the exact arc, so on a rover with no slip the only error is the size of one count. |
| `uniformBelief(n)`, `normalise(belief)` | Equal bars over n places; scale bars to add up to 1 (all zeros becomes uniform). |
| `senseUpdate(belief, map, sawDoor, pHit?, pMiss?)` | The "sense" button: multiply each bar by how well the place matches the reading (0.6 and 0.2), then normalise. |
| `moveUpdate(belief, steps, pExact?, pOvershoot?, pUndershoot?, cyclic?)` | The "move" button: shift the bars and blur them (0.8, 0.1, 0.1). The corridor wraps round unless `cyclic` is false. |
| `entropy(belief)` | How unsure the bars are, in bits: 0 when certain, log2(n) when flat. |
| `Particles` | `{ n, x, y, theta, weight }`, each a `Float32Array`. Draw straight from the arrays. |
| `createParticles(n, world, rng, options?)` | A cloud over the whole free floor, or around a pose with `{ around, spread, headingSpread }`. |
| `predict(particles, v, w, dt, noise, rng)` | Move every particle as commanded, each with its own error. `noise` is `{ drive, turn, position, heading }`. |
| `weigh(particles, cw, measuredRanges, beamAngles, maxRange, sigma)` | Score every particle against a scan. Returns the best fit, 0 to 1. |
| `effectiveSampleSize(particles)` | How many particles still carry weight: n when equal, 1 when one has it all. |
| `resample(particles, rng, inject?)` | Copy the heavy particles, drop the light ones. `inject: { fraction, world }` scatters a few fresh ones. |
| `estimate(particles)` | Weighted mean pose plus `spread`, the typical distance of a particle from it in metres. |
| `Gaussian`, `gaussianPdf(x, mean, variance)` | A guess `{ mean, variance }` and its bell curve, for drawing. |
| `fuseGaussians(a, b)` | Two guesses combined. The sharper one counts for more; the result is sharper than either. |
| `kalmanPredict(state, motion, motionVariance)`, `kalmanUpdate(state, measurement, measurementVariance)` | A 1-D Kalman filter in two steps. `kalmanUpdate` also returns the `gain`. |

The predict, weigh, resample cycle, with dead reckoning and the corridor of doors below it:

```tsx
const cw = useConst(() => compileWorld(WORLD));
const rng = useConst(() => createRng(11));
const cloud = useConst(() => createParticles(2000, cw, rng)); // spread over the whole floor
const angles = useConst(() => beamAngles(16));
const filter = useConst(() => ({ frame: 0, guess: estimate(cloud) }));

useFrame((dt) => {
  rover.step(dt); // the learner is driving it
  const { v, w } = wheelsToTwist(rover.left, rover.right, rover.params.wheelBase);
  predict(cloud, v, w, dt, { drive: 0.2, turn: 0.2, position: 0.02, heading: 0.05 }, rng); // every frame
  if (filter.frame++ % 6 === 0) {
    // the lidar reports ten times a second
    weigh(cloud, cw, rover.scan(16, 3), angles, 3, 0.1);
    filter.guess = estimate(cloud); // read the guess here, before resampling
    if (effectiveSampleSize(cloud) < cloud.n / 2) resample(cloud, rng, { fraction: 0.05, world: cw });
  }
  redraw(); // draw cloud.x[i], cloud.y[i] in a <CanvasLayer>, and filter.guess as a ghost rover
});

// Dead reckoning beside the true rover.
const believed = useConst(() => ({ pose: { ...WORLD.start }, ticks: rover.encoders() }));
const afterStep = () => {
  const [left, right] = rover.encoders();
  believed.pose = odometryStep(believed.pose, left - believed.ticks[0], right - believed.ticks[1], rover.params);
  believed.ticks = [left, right];
};
// The corridor of doors: two buttons.
const DOORS = [true, false, false, true, true, false, false, false];
let belief = uniformBelief(DOORS.length);
const onSense = (sawDoor: boolean) => (belief = senseUpdate(belief, DOORS, sawDoor, 0.6, 0.2));
const onMove = () => (belief = moveUpdate(belief, 1, 0.8, 0.1, 0.1));
const both = fuseGaussians({ mean: 2.0, variance: 0.04 }, { mean: 2.3, variance: 0.01 });
```

Notes:

- **Settings that work.** The numbers above (2,000 particles, 16 beams, weigh every sixth frame, `sigma` 0.1 m, 5% injection)
  find the rover from a flat start and recover it after a kidnap in a 3 m by 2 m room with a few obstacles, to within
  about 2 cm, in every seed tried. Tracking from a known start works with 300 particles.
- **Kidnapping needs injection.** To pick the rover up and drop it, set `rover.pose` and keep the loop running. With
  `inject` the cloud finds it again in a few seconds. Without `inject` it usually stays lost, which is the "before" case.
- **Read `estimate` after `weigh` and before `resample`.** Freshly injected particles sit anywhere in the room with equal
  weight and pull the mean until the next `weigh`.
- **Use the same beams for the robot and the filter.** `rover.scan(count, maxRange)` and `beamAngles(count)` line up. `weigh` casts
  `n × beams` rays, so beam count is the main cost: 16 is plenty.
- **`sigma`** is how far off a beam may be and still count as a match, in metres. Smaller is sharper and more brittle. Keep it
  at or above the sensor noise; 0.05 to 0.15 is the useful span.
- **`MotionNoise`** figures are the error after one second, so the result does not depend on the frame rate. `position` and
  `heading` keep the cloud alive while the robot stands still.
- **Edge cases.** If every weight comes out zero the weights fall back to equal. `fuseGaussians` with a zero variance returns
  that guess exactly, and with two zero variances the midpoint. `spread` near the room size means "no idea"; a few centimetres means locked on.
- `weigh` compares against the world you pass. Pass a `lidarWorld` if the map the robot was given should lack the glass.
- For "walls double under drift": draw `scanPoints(believed.pose, scan.angles, scan.ranges, maxRange)` into a `createGrid` map.
  `traceLine` marks the cells each beam passed through as free.

## 6. `fsm.ts`: a state machine as data

| Export | What it does |
| --- | --- |
| `Transition` | One arrow: `{ from, to, when(ctx, timeInState), label? }`. `from` is a state, a list of states, or `"*"`. |
| `MachineDef` | `{ states, transitions }`. Arrows are in priority order. |
| `createMachine(def, initial, { maxHistory? })` | A running machine: `state`, `timeInState`, `time`, `history`, `step(ctx, dt)`, `reset(state?)`. |
| `TransitionRecord` | One line of `history`: `{ t, from, to, label, index }`. |
| `transitionsFrom(def, state)` | The arrows that leave a state. None means a dead end. |

A robot vacuum whose boxes light up as it runs:

```tsx
type State = "explore" | "backUp" | "turn";
const VACUUM: MachineDef<State, Rover> = {
  states: ["explore", "backUp", "turn"],
  transitions: [
    { from: "explore", to: "backUp", when: (rover) => rover.bumper, label: "bumped" },
    { from: "backUp", to: "turn", when: (_, timeInState) => timeInState > 0.4, label: "backed off" },
    { from: "turn", to: "explore", when: (_, timeInState) => timeInState > 0.7, label: "turned" },
  ],
};

const machine = useConst(() => createMachine(VACUUM, "explore"));

useFrame((dt) => {
  machine.step(rover, dt); // takes at most one arrow
  if (machine.state === "explore") rover.setWheels(0.7, 0.7);
  else if (machine.state === "backUp") rover.setWheels(-0.5, -0.5);
  else rover.setWheels(-0.5, 0.5);
  rover.step(dt);
  redraw();
});
// machine.state lights the active box. The last entry of machine.history has the arrow's `index` and the time `t` it fired.
```

Notes:

- The machine only decides. What the robot does in each state is your code, as above.
- One `step` takes at most one arrow: the first in the list that leaves the current state and whose `when` is true.
  A `"*"` arrow placed first is an override, for example "lifted off the floor".
- `step` adds `dt` to the clocks before testing, so `timeInState > 0.4` fires on the first frame past 0.4 s.
- To let the learner find a missing arrow, build the definition from state: filter `transitions` and call `createMachine`
  again. `transitionsFrom(def, state).length === 0` finds a state with no way out.
- `createMachine` throws if an arrow names a state that is not in `states`, so a typing mistake shows up at once.
- `history` keeps the newest 500 arrows by default.

## 7. `runner.ts`: runs without a screen

| Export | What it does |
| --- | --- |
| `Controller` | `(robot, t, dt) => void`. Called once per step before the robot moves. It reads sensors and sets the wheels. |
| `simulate(world, controller, options)` | One whole run, as fast as the computer allows. Returns `{ frames, reached, collisions, time, success, pose, distance }`. |
| `SimulateOptions` | `duration` (required), `dt` (1/60), `params`, `noise`, `seed` (1), `sampleEvery` (1), `stopWhen`, `success`. |
| `fleet(count, world, controller, options)` | `count` runs; copy i uses seed `seed + i`. Returns `{ runs, summary }`. |
| `FleetOptions` | Everything in `SimulateOptions`, plus `jitter: { wheelBias?, maxWheelSpeed? }` and `vary(i, rng)`. |
| `FleetSummary` | `{ count, successes, successRate, meanFinal, spread, meanTime, collided }`. |
| `pathFollower(path, { lookahead?, speed?, maxTurn? })` | A controller that drives along way-points with pure pursuit and stops at the end. |
| `randomRoom(rng, options?)` | A random room with boxes, posts, a start and a goal with id `"goal"`. Every room can be solved. |

Twenty rovers with slightly different motors, and a hundred rooms. A fleet runs in one go when a button is pressed; the frame loop only plays it back:

```tsx
const squareByClock: Controller = (robot, t) => {
  if (t % 3.1 < 2) robot.setWheels(0.6, 0.6);
  else robot.setWheels(-0.2, 0.2);
};
const show = useConst(() => ({ twenty: null as FleetResult | null, clock: 0 }));

// "Release 20 rovers": the same program, motors that differ by about 1%.
const release = () => {
  show.twenty = fleet(20, WORLD, squareByClock, { duration: 12.4, sampleEvery: 6, seed, jitter: { wheelBias: 0.01 } });
  show.clock = 0;
};

useFrame((dt) => {
  if (!show.twenty) return;
  show.clock += dt;
  const k = Math.floor(show.clock * 10); // frames were kept every 6 steps of 1/60 s: ten per second
  // Draw every rover at run.frames[Math.min(k, run.frames.length - 1)].pose, and its trail from the frames before it.
  redraw();
});
// show.twenty.summary.spread is how far apart they ended, in metres.

// "Launch 100 rooms": each copy gets its own room and its own fresh controller.
const launch = () =>
  fleet(100, WORLD, () => {}, {
    duration: 60,
    sampleEvery: 0,
    seed,
    vary: (i, rng) => {
      const world = randomRoom(rng, { obstacles: 6 });
      const route = planPath(world, world.start, world.goals![0]) ?? [];
      return { world, controller: pathFollower(route) };
    },
  }); // .summary.successRate, .summary.collided
```

Notes:

- **Repeatable.** The same world, controller, options and seed give the same result every time. Change `seed` to get different luck.
- **Stopping and success.** By default a run ends when every goal in the world has been reached, and succeeds if the world
  has at least one goal and all were reached. A world with no goals runs for the full `duration` and is not a success; pass
  `success` (and `stopWhen` if needed) to define your own test, for example "ended within 10 cm of the start".
- **Frames.** `sampleEvery: 1` keeps every step, 6 keeps ten per second at the default `dt`, 0 keeps only the last frame.
  Use 0 or a large number for big fleets. The first and last frames are always there.
- **Controllers with memory.** A controller that remembers things between steps (a PID, a state machine) must not be shared
  across copies. Return a fresh one from `vary`. `pathFollower` is the exception: it starts over at `t === 0`.
- **`jitter`** gives each copy its own build: `wheelBias: 0.01` is a wheel mismatch of about 1%, `maxWheelSpeed: 0.05` a top
  speed about 5% either way. For anything else use `vary(i, rng)` and return `{ world, controller, params, noise }`. Use the `rng` it hands you, not your own.
- **To look at one copy in detail** run the fleet again with `sampleEvery: 1` and read `runs[i]`. One caution: recording a
  frame reads the sensors, and with `noise.range` or `noise.line` set that uses up random numbers. With those two on, a run repeats exactly only at the same `sampleEvery`.
- **Cost.** A fleet blocks the page while it runs. On a laptop, twenty rovers for 12 s take about 6 ms, and a hundred random
  rooms planned and driven take about 60 ms. Keep one click under roughly 100 ms, or split the fleet over several frames by
  calling `fleet` in batches of 10 with seeds `seed`, `seed + 10` and so on.
- **`randomRoom`** defaults: 3 m by 2 m, 5 obstacles, goal radius 0.15 m. A room is kept only if A* finds a route with the
  rover's body plus 4 cm to spare. The same `rng` state gives the same room.

## 8. `coverage.ts` and `rooms.ts`: floor covered, stuck, and rooms with stairs

These are what the code lab's `coverage`, `never-stuck` and `no-falls` checks and its room generator are made of
(`docs/authoring/codelab.md`, "Coverage, getting stuck, and floor that ends"). Use them directly in a demo that has
no code lab: a vacuum that paints the floor it has cleaned, a counter of stuck rovers.

Two additions to the world go with them. A `World` can have `drops`: `Drop[]`, each `{ x, y, w, h, label? }` with
`x` and `y` the centre of an upright rectangle where the floor ends. And a `Goal` can have `faint` (a checkpoint the
code lab draws as a thin ring) and `after` (seconds: the goal counts only from then on).

| Export | What it does |
| --- | --- |
| `Drop`, `World.drops` | Floor that ends. Nothing solid: rays and the bumper do not notice it. |
| `dropDistance(drop, p)` | Metres from a point to a drop's edge: 0 on the edge, negative inside. |
| `dropAt(world, p)` | The drop a point is over, or `null`. |
| `reflectanceAt(world, p)` | As before, and now 0 over a drop, with the same soft edge as tape (the sensor's spot, 6 mm). So `rover.line()` reads 0 where the floor has ended. |
| `COVER_CELL` | 0.05: the side of a coverage cell, m. |
| `coverGrid(world, radius?, cell?)` | The floor as a grid. Returns a `CoverGrid`. `radius` defaults to the standard rover's 0.09 m. |
| `CoverGrid` | `{ cell, cols, rows, minX, minY, radius, reachable, count, free, floor }`. `reachable[row * cols + col]` is 1 for a cell whose centre the rover's centre can get to from the world's start; `count` is how many there are. `free` counts the cells the rover could stand on, reachable or not. `floor` is 1 for every cell of plain floor, up to the walls. Row 0 is the bottom row. |
| `Coverage` | `new Coverage(grid)`, then `visit(x, y, t?)` with the rover's centre on each step. `covered[i]` is 1 once cell i has been within `radius` of the centre, `when[i]` the time given to `visit` when that happened, `count` how many are covered, `fraction` the share of the reachable cells. `visit` returns true when it covered something new. |
| `firstStuck(x, y, dt, window, minMove)` | The first `window`-second stretch in which the centre never got `minMove` metres from where the stretch began: `{ from, at }` in seconds, or `null`. `x` and `y` are the centre at each step. |
| `vacuumRoom(seed)` | The room a seed makes: a `World` with one or two boxes, one or two stools, one drop labelled "Stairs" and a goal `dock` under the start. `null` if the seed makes no room, which no seed from 1 to 1,000 does. |
| `VACUUM_ROOM` | The numbers the generator draws from: room sizes, the sizes of the box and the stairs, how far apart furniture stands. |
| `stoolLegs(x, y)` | The four legs of a stool centred there: circles of radius 0.02 m at the corners of a 0.19 m square, each labelled "Stool". 15 cm between two legs; the rover is 18 cm wide. |

```tsx
import { Coverage, coverGrid, dropAt, firstStuck, vacuumRoom } from "@/lib/sim";

const world = useConst(() => vacuumRoom(12)!);
const rover = useConst(() => new Rover(world));
const cover = useConst(() => new Coverage(coverGrid(world)));
const path = useConst(() => ({ x: [] as number[], y: [] as number[] }));
const run = useConst(() => ({ t: 0, fell: false }));

useFrame((dt) => {
  if (run.fell) return;
  // ... set the wheels from the rover's sensors ...
  rover.step(dt);
  run.t += dt;
  cover.visit(rover.pose.x, rover.pose.y, run.t);
  path.x.push(rover.pose.x);
  path.y.push(rover.pose.y);
  if (dropAt(world, rover.pose)) run.fell = true; // the rover itself does not stop at an edge: this is the caller's job
  redraw();
});

const percent = Math.floor(cover.fraction * 100);
const stuck = firstStuck(path.x, path.y, 1 / 60, 20, 0.05); // { from, at } or null
```

**Things to know.**

- **Reachable is not the same as floor.** The rover's centre cannot come within its body's radius of a wall, so the
  outer 9 cm of every room is not reachable and a vacuum that has been everywhere it can go is at 100%. `floor` is
  the mask to paint with: paint a `floor` cell once the rover's centre has been within `radius` of it and the green
  reaches the skirting board. The code lab does exactly this (`src/components/codelab/cover.ts`): the number counts
  `reachable`, the tint shows `floor`.
- **The flood fill starts at `world.start`**, or at the nearest free cell within four cells of it, so a start parked
  against a wall still counts. A room with no reachable cell has `count` 0 and `Coverage.fraction` 1.
- **A cell is covered by its centre.** `visit` skips a call when the centre has moved less than 5 mm since the last
  one, so calling it on every step of a parked rover costs nothing.
- **Sizes.** A 2.6 by 2.0 m room is 52 by 40 cells, 1,391 of them reachable in the course's practice room. Building
  its grid takes about 0.6 ms, the 60,000 visits of a ten-minute run at 100 steps a second about 2 ms in all,
  `firstStuck` over that run under 1 ms, and `vacuumRoom` about 0.6 ms a room.
- **`firstStuck` reads the furthest the rover got**, not where it stood when the window closed. A rover that
  shuffles over 3 cm for 20 s is stuck although it never stops; one that drives a lap and comes back is not. It
  needs more than `window / dt` samples to say anything, and it stops at the first stuck stretch.
- **Nothing in the simulator stops a rover at a drop.** `Rover.step` drives on over it. The code lab's session ends
  the run when `dropAt(world, pose)` is first true; a demo has to do the same.
- **`vacuumRoom` rounds to the millimetre**, keeps furniture 30 cm apart and 35 cm from the start, puts the stairs
  at least 60 cm from the dock and 35 cm from any furniture, and keeps a room only if 97% of the cells the rover
  could stand on are reachable. About half the rooms have a second box and about half have two stools. The code
  lab's pool of rooms (`ROOM_SEEDS` in `src/lib/python/scenes.ts`) is the 55 of seeds 1 to 80 on which the course's
  reference vacuum passes five times out of five.

`scripts/test-deciding.mjs` holds these numbers, with the chapter's programs run on top of them.

## 9. `known-map.ts`: a pose drawn at random, and the scan from any pose

What `task.random_pose()` and `task.scan_at(pose)` in the code lab are made of. Use them in a demo that needs many
scans of a room nobody is standing in: scoring a cloud of guesses, a heat map of how well each place explains a scan.

| Export | What it does |
| --- | --- |
| `OPEN_CLEARANCE` | 0.15: how far a drawn pose keeps its centre from walls, objects and drops, m. |
| `OpenFloor` | `new OpenFloor(world, clearance?)`, then `pose(rng)` draws a pose evenly over the open floor, heading -π to π, or `null` in a room with none; `isOpen(x, y)` tests a place. |
| `MapScanner` | `new MapScanner(world, beams, maxRange)`, then `scanAt(x, y, theta, out)` fills `out` with the distances `Rover.scan` would give there without noise. 0 everywhere from inside something or outside the walls. Leaves out glass, moving obstacles and those that turn up later. |
| `streamFor(seed, purpose)` | An `Rng` for one use in a run, apart from the simulator's own noise: `streamFor(7, "start")`. Drawing from it moves nothing else. |

```ts
import { MapScanner, OpenFloor, streamFor } from "@/lib/sim";

const floor = new OpenFloor(world);
const map = new MapScanner(world, 36, 2);
const guess = floor.pose(streamFor(3, "guesses"));
const readings = new Float64Array(36);
if (guess) map.scanAt(guess.x, guess.y, guess.theta, readings);
```

- **Exact, not a table.** It agrees with `Rover.scan` to 1e-9 m, and in a room of a dozen objects 120,000 scans of 36
  beams take about 0.2 s in Node. Pack a room once and keep the `MapScanner`; making one compiles the world.

A box that lands in front of the rover at 3 s, met by its range sensor and not on its map:

```ts
import { Rover, mapRows } from "@/lib/sim";

const box = { kind: "rect", x: 0.4, y: 0, w: 0.2, h: 0.2, label: "Box", appears: 3 } as const;
const rover = new Rover({ ...world, obstacles: [...world.obstacles, box] });
while (rover.time < 3.1) rover.step(0.01);
rover.range(); // the box
mapRows(rover.world, 0.1); // the room without it
```

- **On the rover.** A box that comes down where the rover stands pushes it out to the nearest free place in the same
  step, and counts as a touch.

Three smaller things chapter 7's labs brought to the rover and its drivers:

- **`rover.carry(to)`** lifts the rover and sets it down at a pose. The encoders do not count the move, the gyro's
  heading jumps by the change of heading (the shorter way round), the wheels are at rest, and time goes on.
- **`rover.senses`** is `null`, and the noise on a sensor reading comes from the rover's one random stream, in the order
  things happen. Give it an `Rng` of its own (`rover.senses = streamFor(seed, "senses")`) when a program that reads more
  often must not change how the wheels slip.
- **`createBehaviour({ type: "wander", ..., turn: "random", backOff: 0.3 }, loopRate, rng)`** is lesson 6.3's wander: it turns
  left or right at random at 2 rad/s for 0.8 to 2.4 s and until the way is clear, and backs up at 0.2 m/s for `backOff` s
  after a bump. The turns come from the `rng` you pass, so give each run its own.

`scripts/test-where-am-i.mjs` holds these.

## 10. `bench-arm.ts`, `grasp.ts`, `bench-sim.ts` and `bench-programs.ts`: the arm bench

One arm in three places: `<ArmExplorer>` and `<GripLab>` draw it, and the code lab steps it for a learner's Python.
Metres from the shoulder, x to the right and y up; the shoulder's angle from level, the elbow's from the line of the
upper arm. "The hand" is the wrist. `scripts/test-bench-arm.mjs` and `scripts/test-bench-sim.mjs` pin the numbers.

| File | What to take from it |
| --- | --- |
| `bench-arm.ts` | `BENCH_ARM` (links, limits, 2 rad/s, efforts, the table, the gripper), `ITEMS` (sizes, weights, friction), `bench(input)` (a bench from its name, or from `{ base, start, pad, items, holding }`), `handOf(q)`, `elbowOf(q)`, `solveHand(point, elbow)`, `contacts(bench, q)`, `jointMove(from, to)`, `straightMove(from, to, elbow, speed)`, `jointSpeedsFor(q, velocity)`, `effortsFor(q, weight)`. No clock of its own. |
| `grasp.ts` | `grasp({ kind, height, squeeze, mu })`: `"held"`, `"slid"`, `"squirted"` or `"missed"`, with the tilt and the cone it was decided by. `holdingHeights(kind, mu)`, `squeezeNeeded(kind, mu)`. |
| `bench-sim.ts` | `BenchSim`: the bench running. Contacts, items that are gripped, fall, roll and land, a joint that gives way, the feeder. |
| `bench-programs.ts` | `armRun(sim)` and `sortItems(sim, run)`: 9.2 to 9.6's programs in TypeScript, for a page that plays one back without Python. |

```ts
import { BenchSim } from "@/lib/sim/bench-sim";
import { armRun, sortItems } from "@/lib/sim/bench-programs";

const sim = new BenchSim("sorting-bench", { feed: { seed: 1 } });
const frames = [];
sortItems(sim, armRun(sim, { onStep: (now) => frames.push(now.frame()) }));
sim.sorted; // 10
sim.t; // 62.7
```

- **`BenchSim`** takes `setJoints(q)` and `grip(closed)`, moves in `step(dt)`, and answers `q`, `tip()`, `arrived()`,
  `holding()`, `look()` and `bins()`. `events` is everything that happened, in order: what the console says
  (`"note"`), contacts, joints that gave way, items gripped, squirted and landed. `frame()` is one moment to draw.
- **The code lab's Python takes the same steps.** `scripts/test-arm-lab.mjs` runs 9.3's moves, 9.4's, 9.5's picks and
  9.6's sorts in both and compares every step. One call differs: a move to where the arm already is takes no time in
  Python and one step of 0.01 s in `armRun`. No program of the chapter makes one.
- **In the code lab** `BenchModel` (`src/lib/python/arm-bench.ts`) steps a `BenchSim` and records it. The calls of
  `arm` go to an `ArmDriver` (`arm-driver.ts`), which knows nothing of a bench: an arm on something else implements the
  same nine members.

## 11. `src/lib/learn`: a corridor, a driver and a small network

What `<TeachRecorder>` runs on: chapter 10's corridors driven round with only the steering to decide, a modelled
person who drives them, and a network that learns to steer from the driving. Plain TypeScript with no React, on the
rover and the scanner of `@/lib/sim`. `scripts/test-teach.mjs` pins every number the lessons quote, and
`scripts/study-teach.mjs` prints the ranges for other seeds and other drivers. Import each file by its own name.

| File | What to take from it |
| --- | --- |
| `route.ts` | A line to drive, made of straights and bends: `makeRoute(start, pieces)`, `routePoint(route, s)`, `onRoute(route, point)` (how far along, how far to the left), `routeBend(route, s)`, `reverseRoute(route)`. |
| `corridors.ts` | `corridorOf(scene, way)`: the room, its middle line and its scanner noise. |
| `corridor.ts` | `CorridorDrive`: a rover driven at 0.25 m/s. `look()` gives the five readings, `steer(turn)`, `step()`, and `outcome()` says `"round"`, `"touched"` or `"late"`. `varied(corridor, seed)` is a world a little different from the clean one. |
| `network.ts` | Five readings, 16 units, one turn: 113 knobs. `teach(rows)` trains one, `Trainer` does it a few passes at a time, `askNetwork(knobs, readings)` gives its turn. |
| `driver.ts` | `Driver`, with `SAMPLE`'s habits or other people's: reaction time, firmness, wobble, a line of their own, keys. |
| `session.ts` | `LapSession` (laps driven, examples written, touches set back), `TakeoverSession` (the network drives, somebody takes the wheel), `runNetwork(knobs, start, frames)` (one run of a test). |
| `tests.ts`, `project.ts`, `report.ts` | Tests as data and the starts they mean; the project's test, practice and pass rule; how a report is judged. |
| `jobs.ts` | The long work as generators, a slice at a time, for a page: drive the laps, train, run a test. `finish(job)` runs one to its end in a script. |
| `notebook.ts`, `drive-link.ts` | A learner's recordings, networks and results as text for this browser's storage; one run as a link. |

```ts
import { corridorOf } from "@/lib/learn/corridors";
import { teach } from "@/lib/learn/network";
import { runNetwork, sampleLaps } from "@/lib/learn/session";
import { gotRound, startsOf } from "@/lib/learn/tests";

const laps = sampleLaps(corridorOf("corridor-loop"), 3, 1); // three laps by the sample driver, seed 1
laps.examples.count; // 1157
const { knobs } = teach(laps.examples.rows);
const runs = startsOf("corridor-loop", { label: "30 starts", starts: 30 }).map((start) => runNetwork(knobs, start));
runs.filter((run) => run.outcome === "round").length; // 25
```

**The corridors** are scenes like any other (`src/lib/python/course-scenes.ts`), with their middle lines beside them in
`CORRIDOR_ROUTES`. Both are 0.4 m wide everywhere, so a rover in the middle has 11 cm on each side.

| Scene | The room | Middle line | A lap |
| --- | --- | --- | --- |
| `corridor-loop` | 2.0 × 1.4 m with a block 1.2 × 0.6 m in its middle | 4.857 m, four left-hand bends of radius 0.2 m | 19.3 s |
| `corridor-l` | 2.4 × 1.8 m, an L-shaped block and a filled corner | 6.285 m, five left-hand bends and one right-hand | 24.8 s |

The `-clockwise` twins are the same rooms with the rover facing the other way.

- **What the network sees** is five beams of the scanner's 36: right, 40° right, ahead, 40° left and left, each at most
  1 m, 20 times a second. The readings are rounded to 0.1 mm and the turns to 0.001 rad/s, and the network squashes with
  its own hyperbolic tangent, made of plain arithmetic: that is why it learns the same knobs in every browser.
- **A varied world** (`VARIED`): every wall moved by up to 2 cm, scanner noise of 2 cm instead of 1, 3 readings in 100
  lost, all of them scaled by one factor from 0.97 to 1.03, wheel slip of 2%, a motor lag of 0.03 to 0.10 s, in half the
  worlds readings that come 0.05 s late, and about once in four seconds a skid that turns the rover by up to 30°.
- **The pull** (`PULL`): in a `LapSession` for a person the rover turns by itself at about 0.2 rad/s, for about 0.4 s one
  way and then another. The examples do not say so. The sample driver has none.
- **A network belongs to its examples.** Changing anything that changes an example (the noise, the driver's habits, the
  rounding) changes every count in the lessons: run the study before and after, and correct
  `docs/authoring/learning-labs.md`.

## 12. `stations.ts`, `rover-arm.ts` and `buildings.ts`: the arm on a rover, and buildings to deliver in

What chapter 11's rover with an arm is made of. The arm is the bench's own (`BenchSim`, section 10): its joints, grasp,
contacts and efforts are the same code, with the table replaced by whatever the rover has parked beside. How the code
lab uses it is in `codelab.md`, "The rover with an arm".

| File | What to take from it |
| --- | --- |
| `stations.ts` | `Station` (`{ id: "shelf" \| "table", dock }`), `DOCKING` (how near counts as docked, and where the station and the package are, seen from the shoulder), `parkedAt(station, pose)` and `nearestDock(stations, pose)` (`{ station, off, turn, edge, docked }`), `dockProblem(parked)` (a sentence, or `null` when docked), `acrossFrom(pose, point)` and `placeAcross(pose, x, along)` (the room as the arm sees it, and back), `packageSpot(shelf)`. |
| `rover-arm.ts` | `new RoverArm(stations, pose)`, then `step(dt, pose)` after the rover's own step. `sim` is the `BenchSim` to give moves to; `docked`, `out`, `place` (where the package is), `at` (its place in the room), `look()`, `delivered`, `deliveredAt`. |
| `buildings.ts` | `building(seed)`: `{ world, stations, decor, surprise }`, or `null` for a seed that makes none, which no seed from 1 to 1,000 does. `BUILDING` has the numbers it draws from. `planned(grid, from, to)` is the route the course's own `astar` would take, `joined(grid, places)` whether a planner can get between places, `touchedThing(world, at)` the name of what a rover has run into. |

```ts
import { Rover, building } from "@/lib/sim";
import { RoverArm } from "@/lib/sim/rover-arm";

const { world, stations } = building(76)!;
const rover = new Rover(world);
const arm = new RoverArm(stations, rover.pose);
// each step:
rover.step(dt);
arm.step(dt, rover.pose);
if (arm.docked) arm.sim.setJoints([1.0, -1.2]); // reaches out to the rover's right
```

- **Nothing here stops the wheels or refuses the arm.** `out` and `docked` say what is so; the code lab's session
  (`RoverArmModel` in `src/lib/python/arm-rover.ts`) turns them into the locked wheels and `NotDocked`.
- **A building is laid out on the map's 10 cm squares.** Walls run between squares and docks sit in the middle of one, so
  what a planner sees on `task.map` is what is there, all but the one box that is on no map.
- **Fair by construction.** Doorways are 0.40 or 0.50 m wide, pieces keep 0.30 m apart, and a building is kept only when a
  route exists on a map grown by 10 cm from the start to the shelf and on to the table, with the unmapped box and
  without it.
- **How a rover comes to a dock is chosen, not left to chance**: always along the shelf's front, and from the side at the
  table in 32 buildings of 100 (`BUILDING.aside`). The lessons' causes of failure come from this. After a change, run
  `scripts/study-buildings.mjs --pool`.
- **Sizes.** A building takes about 3 ms to make.

`scripts/test-delivery.mjs` (`pnpm test:delivery`) holds these, with the chapter's programs run on top of them.

## Which call for which demo

Rows are from the "Interactive moments" table in `docs/research/course-recommendation.md`.

| Row | Demo | Start from |
| --- | --- | --- |
| 5 | Pulses that blur into half speed | `pwmSample`, `pwmAverage`, `pwmRipple` |
| 6 | Weight on a motor shaft | `operatingPoint`, `stallTorque`, `noLoadSpeed` |
| 7 | Pick a gear ratio, race up a ramp | `motorTorque` with a changed `gearRatio` |
| 8 | Push a servo and feel it push back | `Servo.step(dt, externalTorque)` |
| 10 | Release 20 rovers | `fleet` with `jitter` |
| 13 | Turn a wall until the echo misses | `ultrasonic` and its `rays` |
| 14 | Histogram and averaging window | `histogram`, `MovingAverage` |
| 15 | Lidar scan with a glass wall | `lidarWorld`, `lidarScan` |
| 16 | One wild reading | `MovingAverage` against `MovingMedian` |
| 17 | Gyro blended with accelerometer | `ComplementaryFilter` |
| 20 | Add delay until the controller fails | `Delay` between the sensor and the `Pid` |
| 24 | State machine that lights up | `createMachine`, `history`, `transitionsFrom` |
| 25 | Trap a simple robot | `createMachine` or a plain `Controller`, checked with `simulate` |
| 26 | Two thresholds | `Hysteresis` and its `flips` |
| 27 | Believed rover drifts away | `odometryStep` on a rover with `wheelSlip` |
| 28 | Corridor of doors | `senseUpdate`, `moveUpdate`, `entropy` |
| 29 | Kidnapped robot in a particle cloud | `predict`, `weigh`, `estimate`, `resample` with `inject` |
| 30 | One point in three frames | `scanPoints`, `robotToWorld`, `worldToRobot` |
| 31 | Two overlapping guesses | `fuseGaussians`, `gaussianPdf` |
| 32 | BFS and A* spreading | `createSearch`, `status`, `expanded` |
| 33 | Widen the robot until the path vanishes | `inflate`, `findPath` |
| 34 | Carpet and mud | `setCost` with `"dijkstra"` or `"astar"` |
| 35 | Drive to reveal a map, then add drift | `lidarScan`, `scanPoints`, `traceLine`, `odometryStep` |
| 36 | Drop a box on the path | `setBlocked`, `pathIsClear`, a new `createSearch` |
| 48 | 100 tiny rooms | `fleet` with `vary`, `randomRoom`, `planPath`, `pathFollower` |

## Checking the library

```
node --import ./scripts/ts-hooks.mjs scripts/test-sim.mjs
```

This runs the tests for the first seven files (about 10 seconds). Coverage, drops and the room generator are tested
in `scripts/test-deciding.mjs` (`pnpm test:deciding`, about 20 seconds, with Python). `scripts/ts-hooks.mjs` lets Node load the TypeScript
sources directly, including the `@/` imports. Run it after any change to `src/lib/sim/`.
