import { Bluetooth, Check, Usb, Wifi } from "lucide-react";
import Link from "next/link";
import { ArmDemo } from "@/components/demos/arm-demo";
import { CodeBlock } from "@/components/lesson/code-block";
import { Explain, Option, Quiz } from "@/components/lesson/quiz";
import { CourseActions } from "@/components/site/course-panel";
import { HeroRover } from "@/components/site/hero-rover";
import { LinuxDesk } from "@/components/site/linux-desk";
import { SiteShell } from "@/components/site/shell";
import { buttonClass } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { courseHref, courses, lessonsOf, minutesOf } from "@/lib/course";
import { lessonIsPublished } from "@/lib/course/server";
import { chapterTone } from "@/lib/course/tones";

const SAMPLE_CODE = `# Drive until the wall is 20 cm away, then stop.
while robot.range() > 0.20:
    robot.drive(0.25, 0)
    sleep(0.02)
robot.stop()`;

/** What the landing page says about each course. The figures and the chapters come from its outline. */
const COURSES = [
  {
    course: courses[0],
    scene: <HeroRover />,
    pitch: "Program a rover that senses, decides and acts, until it can deliver a package through a building it has never seen. A real robot is optional.",
    story: {
      title: "One rover, one mission",
      body: "Each chapter opens with the rover failing at something new, and ends when you have fixed it.",
    },
  },
  {
    course: courses[1],
    scene: <LinuxDesk />,
    pitch: "Start at the command line, then run a real Debian server: services, storage, networks, TLS, security and recovery. Then go underneath, to system calls, boot, containers and performance.",
    story: {
      title: "From the first command to the kernel",
      body: "Three levels: Core is the command line and the history behind it, Administration is running a server, and Internals is how the system works underneath.",
    },
  },
].map((entry) => ({
  ...entry,
  published: lessonsOf(entry.course.slug).filter((ref) => lessonIsPublished(ref.chapter.slug, ref.lesson.slug)),
  hours: Math.max(1, Math.round(minutesOf(entry.course.slug) / 60)),
}));

const FACTS = ["Runs in your browser, nothing to install", "Free, with no account", "Stop anywhere and pick up where you left off"];

