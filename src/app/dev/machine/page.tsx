import { Lesson, Step } from "@/components/lesson";
import { PredictPanel, StateMachineView } from "@/components/robot";

/** Development page for chapter 6's StateMachineView: states as boxes, rules as arrows, lit as a rover runs. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>6.1 step 4: the three-state line follower on the track with a box.</p>
          <StateMachineView source={{ behaviour: "box-on-line" }} gate={{ type: "took", from: "turn around", to: "follow" }} />
        </Step>
        <Step>
          <p>The same with no guard on the turn: it rattles against the box.</p>
          <StateMachineView source={{ behaviour: "box-on-line-no-guard" }} maxTime={20} />
        </Step>
        <Step>
          <p>A still picture: 6.2&apos;s two states, with a rule each way.</p>
          <StateMachineView
            title="Wall follower"
            states={["follow", "avoid"]}
            arrows={[
              { from: "follow", to: "avoid", label: "range < 0.30 m" },
              { from: "avoid", to: "follow", label: "range > 0.45 m" },
            ]}
            current="follow"
          />
        </Step>
        <Step>
          <p>A still picture: 6.5&apos;s five states.</p>
          <StateMachineView
            title="Vacuum"
            states={["explore", "back up", "turn", "escape", "dash"]}
            colours={{ escape: "violet", dash: "cyan" }}
            arrows={[
              { from: "explore", to: "back up", label: "bumper, or floor ends" },
              { from: "back up", to: "turn", label: "0.4 s passed" },
              { from: "turn", to: "explore", label: "turn done" },
              { from: "explore", to: "escape", label: "no progress for 8 s" },
              { from: "escape", to: "dash", label: "found a gap" },
              { from: "dash", to: "explore", label: "1.5 s passed" },
            ]}
          />
        </Step>
        <Step>
          <p>Inside a prediction.</p>
          <PredictPanel
            question="When the rover meets the box, which state takes over first?"
            options={[
              { label: "turn around", feedback: "It backs off first. Turning while pressed on the box would scrape it." },
              { label: "back up", correct: true },
              { label: "follow carries on", feedback: "Following is what holds it against the box." },
            ]}
            explain="The only arrow out of follow is 'bumper pressed', and it leads to back up."
          >
            <StateMachineView source={{ behaviour: "box-on-line" }} maxTime={15} />
          </PredictPanel>
        </Step>
      </Lesson>
    </main>
  );
}
