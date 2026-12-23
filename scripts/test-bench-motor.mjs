/**
 * Checks that the bench motor (src/lib/sim/bench-motor.ts) gives every number chapter 2 quotes, and that the
 * Braitenberg vehicles of lesson 1.3 (src/components/robot/wiring-board/vehicle.ts) do what the lesson says.
 *
 *   node --import ./scripts/ts-hooks.mjs scripts/test-bench-motor.mjs
 *
 * Runs the real TypeScript sources. Nothing here is random, so a failure is repeatable.
 */
import test from "node:test";
import assert from "node:assert/strict";

const bench = await import("@/lib/sim/bench-motor");
const vehicles = await import("@/components/robot/wiring-board/vehicle");
const { BenchMotor, BenchServo, BENCH_MOTOR, BENCH_MOTOR_LOADED } = bench;

const DT = 0.01;

function near(actual, expected, tolerance, message = "") {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message} expected ${expected} ± ${tolerance}, got ${actual}`.trim());
}

/** Round the way a readout does. */
const shown = (value, decimals) => Number(value.toFixed(decimals));

/** Run a motor at a constant input in fixed steps and return it. */
function settle(params, input, seconds = 4) {
  const motor = new BenchMotor(params);
  for (let i = 0; i < Math.round(seconds / DT); i++) motor.step(input, DT);
  return motor;
}

/* ------------------------------------------------ speed ------------------------------------------------ */

test("6 V gives 15 rad/s, which is 0.495 m/s at the rim", () => {
  const motor = settle(BENCH_MOTOR, 6);
  near(motor.velocity, 15, 1e-9);
  near(bench.rimSpeed(motor.velocity), 0.495, 1e-9);
  near(bench.steadySpeed(BENCH_MOTOR, 6), 15, 1e-12);
});

test("half command: 3 V gives 7.5 rad/s (0.25 m/s), and 6.3 rad/s (0.21 m/s) with the package", () => {
  const empty = settle(BENCH_MOTOR, 3);
  const loaded = settle(BENCH_MOTOR_LOADED, 3);
  near(empty.velocity, 7.5, 1e-9);
  near(loaded.velocity, 2.5 * (3 - 0.485), 1e-9);
  assert.equal(shown(empty.velocity, 1), 7.5);
  assert.equal(shown(loaded.velocity, 1), 6.3);
  assert.equal(shown(bench.rimSpeed(empty.velocity), 2), 0.25);
  assert.equal(shown(bench.rimSpeed(loaded.velocity), 2), 0.21);
});

test("the package costs 1.21 rad/s, 0.04 m/s at the rim, at every command", () => {
  for (const volts of [1.5, 3, 4.5, 6]) {
    const cost = settle(BENCH_MOTOR, volts).velocity - settle(BENCH_MOTOR_LOADED, volts).velocity;
    near(cost, 1.2125, 1e-9, `at ${volts} V`);
    assert.equal(shown(bench.rimSpeed(cost), 2), 0.04);
  }
  // Full command with the package: 13.79 rad/s, 0.455 m/s at this wheel's rim. (The rover's payload preset quotes
  // 0.46 m/s because the rover's full speed is rounded to 0.50 m/s; the bench wheel's is 0.495 m/s.)
  near(bench.rimSpeed(settle(BENCH_MOTOR_LOADED, 6).velocity), 0.455, 0.0005);
});

test("a tired battery: 50% of 5.2, 6.0 and 6.4 V settles at 6.5, 7.5 and 8.0 rad/s", () => {
  for (const [supply, speed] of [[5.2, 6.5], [6.0, 7.5], [6.4, 8.0]]) near(settle({ ...BENCH_MOTOR, maxInput: supply }, 0.5 * supply).velocity, speed, 1e-9);
});

test("stiction: 0.3 V does nothing, 0.6 V is the least that starts it, and a turning motor keeps turning below that", () => {
  assert.equal(settle(BENCH_MOTOR, 0.3).velocity, 0);
  assert.equal(settle(BENCH_MOTOR, 0.3).position, 0);
  assert.equal(settle(BENCH_MOTOR, 0.59).velocity, 0);
  near(settle(BENCH_MOTOR, 0.6).velocity, 1.5, 1e-9);
  assert.equal(settle(BENCH_MOTOR, -0.3).velocity, 0);
  // With the package the net input is what counts: 0.485 V go to the load first.
  assert.equal(settle(BENCH_MOTOR_LOADED, 1.0).velocity, 0);
  near(settle(BENCH_MOTOR_LOADED, 1.1).velocity, 2.5 * (1.1 - 0.485), 1e-9);
  // Once turning it follows 2.5 rad/s per volt, even under 0.6 V.
  const motor = settle(BENCH_MOTOR, 3);
  for (let i = 0; i < 100; i++) motor.step(0.3, DT);
  near(motor.velocity, 0.75, 1e-6);
});

test("lag: 0.03 s speeding up and 0.01 s braking; 0.10 s and 0.02 s with the package", () => {
  for (const [params, tau, brake] of [[BENCH_MOTOR, 0.03, 0.01], [BENCH_MOTOR_LOADED, 0.1, 0.02]]) {
    const final = bench.steadySpeed(params, 3);
    const motor = new BenchMotor(params);
    motor.step(3, tau);
    near(motor.velocity / final, 1 - Math.exp(-1), 1e-9, "one time constant up");
    const spinning = settle(params, 3);
    spinning.step(0, brake);
    near(spinning.velocity / final, Math.exp(-1), 1e-9, "one time constant down");
    // The same on the widget's 0.01 s grid: the first sample at or past 63% is the time constant.
    const stepped = new BenchMotor(params);
    let t63 = 0;
    for (let i = 1; i <= 100 && t63 === 0; i++) {
      stepped.step(3, DT);
      if (stepped.velocity >= final * (1 - Math.exp(-1)) - 1e-9) t63 = i * DT;
    }
    near(t63, tau, 1e-9);
  }
});

test("exact integration: the result does not depend on how time is cut into steps", () => {
  for (const params of [BENCH_MOTOR, BENCH_MOTOR_LOADED]) {
    const one = new BenchMotor(params);
    one.step(4, 0.5);
    const many = new BenchMotor(params);
    for (let i = 0; i < 50; i++) many.step(4, 0.01);
    const odd = new BenchMotor(params);
    for (let i = 0; i < 200; i++) odd.step(4, 0.0025);
    near(many.velocity, one.velocity, 1e-9);
    near(many.position, one.position, 1e-9);
    near(odd.position, one.position, 1e-9);
  }
  // Reversing passes through a stop, where friction gets its say: -0.3 V cannot restart it.
  const motor = settle(BENCH_MOTOR, 3);
  motor.step(-0.3, 1);
  assert.equal(motor.velocity, 0);
  const back = settle(BENCH_MOTOR, 3);
  back.step(-3, 1);
  near(back.velocity, -7.5, 1e-9);
});

test("the timed program's numbers: 2 s at half command, then stop", () => {
  // Rim distance for robot.wheels(0.5, 0.5); sleep(2); robot.stop() on one wheel: 0.495 m empty, 0.40 m loaded.
  const distance = (params) => {
    const motor = new BenchMotor(params);
    for (let i = 0; i < 200; i++) motor.step(3, DT);
    for (let i = 0; i < 100; i++) motor.step(0, DT);
    return bench.rimSpeed(motor.position);
  };
  assert.equal(shown(distance(BENCH_MOTOR), 2), 0.49);
  near(distance(BENCH_MOTOR), 0.495 - 0.2475 * (0.03 - 0.01), 1e-6);
  assert.equal(shown(distance(BENCH_MOTOR_LOADED), 2), 0.4);
});

/* ------------------------------------------------ load ------------------------------------------------ */

test("torque and speed: speed = 2.5 V - 150 torque, from 15 rad/s free to a stall at 0.10 N·m", () => {
  for (const volts of [3, 4.5, 6]) {
    for (const torque of [0, 0.01, 0.025, 0.04]) {
      const point = bench.benchOperatingPoint(volts, torque);
      near(point.speed, 2.5 * volts - 150 * torque, 1e-9, `${volts} V, ${torque} N·m`);
      assert.equal(point.stalled, false);
    }
  }
  near(bench.benchOperatingPoint(6, 0).speed, 15, 1e-12);
  near(bench.benchOperatingPoint(6, 0.05).speed, 7.5, 1e-9);
  assert.equal(bench.benchOperatingPoint(6, 0.1).stalled, true);
  assert.equal(bench.benchOperatingPoint(6, 0.1).speed, 0);
  // Half the voltage halves both ends of the line.
  near(bench.benchOperatingPoint(3, 0).speed, 7.5, 1e-12);
  assert.equal(bench.benchOperatingPoint(3, 0.05).stalled, true);
  assert.equal(bench.benchOperatingPoint(3, 0.049).stalled, false);
});

test("the 2 cm spool: every 10 g costs the same speed, and it stalls at about 510 g", () => {
  near(bench.stallMass(6), 0.1 / (9.81 * 0.02) * 1000, 1e-9);
  assert.equal(Math.round(bench.stallMass(6) / 10) * 10, 510);
  assert.equal(bench.liftPoint(6, 500).stalled, false);
  assert.equal(bench.liftPoint(6, 510).stalled, true);
  assert.equal(bench.liftPoint(6, 600).speed, 0);
  const drop = 150 * 0.01 * 9.81 * 0.02;
  for (let grams = 0; grams < 500; grams += 10) near(bench.liftPoint(6, grams).speed - bench.liftPoint(6, grams + 10).speed, drop, 1e-9, `${grams} g`);
  near(bench.liftPoint(6, 0).liftSpeed, 0.3, 1e-12);
  near(bench.liftPoint(6, 250).loadTorque, 0.04905, 1e-9);
  near(bench.liftPoint(6, 250).liftSpeed, (15 - 150 * 0.04905) * 0.02, 1e-9);
  // Less voltage, a lower parallel line and an earlier stall.
  assert.equal(Math.round(bench.stallMass(3)), 255);
  near(bench.liftPoint(3, 100).speed, 7.5 - 150 * 0.01962, 1e-9);
});

/* ------------------------------------------------ servo ------------------------------------------------ */

test("the servo pushes 0.5 V per degree of error, up to 6 V", () => {
  assert.equal(bench.servoEffort(120, 110), 5);
  assert.equal(bench.servoEffort(90, 70), 6);
  assert.equal(bench.servoEffort(90, 78), 6);
  assert.equal(bench.servoEffort(90, 80), 5);
  assert.equal(bench.servoEffort(90, 100), -5);
  assert.equal(bench.servoEffort(90, 180), -6);
  assert.equal(bench.servoEffort(90, 90), 0);
});

test("held 20° below the setpoint the horn stays put and the motor pushes with all it has", () => {
  const servo = new BenchServo(90);
  servo.hold(70);
  for (let i = 0; i < 50; i++) servo.step(DT);
  assert.equal(servo.angle, 70);
  assert.equal(servo.effort, 6);
  near(servo.torque, 0.1, 1e-12);
  servo.hold(84);
  near(servo.effort, 3, 1e-9);
  near(servo.torque, 0.05, 1e-9);
});

test("released 30° away it overshoots by 2° to 5° and settles within 0.5 s", () => {
  for (const away of [30, -30]) {
    const response = bench.servoRelease(away, 90);
    assert.ok(response.overshoot >= 2 && response.overshoot <= 5, `overshoot ${response.overshoot}° from ${away}°`);
    assert.ok(response.settleTime !== null && response.settleTime <= 0.5, `settles at ${response.settleTime} s`);
    near(response.samples.at(-1).angle, 90, 0.01);
  }
  // Any release the widget allows stays inside the same window, and so does a jump of the setpoint.
  for (const away of [20, 45, 60, 90]) {
    const response = bench.servoRelease(away, 90);
    assert.ok(response.overshoot >= 2 && response.overshoot <= 5, `overshoot ${response.overshoot}° from ${away}°`);
    assert.ok(response.settleTime !== null && response.settleTime <= 0.5);
  }
});

test("the servo is the same on any step size and stops at its end stops", () => {
  const coarse = bench.servoRelease(30, 90, { dt: 0.01 });
  const fine = bench.servoRelease(30, 90, { dt: 0.001 });
  near(coarse.samples[20].angle, fine.samples[200].angle, 0.05);
  const servo = new BenchServo(90);
  servo.hold(400);
  assert.equal(servo.angle, 180);
  servo.setpoint = 200;
  near(servo.setpoint, 180, 1e-9);
});

/* ------------------------------------------------ lesson 1.3 ------------------------------------------------ */

const lamp = (x, y) => ({ x, y, intensity: vehicles.LAMP_INTENSITY });

test("wiring: the two rules and the two wirings", () => {
  near(vehicles.motorCommand(false, 0), 0.2, 1e-12);
  near(vehicles.motorCommand(false, 1), 0.7, 1e-12);
  near(vehicles.motorCommand(true, 0), 0.6, 1e-12);
  near(vehicles.motorCommand(true, 1), 0.1, 1e-9);
  near(vehicles.commandsFor("2a", [0.8, 0.2]).left, 0.6, 1e-9);
  near(vehicles.commandsFor("2a", [0.8, 0.2]).right, 0.3, 1e-9);
  near(vehicles.commandsFor("2b", [0.8, 0.2]).left, 0.3, 1e-9);
  near(vehicles.commandsFor("2b", [0.8, 0.2]).right, 0.6, 1e-9);
  // In the dark a "faster in light" motor idles above the dead zone, so the vehicle keeps moving.
  assert.equal(vehicles.drive(vehicles.motorCommand(false, 0)), 0.2);
  near(vehicles.commandsFor("3a", [0.8, 0.2]).left, 0.2, 1e-9);
  near(vehicles.commandsFor("3b", [0.8, 0.2]).left, 0.5, 1e-9);
  // A command of 0.1 is inside the motor's dead zone; anything above it turns the wheel.
  assert.equal(vehicles.drive(vehicles.motorCommand(true, 1)), 0);
  assert.equal(vehicles.drive(0.1), 0);
  assert.equal(vehicles.drive(0.11), 0.11);
});

test("lesson 1.3, hook: the vehicle beside the lamp bolts, then crawls in the dark", () => {
  const hook = vehicles.simulateVehicle({ vehicle: "2a", lamps: [lamp(0, 0.15)], start: { x: -0.6, y: 0, theta: 0 } });
  assert.equal(vehicles.turnOf(hook.state), "away");
  assert.equal(hook.state.ending, "dark");
  assert.ok(hook.state.topSpeed >= 0.22, `leaves at ${hook.state.topSpeed} m/s`);
  assert.ok(Math.hypot(hook.pose.x, hook.pose.y - 0.15) > 0.45, "it never comes nearer the lamp than it started");
  assert.equal(vehicles.describeRun("2a", hook.state), "Turned away from the lamp, raced off and slowed to a crawl with the lamp behind it");
});

test("lesson 1.3, steps 3 to 5 scene: straight wiring turns away, crossed turns toward", () => {
  const scene = { lamps: [lamp(0.3, 0.4)], start: { x: -0.9, y: -0.2, theta: 0 } };
  const run = (vehicle) => vehicles.simulateVehicle({ vehicle, ...scene });
  const a2 = run("2a");
  assert.equal(vehicles.turnOf(a2.state), "away");
  assert.ok(a2.pose.theta < -0.5, "the lamp is to the left, so away is a turn to the right");
  assert.equal(a2.state.ending, "dark");
  assert.equal(vehicles.describeRun("2a", a2.state), "Turned away from the lamp, moved off and slowed to a crawl with the lamp behind it");
  const b2 = run("2b");
  assert.equal(vehicles.turnOf(b2.state), "toward");
  assert.equal(b2.state.ending, "lamp");
  near(b2.state.topSpeed, 0.35, 0.01, "rams it at 0.7 of full speed");
  assert.equal(vehicles.describeRun("2b", b2.state), "Turned toward the lamp, sped up and rammed it");
  const a3 = run("3a");
  assert.equal(vehicles.turnOf(a3.state), "toward");
  assert.equal(a3.state.ending, "stopped");
  near(Math.hypot(a3.pose.x - 0.3, a3.pose.y - 0.4), 0.46, 0.03, "rests about 0.46 m from the lamp");
  assert.equal(vehicles.describeRun("3a", a3.state), "Turned toward the lamp, slowed and stopped facing it");
  const b3 = run("3b");
  assert.equal(vehicles.turnOf(b3.state), "away");
  assert.equal(b3.state.ending, "wall");
  assert.equal(vehicles.describeRun("3b", b3.state), "Turned away from the lamp, picked up speed and wandered off");
  for (const record of [a2, b2, a3, b3]) assert.ok(record.time >= 3, "every run lasts the 3 s the gate asks for");
});

test("lesson 1.3, step 7: one lamp is reached, two can hold it between them", () => {
  const start = { x: -1.1, y: -0.3, theta: 0 };
  const apart = vehicles.simulateVehicle({ vehicle: "3a", lamps: [lamp(0.2, 0.5), lamp(0.9, -0.5)], start, endings: false, maxTime: 16 });
  assert.ok(apart.state.restTime > 2, "it comes to rest");
  assert.equal(apart.stuckBest, 0, "in front of one lamp: not stuck between");
  const either = vehicles.simulateVehicle({ vehicle: "3a", lamps: [lamp(0.5, 0.0), lamp(0.5, -0.6)], start, endings: false, maxTime: 16 });
  assert.ok(either.stuckBest >= 2, `held between two lamps for ${either.stuckBest} s`);
  for (const l of [lamp(0.5, 0.0), lamp(0.5, -0.6)]) assert.ok(Math.hypot(either.pose.x - l.x, either.pose.y - l.y) > 0.3);
  // The same run with one lamp never counts.
  assert.equal(vehicles.simulateVehicle({ vehicle: "3a", lamps: [lamp(0.5, -0.3)], start, endings: false, maxTime: 16 }).stuckBest, 0);
});

/* ------------------------------------------------ for the record ------------------------------------------------ */

test("software PWM on the loaded motor (reported, not required)", () => {
  // Lesson 2.2 builds pulses from motor.set(6) and motor.set(0). Because braking (0.02 s) is quicker than
  // speeding up (0.10 s), the mean speed is well under duty × full speed. Printed so the code lab's authors see it.
  for (const [on, off] of [[0.005, 0.005], [0.0025, 0.0075]]) {
    const motor = new BenchMotor(BENCH_MOTOR_LOADED);
    let startAngle = 0;
    for (let i = 0; i < 100; i++) {
      if (i === 50) startAngle = motor.position;
      motor.step(6, on);
      motor.step(0, off);
    }
    const mean = (motor.position - startAngle) / 0.5;
    console.log(`  duty ${(100 * on / (on + off)).toFixed(0)}% at 100 Hz, package on: mean speed over the last 0.5 s = ${mean.toFixed(2)} rad/s`);
    assert.ok(mean > 0);
  }
});
