"use client";

import { useEffect } from "react";
import { FloorSensors, RoverRoom, roverScene, useOnScreen, usePrediction, useRoverSim } from "@/components/robot";
import { Readout, Readouts, Stage, type View } from "@/components/stage";

/**
 * The dark room, with the rover parked facing up the screen so that its left is the learner's left, and the
 * left-hand edge of the dark patch runs under the middle of its row of floor sensors.
 */
const SCENE = roverScene({ base: "dark-room", world: { start: { x: 0.67, y: 0.37, theta: Math.PI / 2 } } });
/** A close view of the patch and the rover: the corner of the room they are in. */
const VIEW: View = { x: [0.2, 1.26], y: [0.25, 0.85] };
const SHAPE = (VIEW.x[1] - VIEW.x[0]) / (VIEW.y[1] - VIEW.y[0]);
/** How long the lit floor is on show before the panel says what happened, s. */
const LOOK = 1.2;

/**
 * The stage of a prediction about the floor sensors. While the learner is deciding it is a dark panel with
 * four floor readings on it, taken from the simulated rover. Once they commit, the floor is lit.
 */
export function EdgeReveal() {
  const prediction = usePrediction();
  const hidden = prediction.phase === "predict";
  const [frame, onScreen] = useOnScreen();
  const sim = useRoverSim({
    world: SCENE.world,
    params: SCENE.rover,
    // The rover never moves: time runs only so the learner gets a moment to look before the answer is discussed.
    running: onScreen && !hidden,
    onStep: (robot) => {
      if (robot.time >= LOOK) prediction.finish();
    },
  });
  const { reset } = sim;
  useEffect(() => reset(), [reset, prediction.run]);

  const line = sim.rover.line();

  return (
    <div ref={frame}>
      <Stage
        title={hidden ? "Sensors only" : "The floor under the rover"}
        aspect={SHAPE}
        aspectMobile={SHAPE}
        backdrop={hidden ? "panel" : "scene"}
        readouts={
          hidden ? undefined : (
            <Readouts>
              <Readout label="Floor brightness, left to right" value={<FloorSensors values={line} numbers />} />
            </Readouts>
          )
        }
      >
        {hidden ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-6 p-4 sm:gap-10">
            <p className="font-display text-[1.0625rem] leading-none font-bold text-panel-ink sm:text-[1.375rem]">Floor brightness, left to right</p>
            <div className="mb-5 scale-[1.9] sm:mb-9 sm:scale-[2.1]">
              <FloorSensors values={line} size="lg" numbers onPanel />
            </div>
          </div>
        ) : (
          <div className="absolute inset-0 opacity-100 transition-opacity duration-500 ease-out starting:opacity-0">
            <RoverRoom
              sim={sim}
              view={VIEW}
              trail={false}
              lineSensors
              label="The rover seen from above in a corner of the room, facing up the picture. The edge of the dark patch runs under the middle of its nose: its two left floor sensors are over white mat and its two right ones are over the patch."
            />
          </div>
        )}
      </Stage>
    </div>
  );
}
