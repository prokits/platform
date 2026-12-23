import { Lesson, Step } from "@/components/lesson";
import { DriveRoom, PredictPanel, TraceCompare } from "@/components/robot";

const RULE = { type: "hold-distance", law: "on-off", target: 0.3, speed: 0.5 } as const;
const TRACE = { signal: "range", setpoint: 0.3, band: 0.05 } as const;

/** Development page for lesson 5.1's rooms: hold a distance by hand, then watch an on-off rule do it. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>5.1 step 2: hold the rover 0.30 m behind the box by hand, for 10 seconds in total.</p>
          <DriveRoom scene="pushed-box" jog="throttle" readouts={["range"]} trace={TRACE} gate={{ type: "held", target: 0.3, within: 0.05, seconds: 10 }} badge="Held for 10 s" record="hand" />
        </Step>
        <Step>
          <p>5.1 step 5: an on-off rule takes over, after a prediction.</p>
          <PredictPanel
            question="A rule drives: full forward when the gap is over 0.30 m, full reverse when it is under. What happens?"
            options={[
              { label: "It holds the gap smoothly", feedback: "Look at the wheel lane: it can only be full forward or full reverse." },
              { label: "It holds the gap, but jerks back and forth all the time", correct: true },
              { label: "It crashes into the box", feedback: "It reverses every time the gap drops under 0.30 m, so it never gets close enough to touch." },
            ]}
            explain="Each time the gap crosses 0.30 m the rule flips the wheels from full one way to full the other."
          >
            <DriveRoom scene="pushed-box" control="auto" behaviour={RULE} trace={{ ...TRACE, wheels: true }} readouts={["range", "reversals"]} duration={14} />
          </PredictPanel>
        </Step>
        <Step>
          <p>5.1 step 7: change how often the rule looks, and how fast it drives.</p>
          <DriveRoom
            scene="pushed-box"
            control="auto"
            behaviour={RULE}
            trace={{ ...TRACE, wheels: true }}
            readouts={["range", "reversals"]}
            sliders={{ loopRate: [5, 50], speed: [0.1, 0.5] }}
            gate={{ type: "moved" }}
            badge="Both moved"
          />
        </Step>
        <Step>
          <p>5.1 step 8: your run and the rule&rsquo;s, on the same box.</p>
          <TraceCompare scene="pushed-box" yours="hand" behaviour={RULE} setpoint={0.3} band={0.05} />
        </Step>
        <Step>
          <p>The throttle with no trace, and a proportional rule for the comparison.</p>
          <DriveRoom scene="moving-box" jog="throttle" readouts={["range", "speed"]} />
          <DriveRoom scene="pushed-box" control="auto" behaviour={{ type: "hold-distance", law: "proportional", target: 0.3, speed: 0.5, gain: 6 }} trace={{ ...TRACE, wheels: true }} readouts={["range", "rule", "reversals"]} />
        </Step>
      </Lesson>
    </main>
  );
}
