import { Lesson, Step } from "@/components/lesson";
import { ArcPad } from "@/components/robot/arc-pad";
import { DrawPrediction } from "@/components/robot/draw-prediction";
import { PredictPanel } from "@/components/robot/predict";

/** Development page for ArcPad, DrawPrediction and FrameExplorer, inside a lesson so gates and the bar are exercised too. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>ArcPad, default. Find each kind of path.</p>
          <ArcPad gate={{ type: "tried", kinds: ["straight", "spin", "arc", "backwards-arc"] }} />
        </Step>
        <Step>
          <p>ArcPad with a target and symbols.</p>
          <ArcPad symbols start={{ x: -1, y: -0.5, theta: 0 }} initial={[0.3, 0.3]} targets={[{ id: "pad", x: 0.6, y: 0.45, r: 0.15, label: "Pad" }]} gate={{ type: "reach", goal: "pad" }} />
        </Step>
        <Step>
          <p>ArcPad, predict by drawing, alone.</p>
          <ArcPad predict="draw" initial={[0.3, 0.15]} />
        </Step>
        <Step>
          <PredictPanel draw question="Left wheel 0.2 m/s, right wheel 0.4 m/s, for 6 seconds. Draw the path you expect." explain="A difference of 0.2 m/s between wheels only 0.14 m apart turns the rover fast.">
            <ArcPad initial={[0.2, 0.4]} ghostSeconds={6} start={{ x: 0, y: -0.3, theta: 0 }} />
          </PredictPanel>
        </Step>
        <Step>
          <p>ArcPad with presets, a ruler and a zoomed-out view.</p>
          <ArcPad
            scene={{ bounds: { minX: -2, maxX: 2, minY: -1, maxY: 1 }, start: { x: -1.7, y: -0.4, theta: 0 } }}
            presets={[
              { label: "1% difference", left: 0.25, right: 0.2525 },
              { label: "Half speed, still 1% apart", left: 0.125, right: 0.12625 },
            ]}
            initial={[0.25, 0.2525]}
            ruler={3}
            speed={4}
            showCentre={false}
          />
        </Step>
        <Step>
          <p>ArcPad with a run-for slider and a turn to find.</p>
          <ArcPad ghost={false} presets={[{ label: "Spin left", left: -0.25, right: 0.25 }]} initial={[-0.25, 0.25]} ghostSeconds={1} runFor={[0.1, 2]} start={{ x: 0, y: 0, theta: 0 }} gate={{ type: "turned", min: 85, max: 95 }} />
        </Step>
        <Step>
          <p>DrawPrediction, alone.</p>
          <DrawPrediction scene={{ start: { x: -0.9, y: -0.5, theta: 0 } }} program={{ type: "timed", steps: [[0.8, 0.5, 4]] }} />
        </Step>
        <Step>
          <PredictPanel draw question="The rover drives four sides with a timed quarter turn after each. Draw the path." explain="Each turn comes up a little short, so the square does not close.">
            <DrawPrediction
              scene={{ start: { x: -0.4, y: -0.5, theta: 0 } }}
              program={{
                type: "timed",
                steps: [
                  [0.5, 0.5, 3],
                  [-0.5, 0.5, 0.42],
                  [0.5, 0.5, 3],
                  [-0.5, 0.5, 0.42],
                  [0.5, 0.5, 3],
                  [-0.5, 0.5, 0.42],
                  [0.5, 0.5, 3],
                ],
              }}
            />
          </PredictPanel>
        </Step>
        <Step>
          <p>DrawPrediction with sources that are not available yet, and a scene that does not exist.</p>
          <DrawPrediction scene="open-floor" program={{ lab: "square" }} />
          <DrawPrediction scene="open-floor" program={{ type: "python", code: "robot.wheels(1, 1)" }} />
          <DrawPrediction scene="no-such-room" program={{ type: "timed", steps: [[0.5, 0.5, 1]] }} />
        </Step>
      </Lesson>
    </main>
  );
}
