import { CodeLab } from "@/components/codelab";
import { Lesson, Step } from "@/components/lesson";
import { GainMap } from "@/components/robot/gain-map";

const KP = [1, 2, 3, 4, 6, 8, 12, 16];
const KD = [0, 0.1, 0.2, 0.3, 0.4, 0.6, 0.8, 1.2];

/** Development page for GainMap: lesson 5.7's search, and the other ways it can be set up. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>5.7: two gains, and each test costs a lap. Find a pair within 2% of the best in 12 tests.</p>
          <GainMap rover="cargo" axes={{ x: { gain: "kp", values: KP }, y: { gain: "kd", values: KD } }} budget={12} gate={{ type: "within", percent: 2 }} />
        </Step>
        <Step>
          <p>The empty rover, a smaller map, and the map shown when asked for.</p>
          <GainMap axes={{ x: { gain: "kp", values: [1, 2, 3, 4, 6, 8] }, y: { gain: "kd", range: [0, 0.4], steps: 5 } }} budget={6} reveal="on-request" gate={{ type: "used-budget" }} title="Empty rover" />
        </Step>
        <Step>
          <p>The program a test stands for, in the code lab, on the same loop with the cargo rover.</p>
          <CodeLab
            id="dev-gain-map-lab"
            kind="rover"
            scene="test-loop-cargo"
            maxTime={26}
            starter={`
              KP = 3
              KD = 0.4

              def line_error():
                  line = robot.line()
                  return line[-1] - line[0]

              prev = line_error()
              while True:
                  error = line_error()
                  rate = (error - prev) / 0.02
                  robot.drive(0.5, KP * error + KD * rate)
                  plot("error", error)
                  prev = error
                  sleep(0.02)
            `}
          />
        </Step>
      </Lesson>
    </main>
  );
}
