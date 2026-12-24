"use client";

import { Check } from "lucide-react";
import { type ReactNode, useState } from "react";
import { STORAGE_PREFIX, saveLab } from "@/components/codelab/saved";
import { cn } from "@/lib/cn";
import type { CorridorName } from "@/lib/learn/corridors";
import { LAP_PARTS, PRACTICE, gather, missing, networkOf, networkReady } from "@/lib/learn/jobs";
import { type NetworkName, type Notebook, PARTS, exampleCount, learnedFrom, newPart, projectVersions, withDraft, withPart, withResult, withVersion } from "@/lib/learn/notebook";
import { PASSES } from "@/lib/learn/network";
import { PROJECT, type TeachProject } from "@/lib/learn/project";
import { type StartList, type TeachTest, TELLING, gotRound, practiceOf, testKey } from "@/lib/learn/tests";
import { GatePass } from "./motor-bench/gate-pass";
import { usePredictionLock } from "./prediction";
import { plural } from "./teach-recorder/bits";
import { DriveView } from "./teach-recorder/drive-view";
import { ImproveView } from "./teach-recorder/improve-view";
import { ReplayView } from "./teach-recorder/replay-view";
import { ReportView } from "./teach-recorder/report-view";
import { compared, standIn } from "./teach-recorder/said";
import { useNotebook } from "./teach-recorder/store";
import { TakeoverView } from "./teach-recorder/takeover-view";
import { type Subject, TestView } from "./teach-recorder/test-view";
import { TrainView } from "./teach-recorder/train-view";
import { useOnScreen } from "./use-on-screen";

export type { NetworkName, StartList, TeachProject, TeachTest };

export type TeachMode = "drive" | "takeover" | "train" | "test" | "replay" | "improve" | "report";

export type TeachGate =
  /** The driving this step asks for is recorded, by hand or by the sample driver. */
  | "recorded"
  /** The step's network has been trained, by pressing Train. */
  | "trained"
  /** Every test of the step has been run, with every network of the step. */
  | "tested"
  /** Replay mode: the run has played to its end. */
  | "watched"
  /** Replay mode with `write`: what went wrong in a failed run is written down. */
  | "explained"
  /** Report mode: a report that passes is handed in. */
  | "reported";

export type TeachRecorderProps = {
  /** This recorder's name. Its work is kept in this browser under it, unless `from` names another. Recorders with the same id share their work. */
  id: string;
  /** Work in the notebook of the recorder with this id: its recordings, its networks and its results. */
  from?: string;
  /** The corridor. Defaults to "corridor-loop". */
  scene?: CorridorName;
  /** What this step does, in order. With more than one, the learner goes from each to the next. Defaults to drive, train, test. */
  modes?: TeachMode[];
  /** The network this step is about, named after what it learns from. Defaults to "laps", the first three. */
  network?: NetworkName;
  /** Test mode: test these networks, one after the other, in place of `network`. */
  networks?: NetworkName[];
  /** Test mode: the tests, in order. Defaults to one run from the start, or to the project's test on "corridor-l". */
  tests?: TeachTest[];
  /** Takeover mode: the starts the network drives from. Defaults to ten. */
  practice?: StartList;
  /** Replay mode: which run to look into, and how. */
  replay?: {
    /** Defaults to 100 starts that are in no other test, or on "corridor-l" to the project's test. */
    test?: TeachTest;
    /** "failure" (the default) finds a run that shows how a small mistake grows. "choose" lets the learner pick a failed one. A number is that start, counted from 1. */
    run?: "failure" | "choose" | number;
    /** Defaults to 0.5, half speed, and to 1 with "choose", where a run can be long. */
    speed?: 0.5 | 1;
    /** Ask what went wrong, for the report. */
    write?: boolean;
    /** The question above the box. Defaults to "What went wrong in this run?". */
    prompt?: string;
  };
  /** Improve and report modes: the project. Defaults to chapter 10's; name only what differs. */
  project?: Partial<TeachProject>;
  /** Offer the sample driver. Defaults to true. */
  sample?: boolean;
  gate?: TeachGate;
  title?: ReactNode;
  caption?: ReactNode;
};