export default function Home() {
  const first = COURSES.flatMap(({ published }) => published)[0];

  return (
    <SiteShell>
      <section className="mx-auto max-w-[1200px] px-4 pb-10 pt-10 sm:px-6 sm:pt-14 lg:pt-16">
        <div className="grid gap-x-14 gap-y-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
          <h1 className="display text-[2.75rem] text-balance sm:text-6xl lg:text-[4.25rem]">Learn it with your hands on it</h1>
          <p className="max-w-[34rem] text-lg leading-relaxed text-ink-2 text-pretty sm:text-xl">
            Program a rover, or run a Linux server. You learn in short lessons that you do rather than read.
          </p>
        </div>
        <ul className="mt-7 flex flex-col gap-x-8 gap-y-2.5 sm:flex-row sm:flex-wrap">
          {FACTS.map((fact) => (
            <li key={fact} className="flex items-center gap-2.5 text-[0.9375rem] font-semibold text-ink-2">
              <span className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-green text-bg">
                <Check className="size-3" strokeWidth={3.5} aria-hidden />
              </span>
              {fact}
            </li>
          ))}
        </ul>
      </section>

      {/* The courses. Each opens with something of its own that already works. */}
      <section id="courses" aria-label="Courses" className="mx-auto grid max-w-[1200px] scroll-mt-4 gap-x-8 gap-y-14 px-4 pb-16 sm:px-6 lg:grid-cols-2 lg:pb-24">
        {COURSES.map(({ course, scene, pitch, published, hours }) => {
          const total = lessonsOf(course.slug).length;
          return (
            <article key={course.slug} className="flex min-w-0 flex-col lg:row-span-5 lg:grid lg:grid-rows-subgrid lg:gap-y-0" aria-labelledby={`${course.slug}-course`}>
              {scene}
              <div className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2">
                <h2 id={`${course.slug}-course`} className="display text-3xl sm:text-4xl">
                  {course.title}
                </h2>
                {published.length === 0 && <span className="rounded-full bg-orange-soft px-3 py-1 text-sm font-bold text-orange">In the making</span>}
              </div>
              <p className="mt-3 text-[1.0625rem] leading-relaxed text-ink-2 text-pretty">{pitch}</p>
              <p className="tabular mb-6 mt-3 text-[0.9375rem] font-bold text-ink-3">
                {published.length === 0 && "Planned: "}
                {course.chapters.length} chapters, {total} lessons, about {hours} hours
              </p>
              <div className="lg:self-end">
                <CourseActions href={courseHref(course.slug)} name={course.name} lessons={published.map(({ id, href }) => ({ id, href }))} />
              </div>
            </article>
          );
        })}
      </section>

      {/* How a lesson works, shown with the real parts of a lesson. */}
      <section className="border-t-2 border-line bg-sunken">
        <div className="mx-auto max-w-[1200px] px-4 py-16 sm:px-6 lg:py-24">
          <div className="max-w-2xl">
            <h2 className="display text-4xl text-balance sm:text-5xl">Every lesson is something you do</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-2 text-pretty">
              Lessons take about ten minutes and follow the same three moves. These are working pieces of the robotics course, not pictures of it.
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

      {/* What is in each course */}
      <section id="syllabus" className="mx-auto max-w-[1200px] scroll-mt-20 px-4 py-16 sm:px-6 lg:py-24">
        <h2 className="display max-w-2xl text-4xl text-balance sm:text-5xl">What each course covers</h2>
        {/* The course trailer goes back here once the films are redrawn in the arena style (public/media/video/course-trailer.mp4). */}
        <div className="mt-10 flex flex-col gap-16 lg:mt-12 lg:gap-20">
          {COURSES.map(({ course, story }) => (
            <div key={course.slug} className="min-w-0">
              <p className="font-bold text-accent">{course.title}</p>
              <h3 className="display-sm mt-1 text-2xl sm:text-3xl">{story.title}</h3>
              <p className="mt-2 max-w-2xl text-[1.0625rem] leading-relaxed text-ink-2 text-pretty">{story.body}</p>
              {/* Read down the first column, then the second. Every row draws the line above it, so both columns start with one. */}
              <ol className="mt-6 gap-x-14 border-b-2 border-line lg:columns-2 lg:border-b-0">
                {course.chapters.map((chapter, index) => {
                  const tone = chapterTone(index);
                  return (
                    <li key={chapter.slug} className="break-inside-avoid border-t-2 border-line">
                      <Link
                        href={courseHref(course.slug, chapter.slug)}
                        className="flex items-center gap-4 py-3 transition-colors duration-150 hover:bg-sunken sm:px-2"
                      >
                        <span className={cn("tabular inline-flex size-9 shrink-0 items-center justify-center rounded-full text-base font-extrabold", tone.fill, tone.on)}>
                          {index + 1}
                        </span>
                        <span className="display-sm min-w-0 flex-1 text-lg sm:text-xl">{chapter.title}</span>
                        <span className="tabular shrink-0 text-sm font-bold text-ink-3">
                          {chapter.lessons.length} {chapter.lessons.length === 1 ? "lesson" : "lessons"}
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ol>
            </div>
          ))}
        </div>
      </section>

      {/* Hardware */}
      <section className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="grid items-center gap-8 rounded-2xl bg-sunken px-6 py-10 sm:px-10 sm:py-12 lg:grid-cols-[minmax(0,1fr)_auto] lg:gap-14">
          <div className="max-w-2xl">
            <h2 className="display text-3xl text-balance sm:text-4xl">No robot needed. Bring one if you have it.</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink-2 text-pretty">
              Every robotics lesson is complete in the simulator. If there is a small two-wheeled robot on your desk, connect it from this page and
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
          {first ? `The first robotics lesson takes about ${first.lesson.minutes} minutes.` : "The first robotics lesson takes about ten minutes."} The Linux course
          opens when its first chapters are ready.
        </p>
        <Link href={first?.href ?? "#courses"} className={cn(buttonClass("primary", "lg"), "mt-8")}>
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
