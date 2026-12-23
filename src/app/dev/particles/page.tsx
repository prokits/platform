import { Lesson, Step } from "@/components/lesson";
import { ParticleView, PredictPanel } from "@/components/robot";

/** Development page for chapter 7's ParticleView: a cloud of guesses, moved, weighed and resampled by hand. */
export default function Page() {
  return (
    <main className="mx-auto w-full max-w-[720px] px-5 py-14">
      <Lesson>
        <Step>
          <p>7.5 step 3: three presses a round, until the guesses gather.</p>
          <ParticleView gate={{ type: "rounds", count: 3 }} />
        </Step>
        <Step>
          <p>The lesson&apos;s own numbers, from another scatter: 300 guesses and a spread of 0.10 m. Sure after one round, and wrong.</p>
          <ParticleView spread={0.1} seed={2} gate={{ type: "ran" }} />
        </Step>
        <Step>
          <p>The same scatter with 15 fresh guesses at every resample.</p>
          <ParticleView spread={0.1} seed={2} fresh={15} />
        </Step>
        <Step>
          <p>Inside a prediction, with a thousand guesses.</p>
          <PredictPanel
            question="After one Resample, where will the guesses be?"
            options={[
              { label: "Still spread evenly over the floor", feedback: "Guesses that do not fit the scan are not copied." },
              { label: "In a few clumps, at the places that fit the scan", correct: true },
              { label: "All on the rover", feedback: "Several places can explain one scan about as well." },
            ]}
            explain="One scan rules out most of the room, and leaves a few places that look alike from where the rover is."
          >
            <ParticleView count={1000} spread={0.3} seed={30} />
          </PredictPanel>
        </Step>
      </Lesson>
    </main>
  );
}