const MODE_NAMES: Record<TeachMode, string> = { drive: "Drive", takeover: "Take over", train: "Train", test: "Test", replay: "Look into a run", improve: "Improve", report: "Report" };
const NEXT_NAMES: Record<TeachMode, string> = { drive: "Next: drive", takeover: "Next: take over", train: "Next: train it", test: "Next: test it", replay: "Next: look into a run", improve: "Next: improve it", report: "Next: the report" };

const FROM_START: TeachTest = { label: "From the start" };
const NETWORKS: readonly NetworkName[] = ["laps", "more-laps", "takeovers", "other-way", "everything"];

const HINTS: Record<TeachGate, (network: NetworkName, tests: number) => string> = {
  recorded: (network) => (network === "takeovers" ? "Let the network drive, and take over when it gets into trouble. The sample driver can do it for you." : "Drive the laps, or use the sample driving."),
  trained: () => "Train the network.",
  tested: (_, tests) => (tests > 1 ? "Run every test to its end." : "Run the test to its end."),
  watched: () => "Play the run to its end.",
  explained: () => "Pick a failed run, and save what went wrong in it.",
  reported: () => "Hand in a report that passes.",
};

/**
 * Teach a small network to steer by driving: record examples, train it in the page, test it from many starts, take over
 * when it gets into trouble, look into a failed run, improve it and report. A lesson step shows the part it needs.
 */
