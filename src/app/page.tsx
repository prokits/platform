import { Bluetooth, Check, Usb, Wifi } from "lucide-react";
import Link from "next/link";
import { ArmDemo } from "@/components/demos/arm-demo";
import { CodeBlock } from "@/components/lesson/code-block";
import { Explain, Option, Quiz } from "@/components/lesson/quiz";
import { Video } from "@/components/lesson/video";
import { HeroRover } from "@/components/site/hero-rover";
import { SiteShell } from "@/components/site/shell";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { course, lessons, totalMinutes } from "@/lib/course";
import { lessonIsPublished } from "@/lib/course/server";
import { chapterTone } from "@/lib/course/tones";

const SAMPLE_CODE = `# Drive until the wall is 20 cm away, then stop.
while robot.range() > 0.20:
    robot.drive(0.25, 0)
    sleep(0.02)
robot.stop()`;

export default function Home() {
  const first = lessons.find((ref) => lessonIsPublished(ref.chapter.slug, ref.lesson.slug));
  const startHref = first?.href ?? "/learn";
  const hours = Math.max(1, Math.round(totalMinutes / 60));
  const facts = [
    course.chapters.length > 1 ? `${course.chapters.length} chapters, about ${hours} hours` : "Short lessons you can finish in one sitting",
    "Runs in your browser, nothing to install",
    "Free, with no account",
  ];

  return (
    <SiteShell>
      {/* Hero: the robot is live. It is the first thing a visitor can touch. */}
      <section className="mx-auto grid max-w-[1200px] gap-x-14 gap-y-9 px-4 pb-16 pt-10 sm:px-6 sm:pt-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:pb-24 lg:pt-20">
        <div className="lg:col-start-1 lg:row-start-1 lg:self-end">
          <h1 className="display text-[2.75rem] text-balance sm:text-6xl lg:text-[4.25rem]">Learn robotics by making a robot move</h1>
          <p className="mt-6 max-w-[34rem] text-lg leading-relaxed text-ink-2 text-pretty sm:text-xl">
            A first course in how robots sense, decide and act. You learn it in short lessons you do rather than read, with a rover you
            program in Python, and real hardware when you are ready.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={startHref} className={buttonClass("primary", "lg")}>
              Start the first lesson
            </Link>
            <Link href="#syllabus" className={buttonClass("secondary", "lg")}>
              See the syllabus
            </Link>
          </div>
        </div>
        {/* On a phone the robot comes straight after the buttons; on a wide screen it sits beside everything. */}
        <div className="lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:self-center">
          <HeroRover />
          <p className="mt-3 px-1 text-[0.9375rem] font-medium text-ink-3">
            This rover is running right now. Drag the blue dot, or click the floor, to send it somewhere else.
          </p>
        </div>
        <ul className="flex flex-col gap-2.5 lg:col-start-1 lg:row-start-2 lg:self-start">
          {facts.map((fact) => (
            <li key={fact} className="flex items-center gap-2.5 text-[0.9375rem] font-semibold text-ink-2">
              <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-green text-bg">
                <Check className="size-3" strokeWidth={3.5} aria-hidden />
              </span>
              {fact}
            </li>
          ))}
        </ul>
      </section>

      {/* How a lesson works, shown with the real parts of a lesson. */}
      <section className="border-t-2 border-line bg-sunken">
        <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
          <div className="max-w-2xl">
            <h2 className="display text-4xl text-balance sm:text-5xl">Every lesson is something you do</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-2 text-pretty">
              Lessons take about ten minutes and follow the same three moves. These are working pieces of the course, not pictures of it.
            </p>
          </div>

          <div className="mt-12 flex flex-col gap-6 lg:mt-16 lg:gap-8">
            <Move
              number={1}
              title="Commit to a guess"
              body="Before the robot moves, you say what you think will happen. A wrong guess is useful here: it shows you what you believed, and the robot shows you why it is not so."
            >
              <Quiz>
                <p>The left wheel turns faster than the right wheel. Which way does the robot curve?</p>
                <Option feedback="The faster wheel covers more ground, so it swings around the slower one.">To the left</Option>
                <Option correct>To the right</Option>
                <Option feedback="It only goes straight when both wheels match.">It goes straight</Option>
                <Explain>
                  <p>The left side gets ahead, so the robot swings toward the slower wheel: to the right.</p>
                </Explain>
              </Quiz>
            </Move>

            <Move
              number={2}
              title="Get your hands on it"
              body="Drag the tip of the arm. The joint angles are solved as you move, and you can see that two different poses reach the same point. The formula comes after you have felt what it describes."
            >
              <ArmDemo />
            </Move>

            <Move
              number={3}
              title="Write the code"
              body="Then you build it yourself in Python. Your program drives a simulated rover in the browser, and it is checked by what the robot does, not by how the code looks."
            >
              <CodeBlock>
                <code className="language-python">{SAMPLE_CODE}</code>
              </CodeBlock>
              <p className="mt-4 text-[0.9375rem] font-medium leading-relaxed text-ink-3">
                Five lines, one sensor, one loop. By the end of the course the same rover finds its own way through a building.
              </p>
            </Move>
          </div>
        </div>
      </section>

      {/* Syllabus */}
      <section id="syllabus" className="mx-auto max-w-[1200px] scroll-mt-20 px-4 py-16 sm:px-6 lg:py-24">
        <div className="max-w-2xl">
          <h2 className="display text-4xl text-balance sm:text-5xl">One rover, one mission</h2>
          <p className="mt-4 text-lg leading-relaxed text-ink-2 text-pretty">
            You teach a rover to deliver a package through a building it has never seen. Each chapter opens with the robot failing at
            something new, and ends when you have fixed it.
          </p>
        </div>
        <div className="mt-10 max-w-[960px]">
          <Video src="/media/video/course-trailer.mp4" poster="/media/video/course-trailer.jpg" caption="The whole course in 45 seconds. No sound needed." />
        </div>
        <ol className="mt-12 border-t-2 border-line">
          {course.chapters.map((chapter, index) => {
            const tone = chapterTone(index);
            const minutes = chapter.lessons.reduce((sum, lesson) => sum + lesson.minutes, 0);
            return (
              <li key={chapter.slug} className="border-b-2 border-line">
                <Link
                  href={`/learn#${chapter.slug}`}
                  className="group grid grid-cols-[auto_minmax(0,1fr)] items-start gap-x-4 gap-y-1 py-5 transition-colors duration-150 hover:bg-sunken sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:items-center sm:gap-x-6 sm:px-3"
                >
                  <span className={cn("tabular inline-flex size-11 items-center justify-center rounded-full text-lg font-extrabold", tone.fill, tone.on)}>
                    {index + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="display-sm block text-xl sm:text-2xl">{chapter.title}</span>
                    <span className="mt-1 block text-[0.9375rem] leading-relaxed text-ink-2 sm:text-base">{chapter.summary}</span>
                  </span>
                  {chapter.lessons.length > 0 && (
                    <span className="tabular col-start-2 text-sm font-bold text-ink-3 sm:col-start-3 sm:text-right">
                      {chapter.lessons.length} {chapter.lessons.length === 1 ? "lesson" : "lessons"}
                      <span className="font-medium">, {minutes} min</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Hardware */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="grid items-center gap-8 rounded-2xl bg-sunken px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-14">
          <div className="max-w-2xl">
            <h2 className="display text-3xl text-balance sm:text-4xl">No robot needed. Bring one if you have it.</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-2 text-pretty">
              Every lesson is complete in the simulator. If there is a small two-wheeled robot on your desk, connect it from this page and
              the code you wrote for the simulator drives the real thing.
            </p>
            <Link href="/hardware" className={cn(buttonClass("secondary", "md"), "mt-7")}>
              Connect a robot
            </Link>
          </div>
          <ul className="flex flex-col gap-3">
            {[
              { icon: Usb, label: "USB cable", note: "Chrome and Edge on a computer" },
              { icon: Bluetooth, label: "Bluetooth", note: "No cable trailing behind the robot" },
              { icon: Wifi, label: "Wi-Fi", note: "For robots on your network" },
            ].map(({ icon: Icon, label, note }) => (
              <li key={label} className="flex items-center gap-3.5 rounded-lg bg-surface px-4 py-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-cyan-soft text-cyan">
                  <Icon className="size-5" strokeWidth={2.25} aria-hidden />
                </span>
                <span>
                  <span className="block font-bold">{label}</span>
                  <span className="block text-sm text-ink-3">{note}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* Close */}
      <section className="mx-auto max-w-[1200px] px-4 pt-20 text-center sm:px-6 lg:pt-28">
        <h2 className="display mx-auto max-w-3xl text-4xl text-balance sm:text-5xl">The rover moves in the first minute</h2>
        <p className="mx-auto mt-4 max-w-xl text-lg leading-relaxed text-ink-2 text-pretty">
          {first ? `Lesson one takes about ${first.lesson.minutes} minutes.` : "Lesson one takes about ten minutes."} You can stop anywhere and pick up
          where you left off.
        </p>
        <Link href={startHref} className={cn(buttonClass("primary", "lg"), "mt-8")}>
          Start the first lesson
        </Link>
      </section>
    </SiteShell>
  );
}

/** One of the three moves of a lesson: what it is on the left, the real thing on the right. */
function Move({ number, title, body, children }: { number: number; title: string; body: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-6 rounded-2xl bg-surface p-5 sm:p-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:gap-12 lg:p-10">
      <div className="lg:pt-2">
        <span className="tabular inline-flex size-9 items-center justify-center rounded-full bg-accent text-base font-extrabold text-on-accent">{number}</span>
        <h3 className="display-sm mt-4 text-2xl sm:text-3xl">{title}</h3>
        <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-2 text-pretty">{body}</p>
      </div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
