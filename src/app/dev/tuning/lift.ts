/**
 * The lift's labs for lessons 5.5 ("The D term") and 5.6 ("The I term"), as docs/curriculum/chapters/05-feedback.md
 * gives them: the programs, their checks and their notes. The development page /dev/tuning shows them, and
 * scripts/test-lift.mjs runs them in the code lab's own worker and pins every number the two lessons quote.
 *
 * Plain data, so the test can import it without React.
 *
 * Comments sit on lines of their own, so that a phone's code pane (about 37 characters) holds every line but one:
 * `command = KP * error + KD * rate + KI * total` is kept on one line, as the plan writes it and its hints name it.
 */

import type { CheckSpec, LabNote } from "@/lib/python/types";

/** A program as a lab's `starter` is written: the indentation of a template literal is taken off by the lab, and here. */
function program(text: string): string {
  const lines = text.replace(/^\n/, "").replace(/\s+$/, "").split("\n");
  const indent = Math.min(...lines.filter((line) => line.trim() !== "").map((line) => line.length - line.trimStart().length));
  return lines.map((line) => line.slice(indent)).join("\n") + "\n";
}

/* ---- Lesson 5.5: the D term, on the empty lift ---------------------------------------------------------------- */

/** Step 1: P control alone. Read-only, runs by itself. It goes to 12 cm and settles at 1.8 s. */
export const P_ONLY = program(`
  # volts for each cm below the mark
  KP = 1.5

  while clock() < 3:
      # cm below the 10 cm mark
      error = 10 - motor.angle() * 2
      motor.set(KP * error)
      plot("height", motor.angle() * 2)
      sleep(0.02)
`);

/** Step 7: add the D term. One blank, the gain. */
export const D_STARTER = program(`
  # volts for each cm below the mark
  KP = 1.5
  # volts for each cm/s of change
  KD = ___

  prev = 10 - motor.angle() * 2
  while clock() < 3:
      # cm below the 10 cm mark
      error = 10 - motor.angle() * 2
      # cm/s: negative while closing in
      rate = (error - prev) / 0.02
      motor.set(KP * error + KD * rate)
      plot("height", motor.angle() * 2)
      prev = error
      sleep(0.02)
`);

/** The D lab with its blank filled in. */
export const withKd = (kd: number | string): string => D_STARTER.replace("___", String(kd));
export const D_SOLUTION = withKd(0.25);

/** The sign of the rate the wrong way round: D pushes while the platform closes in. */
export const D_SIGN_SWAPPED = D_SOLUTION.replace("rate = (error - prev) / 0.02", "rate = (prev - error) / 0.02");
/** `prev = error` above the rate line: the rate is 0 on every pass. */
export const D_PREV_EARLY = D_SOLUTION.replace("    prev = error\n", "").replace("    # cm/s: negative while closing in\n", "    prev = error\n    # cm/s: negative while closing in\n");

/** Written on the angle in radians, as the plan gives them: the lab says them in centimetres. */
export const D_CHECKS: CheckSpec[] = [
  { type: "overshoot", signal: "angle", target: 5, maxPercent: 3, label: "Never above 10.3 cm" },
  { type: "settles", signal: "angle", target: 5, tolerance: 0.1, by: 1.3, label: "Within 2 mm of 10 cm from 1.3 s on" },
];

/** The same two checks written in centimetres, on the scene's own signal. They decide the same and say the same. */
export const D_CHECKS_CM: CheckSpec[] = [
  { type: "overshoot", signal: "height", target: 10, maxPercent: 3, label: "Never above 10.3 cm" },
  { type: "settles", signal: "height", target: 10, tolerance: 0.2, by: 1.3, label: "Within 2 mm of 10 cm from 1.3 s on" },
];

export const D_NOTES: LabNote[] = [
  // Variables after the run: with `prev` updated first, the rate is exactly 0 on every pass, the last one too.
  { when: "KD != 0 and rate == 0", on: "fail", text: "Peaked at {max(sim.values('height')):.1f} cm: your rate was 0 on every pass. Use `prev` before you update it." },
  // The program's text (the sign) or a variable (a negative gain), and the series: higher than no D at all would go.
  {
    when: "max(sim.values('height')) > 12.3 and ('prev-error' in sim.source.replace(' ', '') or KD < 0)",
    on: "fail",
    text: "Peaked at {max(sim.values('height')):.1f} cm. While the error shrinks, the D term should pull back, not push.",
  },
  // The series and the final values: never inside the band, and still rising when the run ended.
  {
    when: "KD > 0.5 and max(sim.values('height')) < 9.8 and sim.speed > 0",
    on: "fail",
    text: "Too much braking: it was {10 - sim.height:.1f} cm short at {sim.time:.0f} s and still creeping up.",
  },
];

/* ---- Lesson 5.6: the I term, with the package on -------------------------------------------------------------- */