export function TeachRecorder({ id, from, scene = "corridor-loop", modes = ["drive", "train", "test"], network = "laps", networks, tests: testsInput, practice = PRACTICE, replay, project: projectInput, sample = true, gate, title, caption }: TeachRecorderProps) {
  const lock = usePredictionLock();
  const [frame, onScreen] = useOnScreen();
  const { book, store, ready } = useNotebook(from ?? id);
  const project: TeachProject = { ...PROJECT, ...projectInput };
  const tests = testsInput ?? (scene === "corridor-l" ? [project.test] : [FROM_START]);
  const about = networks ?? [network];
  const part = newPart(network);

  const isDone = (mode: TeachMode): boolean => {
    if (mode === "drive" || mode === "takeover") return book.takes[mode === "takeover" ? "takeovers" : part] !== undefined;
    if (mode === "train") return networkOf(book, network, practice)?.quiet === false;
    if (mode === "test") return about.every((name) => tests.every((test) => networkOf(book, name, practice)?.results[testKey(test)] !== undefined));
    return false;
  };

  // The step opens at the first thing left to do, and from there the learner moves on by a button: nothing jumps by itself.
  const [open, setOpen] = useState<TeachMode | null>(null);
  if (ready && open === null) setOpen(modes.find((one) => !isDone(one)) ?? modes[modes.length - 1]);
  const mode = open !== null && modes.includes(open) ? open : modes[0];
  const following = modes[modes.indexOf(mode) + 1];
  const next = following ? { label: NEXT_NAMES[following], go: () => setOpen(following) } : null;

  const [watched, setWatched] = useState(false);
  const replayed = replay?.test ?? (scene === "corridor-l" ? project.test : TELLING);
  const firstResult = networkOf(book, "laps", practice)?.results[testKey(replayed)];
  const nothingFailed = firstResult !== undefined && gotRound(firstResult) === firstResult.outcomes.length;
  const passed: Record<TeachGate, boolean> = {
    recorded: isDone("drive"),
    trained: isDone("train"),
    tested: isDone("test"),
    watched,
    explained: book.note?.test === testKey(replayed) || nothingFailed,
    reported: book.report !== null,
  };

  // The lesson bar names the first thing left to do: nobody can run a test before there is a network to test. Once the
  // step has opened the words stay as they are, because a new hint registers the gate again, and that would close it.
  const [opened, setOpened] = useState(false);
  if (ready && gate && passed[gate] && !opened) setOpened(true);
  const undone = !opened && (gate === "tested" || gate === "trained") ? modes.find((one) => (one === "drive" || one === "takeover" || one === "train") && !isDone(one)) : undefined;
  const asks = undone === undefined ? gate : undone === "train" ? "trained" : "recorded";

  const subjectOf = (name: NetworkName): Subject => {
    const version = networkOf(book, name, practice);
    const byHand = PARTS[name].some((one) => book.takes[one]?.by === "hand");
    return { id: name, label: version?.label ?? labelOf(book, name), version, ready: () => networkReady(book, scene, name, practice), twin: byHand ? name : null };
  };

  // The project's test runs in varied worlds from the start: there, what the clean corridor would give is one number too many.
  const inProject = tests.some((test) => testKey(test) === testKey(project.test));
  let view: ReactNode;
  if (mode === "drive" && part !== "takeovers") {
    const builtOn = projectVersions(book).length > 0 || book.waiting.length > 0 || book.note !== null;
    view = (
      <DriveView
        scene={scene}
        wanted={{ id: part, ...LAP_PARTS[part] }}
        take={book.takes[part] ?? null}
        draft={book.drafts[part] ?? null}
        under={part === "more-laps" && book.takes.laps ? [book.takes.laps] : undefined}
        sample={sample}
        onScreen={onScreen}
        title={title}
        caption={caption}
        onTake={(take) => store.change((b) => withPart(b, take))}
        onDraft={(take) => store.change((b) => withDraft(b, take))}
        next={next}
        undoes={part === "laps" && builtOn ? "Your first network learned from these laps, and everything after it was built on them. New laps start the project again." : null}
      />
    );
  } else if (mode === "takeover" || mode === "drive") {
    view = (
      <TakeoverView
        starts={practiceOf(scene, practice)}
        practice={practice}
        id="takeovers"
        take={book.takes.takeovers ?? null}
        draft={book.drafts.takeovers ?? null}
        ready={() => networkReady(book, scene, "laps", practice)}
        sample={sample}
        onScreen={onScreen}
        onVersion={(made) => store.change((b) => (b.versions[made.id] && networkOf(b, "laps", practice) ? b : withVersion(b, made)))}
        onTake={(take) => store.change((b) => withPart(b, take))}
        onDraft={(take) => store.change((b) => withDraft(b, take))}
        next={next}
        caption={caption}
      />
    );
  } else if (mode === "train") {
    const version = networkOf(book, network, practice);
    const gone = missing(book, network);
    const examples = gone.length > 0 ? null : PARTS[network].reduce((sum, one) => sum + exampleCount(book.takes[one]), 0);
    view = (
      <TrainView
        examples={examples}
        gather={() => gather(book, scene, network, practice)}
        id={network}
        version={version && !version.quiet ? version : null}
        onScreen={onScreen}
        onVersion={(made) => store.change((b) => withVersion(b, made))}
        before={
          <>
            {gone.length > 0 && `${gone.length === PARTS[network].length ? "You have recorded no driving here, so the network learns from the sample driver's." : standIn(book, network)} `}
            Ready to learn from {labelOf(book, network)}
            {examples === null ? "" : `, ${plural(examples, "example")}`}. It goes over them {PASSES} times.
          </>
        }
        next={next}
        caption={caption}
      />
    );
  } else if (mode === "test") {
    const subjects = about.map(subjectOf);
    const others = NETWORKS.filter((name) => !about.includes(name) && (name === "laps" || networkOf(book, name, practice)?.quiet === false)).map(subjectOf);
    const note = about.map((name) => standIn(book, name)).find((said) => said !== null);
    view = (
      <TestView
        scene={scene}
        tests={tests}
        subjects={subjects}
        others={others}
        lock={lock}
        onScreen={onScreen}
        laps={network === "laps" ? (book.takes.laps ?? null) : null}
        onResult={(made, key, result) => store.change((b) => withResult(networkOf(b, made.id as NetworkName, practice) ? b : withVersion(b, made), made.id, key, result))}
        note={(tested) => {
          const [whose, how] = [standIn(book, tested.subject.id as NetworkName), compared(tested, book)];
          return whose || how ? (
            <>
              {whose} {how}
            </>
          ) : null;
        }}
        clean={!inProject}
        before={note}
        next={next}
        title={title}
        caption={caption}
      />
    );
  } else if (mode === "replay") {
    view = (
      <ReplayView
        scene={scene}
        test={replayed}
        book={book}
        run={replay?.run ?? "failure"}
        speed={replay?.speed ?? (replay?.run === "choose" ? 1 : 0.5)}
        write={replay?.write ?? false}
        prompt={replay?.prompt}
        onScreen={onScreen}
        onSource={(made, key, result) => store.change((b) => (networkOf(b, "laps", practice)?.results[key] ? b : withResult(networkOf(b, "laps", practice) ? b : withVersion(b, made), "laps", key, result)))}
        onNote={(note) => store.change((b) => ({ ...b, note }))}
        onWatched={() => setWatched(true)}
        title={title}
        caption={caption}
      />
    );
  } else if (mode === "improve") {
    view = <ImproveView scene={scene} book={book} store={store} project={project} sample={sample} lock={lock} onScreen={onScreen} caption={caption} />;
  } else {
    view = (
      <ReportView
        scene={scene}
        book={book}
        project={project}
        onReport={(version) => {
          store.change((b) => ({ ...b, report: { version: version.id } }));
          // A passed report is a passed lab, kept where the code labs keep theirs.
          saveLab(STORAGE_PREFIX + id, id, { code: "", starter: "" }, { passed: true }, () => {});
        }}
        caption={caption}
      />
    );
  }

  return (
    <div ref={frame} className="not-prose flex flex-col gap-3.5" data-teach-recorder={id} data-teach-mode={mode} data-teach-ready={ready ? "" : undefined}>
      {gate && asks && <GatePass hint={HINTS[asks](network, tests.length * about.length)} done={ready && passed[gate]} />}
      {modes.length > 1 && <Progress modes={modes} mode={mode} isDone={isDone} open={setOpen} />}
      <div key={mode}>{view}</div>
    </div>
  );
}

