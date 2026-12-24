import type { Metadata } from "next";
import { type CodeLabProps, LessonLab } from "@/components/codelab";
import { Lesson, Step } from "@/components/lesson";
import { StateMachineView } from "@/components/robot/state-machine";
import {
  BUG_FIXED,
  BUG_STARTER,
  EDGE_HYSTERESIS,
  EDGE_PRIORITY,
  EDGE_STARTER,
  FOLLOWER,
  FOLLOWER_NO_GUARD,
  FOLLOWER_STARTER,
  RACER,
  VACUUM,
  VACUUM_GO_HOME,
  VACUUM_NO_FLOOR,
  VACUUM_OLD_ESCAPE,
  WALL_ONLY,
  WANDER_BUMPER,
  WANDER_STARTER,
  WANDER_TIMEOUT,
} from "./programs";

export const metadata: Metadata = { title: "Deciding what to do (dev)" };

type Machine = NonNullable<CodeLabProps["machine"]>;

/** 6.1: follow the tape, back off the box, turn round. The colours are the status light's. */
const FOLLOW_MACHINE: Machine = {
  states: ["follow", "back up", "turn around"],
  arrows: [
    { from: "follow", to: "back up", label: "bumper pressed" },
    { from: "back up", to: "turn around", label: "0.5 s passed" },
    { from: "turn around", to: "follow", label: "tape again, after 1 s" },
  ],
};

/** 6.2: two behaviours and the range reading that hands the rover from one to the other. */
const edgeMachine = (back: string): Machine => ({
  states: ["follow", "avoid"],
  arrows: [
    { from: "follow", to: "avoid", label: "range < 0.30 m" },
    { from: "avoid", to: "follow", label: `range > ${back} m` },
  ],
  colours: { avoid: "orange" },
});

/** 6.3 task 1: wander, back off what the bumper finds, turn away. */
const WANDER_MACHINE: Machine = {
  states: ["explore", "back up", "turn"],
  arrows: [
    { from: "explore", to: "back up", label: "bumper pressed" },
    { from: "explore", to: "turn", label: "range < 0.30 m" },
    { from: "back up", to: "turn", label: "0.3 s passed" },
    { from: "turn", to: "explore", label: "turned, and clear" },
  ],
};

/** 6.3 task 2 and 6.4: the same, with an escape when nothing has gone well for 10 s. */
const ESCAPE_MACHINE: Machine = {
  states: ["explore", "back up", "turn", "escape"],
  arrows: [
    ...WANDER_MACHINE.arrows,
    { from: "explore", to: "escape", label: "10 s, no progress" },
    { from: "escape", to: "turn", label: "0.6 s passed" },
  ],
  colours: { escape: "violet" },
};

/**
 * 6.5: the vacuum. Escape turns and then dashes forward, and never reverses. The diagram is 292 px wide and every
 * arrow that does not go to the next state down takes a lane at its right, so it holds four of those with short
 * labels. The program's eighth rule, dash to back up, is left off: the box still lights, no arrow flashes.
 */
const VACUUM_MACHINE: Machine = {
  states: ["explore", "back up", "turn", "escape", "dash"],
  arrows: [
    { from: "explore", to: "back up", label: "bump, or edge" },
    { from: "back up", to: "turn", label: "0.3 s passed" },
    { from: "turn", to: "explore", label: "clear" },
    { from: "explore", to: "turn", label: "wall near" },
    { from: "explore", to: "escape", label: "10 s stuck" },
    { from: "escape", to: "dash", label: "turned" },
    { from: "dash", to: "explore", label: "1 s passed" },
  ],
  colours: { escape: "violet", dash: "cyan" },
};

type Check = NonNullable<CodeLabProps["checks"]>[number];
const NEVER_STUCK: Check = { type: "never-stuck", window: 20, minMove: 0.05, label: "Never stuck for 20 s" };
const LAP: Check = { type: "reach", goals: ["right", "top", "left", "home"], inOrder: true, label: "Once round the room" };
const CLEAN: Check[] = [{ type: "coverage", min: 0.8, by: 600, label: "80% of the floor by 600 s" }, NEVER_STUCK, { type: "no-falls", always: true }];

