/**
 * The landing page's rover must never look clumsy: this drives it round its tour, and to a few hundred
 * places a visitor might send it, without a browser.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-hero.mjs
 */
import test from "node:test";
import assert from "node:assert/strict";

const { Rover, compileWorld, discCollides } = await import("@/lib/sim");
const { ARENA, ARRIVE, TOUR, createHeroDriver } = await import("@/components/site/hero-drive");

const DT = 1 / 60;

function mulberry(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

test("the tour goes round and round without touching anything", () => {
  const rover = new Rover(ARENA, { motorTau: 0.1 });
  const driver = createHeroDriver();
  let index = 0;
  let wait = 0;
  let legs = 0;
  let touches = 0;
  let slowest = 0;
  let started = 0;
  for (let i = 0; i < 600 / DT; i++) {
    const { distance } = driver.step(rover, TOUR[index], DT);
    if (rover.bumper) touches++;
    if (distance <= ARRIVE) {
      wait += DT;
      if (wait > 0.9) {
        wait = 0;
        slowest = Math.max(slowest, rover.time - started);
        started = rover.time;
        index = (index + 1) % TOUR.length;
        legs++;
      }
    }
  }
  assert.equal(touches, 0, "steps spent touching something");
  assert.ok(legs >= 60, `it kept going: ${legs} legs in 10 minutes`);
  assert.ok(slowest < 20, `no leg took long: slowest ${slowest.toFixed(1)} s`);
});

test("it reaches wherever a visitor sends it", () => {
  const cw = compileWorld(ARENA);
  const random = mulberry(7);
  const rover = new Rover(ARENA, { motorTau: 0.1 });
  const driver = createHeroDriver();
  const b = ARENA.bounds;
  let touches = 0;
  let late = 0;
  const sent = 300;
  for (let k = 0; k < sent; k++) {
    // The page keeps targets 14 cm clear of the walls and out of obstacles.
    let target;
    do {
      target = { x: b.minX + 0.14 + random() * (b.maxX - b.minX - 0.28), y: b.minY + 0.14 + random() * (b.maxY - b.minY - 0.28) };
    } while (discCollides(cw, target, rover.params.bodyRadius + 0.03));
    let arrived = false;
    for (let i = 0; i < 25 / DT; i++) {
      const { distance } = driver.step(rover, target, DT);
      if (rover.bumper) touches++;
      if (distance <= ARRIVE) {
        arrived = true;
        break;
      }
    }
    if (!arrived) late++;
  }
  console.log(`  ${sent} targets: ${late} not reached within 25 s, ${touches} steps touching`);
  assert.ok(late <= sent * 0.02, `${late} of ${sent} targets not reached`);
  assert.ok(touches <= sent * 2, `${touches} steps spent touching something`);
});