/** "3 laps and 7 takeovers", before the network has been taught: the learner's recordings, and the sample driver's where they have none. */
function labelOf(book: Notebook, network: NetworkName): string {
  return learnedFrom(PARTS[network].map((part) => book.takes[part] ?? (part === "takeovers" ? { kind: "takeovers", way: null } : { kind: "laps", way: LAP_PARTS[part].way, count: LAP_PARTS[part].laps })));
}

/** Where the learner is among the things this step does. Done ones carry a tick, and can be gone back to. */
function Progress({ modes, mode, isDone, open }: { modes: readonly TeachMode[]; mode: TeachMode; isDone: (mode: TeachMode) => boolean; open: (mode: TeachMode) => void }) {
  const reached = modes.findIndex((one) => !isDone(one));
  return (
    <ol className="flex items-center gap-1.5" aria-label="Parts of this step">
      {modes.map((one, i) => {
        const done = isDone(one);
        const here = one === mode;
        return (
          <li key={one} className="flex min-w-0 items-center gap-1.5">
            {i > 0 && <span aria-hidden className="h-0.5 w-3 shrink-0 rounded-full bg-line-strong sm:w-6" />}
            <button
              type="button"
              aria-current={here ? "step" : undefined}
              disabled={!here && reached !== -1 && i > reached}
              onClick={() => open(one)}
              data-teach-go={one}
              className={cn(
                "flex h-9 items-center gap-2 whitespace-nowrap rounded-full px-2.5 text-sm font-bold transition-[background-color,color,transform] duration-150 ease-out enabled:active:scale-[0.97]",
                here ? "bg-accent-soft text-ink" : "text-ink-3 enabled:hover:bg-sunken enabled:hover:text-ink",
              )}
            >
              <span aria-hidden className={cn("tabular grid size-5 shrink-0 place-items-center rounded-full text-2xs font-bold", done ? "bg-green text-on-accent" : here ? "bg-accent text-on-accent" : "bg-line text-ink-2")}>
                {done ? <Check className="size-3" strokeWidth={3.5} /> : i + 1}
              </span>
              {MODE_NAMES[one]}
              {done && <span className="sr-only">, done</span>}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