/**
 * Development page for what chapter 6 adds to the code lab and the rover simulator: text in `plot` and the state
 * lane (A3, C10), the `machine` diagram, the state checks and notes (C18), coverage, stuck and falls (S14), the six
 * rooms and the room generator (S16). Each lab is one of chapter 6's as docs/curriculum/chapters/06-deciding.md gives
 * it, with the programs from ./programs.ts, so the page doubles as a test: scripts/test-deciding.mjs runs the same
 * programs headless and scripts/test-codelab.mjs opens this page.
 */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <h1 className="display text-3xl">Deciding what to do</h1>
      <p className="mt-2 text-ink-2">Chapter 6&apos;s labs: states in the record, a diagram that follows the run, rooms with stools and stairs, and ten rooms drawn when Run all is pressed.</p>

      <Lesson>
        <Step>
          <h2 className="display-sm mb-4 text-xl">6.1: the racer meets a box</h2>
          <p>Read only. Lesson 5.8&apos;s follower reaches the box at about 5.4 s and pushes against it for the rest of the run: the bumper lane stays red.</p>
          <LessonLab id="dev-deciding-racer" kind="rover" scene="box-on-line" rover="cargo" starter={RACER} toolbox={["line_error"]} lesson="6.1" maxTime={20} recorder={["line", "bumper", "wheels"]} readOnly gate={false} />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">6.1: three states</h2>
          <p>The starter never leaves &lsquo;turn around&rsquo;, and the lab says so. The solution meets the box from the east at 8.6 s and from the west at 28.9 s.</p>
          <LessonLab
            id="dev-deciding-follower"
            kind="rover"
            scene="box-on-line"
            rover="cargo"
            starter={FOLLOWER_STARTER}
            solution={FOLLOWER}
            toolbox={["line_error"]}
            lesson="6.1"
            maxTime={40}
            machine={FOLLOW_MACHINE}
            recorder={["state", "line", "bumper"]}
            gate={false}
            checks={[
              { type: "reach", goals: ["east", "west"], inOrder: true, label: "Met the box from both sides" },
              { type: "visited", states: ["follow", "back up", "turn around"] },
            ]}
          />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">6.1: no guard</h2>
          <p>Read only. The turn ends on the tape the rover has just backed along, so it rattles against the box: about three changes of state a second.</p>
          <LessonLab
            id="dev-deciding-no-guard"
            kind="rover"
            scene="box-on-line"
            rover="cargo"
            starter={FOLLOWER_NO_GUARD}
            toolbox={["line_error"]}
            lesson="6.1"
            maxTime={40}
            machine={{ ...FOLLOW_MACHINE, arrows: FOLLOW_MACHINE.arrows.map((arrow) => (arrow.to === "follow" ? { ...arrow, label: "tape again" } : arrow)) }}
            recorder={["state", "line", "bumper"]}
            checks={[{ type: "reach", goals: ["east", "west"], inOrder: true, label: "Met the box from both sides" }]}
            readOnly
            gate={false}
          />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">6.1: the same run in a StateMachineView</h2>
          <p>
            <code>source={"{{ lab }}"}</code> shows the last run of the &ldquo;three states&rdquo; lab above, at the moment that lab&apos;s playback stands at. Run that lab and scrub it.
          </p>
          <StateMachineView states={FOLLOW_MACHINE.states} arrows={FOLLOW_MACHINE.arrows} source={{ lab: "dev-deciding-follower" }} />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">6.2: the wall follower alone</h2>
          <p>Read only. It holds 0.20 m from the wall on its right and drives into the end wall at 5.7 s.</p>
          <LessonLab id="dev-deciding-wall" kind="rover" scene="edge-room" starter={WALL_ONLY} maxTime={15} recorder={["range", "bumper", "wheels"]} checks={[LAP, { type: "no-collisions" }]} readOnly gate={false} />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">6.2 task 1: priority</h2>
          <p>The starter checks &lsquo;follow&rsquo; first, so &lsquo;avoid&rsquo; never gets a turn. The solution is home at about 22 s, with 60 to 80 changes of state.</p>
          <LessonLab
            id="dev-deciding-edge-1"
            kind="rover"
            scene="edge-room"
            starter={EDGE_STARTER}
            solution={EDGE_PRIORITY}
            maxTime={30}
            machine={edgeMachine("0.30")}
            recorder={["state", "range", "wheels"]}
            storageKey="dev-edge-cleaner"
            gate={false}
            checks={[LAP, { type: "no-collisions" }]}
          />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">6.2 task 2: hysteresis</h2>
          <p>One threshold fails the third check with 60 to 80 changes; two thresholds, 0.30 m and 0.45 m, pass with 22.</p>
          <LessonLab
            id="dev-deciding-edge-2"
            kind="rover"
            scene="edge-room"
            starter={EDGE_PRIORITY}
            solution={EDGE_HYSTERESIS}
            maxTime={30}
            machine={edgeMachine("0.45")}
            recorder={["state", "range", "wheels"]}
            storageKey="dev-edge-cleaner"
            gate={false}
            checks={[LAP, { type: "no-collisions" }, { type: "state-changes", max: 30, until: "home", label: "No more than 30 changes of state in the lap" }]}
          />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">6.3 task 1: the bumper</h2>
          <p>The starter wedges between the stool&apos;s legs at 1.65 s. &ldquo;Pocket&rdquo; is played and not judged: with the bumper rule alone the rover keeps moving there and gets nowhere.</p>
          <LessonLab
            id="dev-deciding-wander-1"
            kind="rover"
            scene="stool-room"
            starter={WANDER_STARTER}
            solution={WANDER_BUMPER}
            maxTime={90}
            machine={WANDER_MACHINE}
            recorder={["state", "range", "bumper", "wheels"]}
            storageKey="dev-vacuum"
            gate={false}
            checks={[NEVER_STUCK]}
            variants={[{ label: "Stool" }, { label: "Pocket", scene: "pocket-room", checks: [] }]}
          />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">6.3 task 2: a timeout and an escape</h2>
          <p>Task 1&apos;s program is stuck in the pocket; with the 10 s timeout it is never stuck in any of the four cases.</p>
          <LessonLab
            id="dev-deciding-wander-2"
            kind="rover"
            scene="stool-room"
            starter={WANDER_BUMPER}
            solution={WANDER_TIMEOUT}
            maxTime={90}
            machine={ESCAPE_MACHINE}
            recorder={["state", "range", "bumper", "wheels"]}
            storageKey="dev-vacuum"
            gate={false}
            checks={[NEVER_STUCK]}
            variants={[
              { label: "Stool" },
              { label: "Pocket 1", scene: "pocket-room", seed: 1 },
              { label: "Pocket 2", scene: "pocket-room", seed: 2 },
              { label: "Pocket 3", scene: "pocket-room", seed: 3 },
            ]}
          />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">6.4: find the bug</h2>
          <p>Open floor, and the starter escapes every ten seconds: at 10.1, 20.1, 30.2, 40.2 and 50.3 s. One line is missing.</p>
          <LessonLab
            id="dev-deciding-bug"
            kind="rover"
            scene="open-room"
            starter={BUG_STARTER}
            solution={BUG_FIXED}
            maxTime={60}
            machine={ESCAPE_MACHINE}
            recorder={["state", "range", "bumper", "wheels"]}
            gate={false}
            checks={[{ type: "state-count", state: "escape", max: 1, label: "Escaped at most once in a minute of open floor" }]}
          />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">6.5: the vacuum, practice and Run all</h2>
          <p>
            The starter is 6.3&apos;s program: it drives over the top of the stairs. Run code practises in the practice room; Run all draws ten rooms, and passes with 8 of them and no fall in any. Ten minutes of rover take a few seconds to work out:
            use 16× or Skip to the result.
          </p>
          <LessonLab
            id="dev-deciding-vacuum"
            kind="rover"
            scene="vacuum-practice"
            starter={VACUUM_NO_FLOOR}
            solution={VACUUM}
            maxTime={600}
            machine={VACUUM_MACHINE}
            recorder={["state", "range", "line", "bumper", "wheels"]}
            storageKey="dev-vacuum-project"
            gate={false}
            checks={CLEAN}
            project={{ label: "Run all", noun: "Room", rooms: 10, require: 8, checks: CLEAN, maxTime: 600 }}
          />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">6.5: a fall in &lsquo;escape&rsquo;</h2>
          <p>Read only. 6.3&apos;s program with a floor check in &lsquo;explore&rsquo;, on seed 27: its escape reverses onto floor no sensor has looked at, and it goes over the edge at 55.6 s.</p>
          <LessonLab
            id="dev-deciding-fall"
            kind="rover"
            scene="vacuum-practice"
            starter={VACUUM_OLD_ESCAPE}
            maxTime={600}
            machine={ESCAPE_MACHINE}
            recorder={["state", "line", "wheels"]}
            checks={CLEAN}
            variants={[{ label: "Seed 27", seed: 27 }]}
            readOnly
            gate={false}
          />
        </Step>

        <Step>
          <h2 className="display-sm mb-4 text-xl">6.5: go home</h2>
          <p>Read only. From 300 s the vacuum is in &lsquo;go home&rsquo;, and wanders as before: it has nothing that tells it where the dock is. The dock rings when the rover crosses it after 300 s.</p>
          <LessonLab
            id="dev-deciding-home"
            kind="rover"
            scene={{ base: "vacuum-practice", goals: [{ id: "dock", x: -0.95, y: -0.65, r: 0.06, label: "Dock", noun: "dock", after: 300 }] }}
            starter={VACUUM_GO_HOME}
            maxTime={600}
            machine={{ ...VACUUM_MACHINE, states: [...VACUUM_MACHINE.states, "go home"], colours: { ...VACUUM_MACHINE.colours, "go home": "yellow" } }}
            recorder={["state", "range", "line"]}
            show={{ coverage: true }}
            checks={[{ type: "reach", goal: "dock", label: "Back on the dock after 300 s" }, { type: "no-falls" }]}
            variants={[
              { label: "Seed 1", seed: 1 },
              { label: "Seed 2", seed: 2 },
              { label: "Seed 3", seed: 3 },
            ]}
            require={1}
            readOnly
            gate={false}
          />
        </Step>
      </Lesson>
    </main>
  );
}