/** Step 1: 5.5's controller with the package on. Read-only, runs by itself. It stops at 9.0 cm. */
export const SAG = program(`
  KP = 1.5
  KD = 0.25

  prev = 10 - motor.angle() * 2
  while clock() < 4:
      error = 10 - motor.angle() * 2
      rate = (error - prev) / 0.02
      motor.set(KP * error + KD * rate)
      plot("height", motor.angle() * 2)
      prev = error
      sleep(0.02)
`);

/** Task 1 (step 8): the running total. One blank. */
export const I_STARTER = program(`
  # volts for each cm below the mark
  KP = 1.5
  # volts for each cm/s of change
  KD = 0.25
  # volts for each cm x s added up
  KI = 1.0

  prev = 10 - motor.angle() * 2
  # error added up over time, cm x s
  total = 0
  while clock() < 5:
      error = 10 - motor.angle() * 2
      rate = (error - prev) / 0.02
      # add this pass's error x time
      total = ___
      command = KP * error + KD * rate + KI * total
      motor.set(command)
      plot("height", motor.angle() * 2)
      prev = error
      sleep(0.02)
`);

export const withTotal = (line: string): string => I_STARTER.replace("___", line);
export const I_SOLUTION = withTotal("total + error * 0.02");
/** No adding up: the total is this pass's error and nothing more. */
export const I_NO_SUM = withTotal("error * 0.02");
/** No time step: fifty times too strong. */
export const I_NO_DT = withTotal("total + error");
/** The total set back to zero on every pass. */
export const I_RESET = I_SOLUTION.replace("    # add this pass's error x time\n", "    total = 0\n    # add this pass's error x time\n");

export const I_CHECKS: CheckSpec[] = [{ type: "trace", signal: "angle", stat: "final", near: 5, tolerance: 0.1, label: "Ends within 2 mm of 10 cm" }];

export const I_NOTES: LabNote[] = [
  // A variable after the run: the total the package needs is 1.5 V / KI. One that is next to nothing never added up.
  { when: "sim.height < 9.8 and abs(total) < 0.1", on: "fail", text: "Ended at {sim.height:.1f} cm: is the total adding up? It was only {total:.2f} when the run ended." },
  // The series: far above anything the right total gives.
  { when: "max(sim.values('height')) > 15", on: "fail", text: "Peaked at {max(sim.values('height')):.1f} cm. Each pass should add the error times the 0.02 s the pass lasts." },
];

/** Task 2 (step 9): no windup. It opens with the learner's task 1 program; this is that program as the reference wrote it. */
export const WINDUP_STARTER = I_SOLUTION;

/** Task 2's reference: the command first, and the total only while the motor has room. */
export const WINDUP_SOLUTION = program(`
  # volts for each cm below the mark
  KP = 1.5
  # volts for each cm/s of change
  KD = 0.25
  # volts for each cm x s added up
  KI = 1.0

  prev = 10 - motor.angle() * 2
  # error added up over time, cm x s
  total = 0
  while clock() < 5:
      error = 10 - motor.angle() * 2
      rate = (error - prev) / 0.02
      command = KP * error + KD * rate + KI * total
      # only while the motor has room
      if abs(command) < motor.MAX_INPUT:
          total = total + error * 0.02
      motor.set(command)
      plot("height", motor.angle() * 2)
      prev = error
      sleep(0.02)
`);

export const withKi = (ki: number): string => WINDUP_SOLUTION.replace("KI = 1.0", `KI = ${ki}`);
/** The condition without `abs`: it works here, where the command is never at -6 V. */
export const WINDUP_NO_ABS = WINDUP_SOLUTION.replace("if abs(command) < motor.MAX_INPUT:", "if command < motor.MAX_INPUT:");
/** The old line left in as well: the total is added to twice a pass, and still piles up while the motor is flat out. */
export const WINDUP_BOTH = WINDUP_SOLUTION.replace("    command = KP", "    total = total + error * 0.02\n    command = KP");

export const WINDUP_CHECKS: CheckSpec[] = [
  { type: "overshoot", signal: "angle", target: 5, maxPercent: 5, label: "Never above 10.5 cm" },
  { type: "settles", signal: "angle", target: 5, tolerance: 0.1, by: 2, label: "Within 2 mm of 10 cm from 2 s on" },
];

export const WINDUP_NOTES: LabNote[] = [
  // The program's text: more than one line inside the loop gives the total a new value.
  {
    when: "sum(1 for line in sim.source.split('\\n') if line[:1] in (' ', '\\t') and line.replace(' ', '').startswith(('total=', 'total+='))) >= 2",
    text: "Your total is updated on two lines. Keep only the one under the `if`.",
  },
  // The program's text: the line that tests the limit names it once and has no abs().
  {
    when: "any(line.strip().startswith('if') and line.count('MAX_INPUT') == 1 and 'abs' not in line for line in sim.source.split('\\n'))",
    text: "This works here because the command is never at −6 V. Write `abs(command)`, so the total also stops adding up when the motor is flat out the other way.",
  },
];
